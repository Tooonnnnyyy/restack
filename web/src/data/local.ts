/**
 * [INPUT]: depends on the browser IndexedDB API
 * [OUTPUT]: provides localTable(name) — promise CRUD over one IndexedDB object store — and wipeLocalData()
 * [POS]: device storage of web/src/data. entities.ts builds LocalRepository on top of it when PULSE runs local-first.
 *        One database "pulse", one object store per table, keyPath "id". Stores are created on first open.
 * [PROTOCOL]: Update this header on change, then check CLAUDE.md
 */
const DB_NAME = "pulse";
const DB_VERSION = 1;

export const LOCAL_TABLES = [
  "user_profiles",
  "calendar_connections",
  "calendar_events",
  "academic_tasks",
  "energy_check_ins",
  "energy_predictions",
  "task_feedback",
  "recommendations",
  "companion_conversations",
  "companion_messages",
  "energy_activities",
  "activity_sessions",
  "xp_events",
  "rest_days",
  "health_samples",
  "device_tokens",
  "breathing_sessions",
  "saved_resources",
] as const;

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  if (opening) return opening;
  opening = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      for (const name of LOCAL_TABLES) if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: "id" });
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  return opening;
}

const done = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

async function store(name: string, mode: IDBTransactionMode) {
  return (await open()).transaction(name, mode).objectStore(name);
}

export function localTable<T extends { id: string }>(name: string) {
  return {
    async all(): Promise<T[]> {
      return done((await store(name, "readonly")).getAll() as IDBRequest<T[]>);
    },
    async get(id: string): Promise<T | undefined> {
      return done((await store(name, "readonly")).get(id) as IDBRequest<T | undefined>);
    },
    async putMany(rows: T[]): Promise<void> {
      const tx = (await open()).transaction(name, "readwrite");
      const s = tx.objectStore(name);
      for (const row of rows) s.put(row);
      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
        tx.onabort = () => reject(tx.error);
      });
    },
    async removeMany(ids: string[]): Promise<void> {
      const tx = (await open()).transaction(name, "readwrite");
      const s = tx.objectStore(name);
      for (const id of ids) s.delete(id);
      await new Promise<void>((resolve, reject) => {
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
    },
  };
}

/** Deletes every PULSE record on this device ("Erase my data"). */
export async function wipeLocalData() {
  const db = await open();
  db.close();
  opening = null;
  await new Promise<void>((resolve, reject) => {
    const request = indexedDB.deleteDatabase(DB_NAME);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
    request.onblocked = () => resolve();
  });
}
