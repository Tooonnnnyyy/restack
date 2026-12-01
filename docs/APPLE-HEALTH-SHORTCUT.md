# Sync Apple Watch data to PULSE with an iPhone Shortcut

PULSE cannot read Apple Health from a web page; iOS only allows apps and Shortcuts to do that. This Shortcut reads last
night's sleep, resting heart rate and HRV (recorded by your Apple Watch) and opens PULSE with them. The data travels in
the part of the link after `#`, which browsers never send to any server, and PULSE asks you to confirm before saving.

One-off alternative: Health › your profile › Export All Health Data, then choose the export.zip on PULSE › Body data.

## Build it once (about 3 minutes)

Open the Shortcuts app › + › name it "PULSE sync", then add these actions in order:

1. **Find Health Samples** where Type is *Sleep Analysis*, Start Date is in the last *1 day*. Then **Calculate Statistics**: Sum of *Duration* (in minutes). Set variable `sleep`.
2. **Find Health Samples** where Type is *Resting Heart Rate*, Start Date is in the last *1 day*, Sort by Start Date, Latest first, Limit 1. **Get Details of Health Sample**: Value. Set variable `rhr`.
3. **Find Health Samples** where Type is *Heart Rate Variability*, Start Date is in the last *1 day*. **Calculate Statistics**: Average. Set variable `hrv`.
4. **Text**, replacing `KEY` with "Your Shortcut key" from PULSE › Body data, and inserting the variables and the Current Date (ISO 8601 format):
   ```
   {"v":1,"k":"KEY","samples":[
     {"m":"sleep_minutes","v":[sleep],"s":"[Current Date]"},
     {"m":"resting_heart_rate","v":[rhr],"s":"[Current Date]"},
     {"m":"hrv_sdnn","v":[hrv],"s":"[Current Date]"}]}
   ```
5. **Base64 Encode** the Text (Line Breaks: None). **Replace Text**: `+` with `-`, then `/` with `_`, then `=` with nothing.
6. **URL**: `https://tooonnnnyyy.github.io/restack/import#d=` followed by the encoded text. **Open URLs**.

Run it: PULSE opens, shows "Save 3 readings?", tap Save. Readiness and today's energy curve update.

## Make it automatic
Shortcuts › Automation › + › *Alarm is stopped* (or *Time of Day* 8:00) › Run Immediately › PULSE sync.

## Format
`{"v":1,"k":"<key>","samples":[{"m":<metric>,"v":<number>,"s":<ISO start>,"e":<optional ISO end>,"d":<optional device>}]}`
Metrics: heart_rate, resting_heart_rate, hrv_sdnn, sleep_minutes, steps, active_energy, respiratory_rate.
Code: `web/src/features/health/store.ts` (parseShortcutPayload), `web/src/routes/import.tsx`.
