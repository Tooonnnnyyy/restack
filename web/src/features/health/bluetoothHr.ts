/**
 * [INPUT]: depends on Web Bluetooth (Chrome, Edge, Android) and the standard GATT Heart Rate service (0x180D)
 * [OUTPUT]: provides bluetoothSupported(), connectHeartRateMonitor(onBpm) -> disconnect(), parseHeartRate(view)
 * [POS]: live heart-rate source of web/src/features/health. Works with chest straps, Garmin/Polar "broadcast HR",
 *        and an Apple Watch running a heart-rate broadcast app. Safari has no Web Bluetooth; the page says so.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
interface BluetoothCharacteristic extends EventTarget {
  value?: DataView;
  startNotifications(): Promise<BluetoothCharacteristic>;
}
interface BluetoothApi {
  requestDevice(options: { filters: { services: string[] }[] }): Promise<{
    name?: string;
    gatt?: {
      connect(): Promise<{ getPrimaryService(s: string): Promise<{ getCharacteristic(c: string): Promise<BluetoothCharacteristic> }>; disconnect(): void }>;
    };
  }>;
}

const bluetooth = () => (navigator as Navigator & { bluetooth?: BluetoothApi }).bluetooth;

export const bluetoothSupported = () => !!bluetooth();

/** Heart Rate Measurement characteristic: flag bit 0 selects uint8 or uint16 bpm. */
export function parseHeartRate(view: DataView) {
  const flags = view.getUint8(0);
  return flags & 0x1 ? view.getUint16(1, true) : view.getUint8(1);
}

export async function connectHeartRateMonitor(onBpm: (bpm: number) => void) {
  const api = bluetooth();
  if (!api) throw new Error("This browser cannot use Bluetooth. Try Chrome on Android, Windows or macOS.");
  const device = await api.requestDevice({ filters: [{ services: ["heart_rate"] }] });
  const server = await device.gatt!.connect();
  const service = await server.getPrimaryService("heart_rate");
  const characteristic = await service.getCharacteristic("heart_rate_measurement");
  await characteristic.startNotifications();
  const listener = () => {
    if (characteristic.value) onBpm(parseHeartRate(characteristic.value));
  };
  characteristic.addEventListener("characteristicvaluechanged", listener);
  return {
    name: device.name ?? "Heart-rate monitor",
    disconnect() {
      characteristic.removeEventListener("characteristicvaluechanged", listener);
      server.disconnect();
    },
  };
}
