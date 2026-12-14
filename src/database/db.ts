/**
 * Minimal promise wrapper around IndexedDB. All data lives on this device only.
 *
 * Stores:
 *  - kv:    single records keyed by name ("profile", "settings")
 *  - water: WaterEntry, index "date"
 *  - food:  FoodEntry, index "date"
 *  - days:  DayRecord keyed by date
 *
 * The service worker (public/sw.js) opens the same database; keep names in sync.
 */
export const DB_NAME = 'routine-db';
export const DB_VERSION = 1;
export type StoreName = 'kv' | 'water' | 'food' | 'days';
export const STORES: StoreName[] = ['kv', 'water', 'food', 'days'];

let dbPromise: Promise<IDBDatabase> | null = null;

export function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      // Future versions: add migrations here, never delete user stores.
      if (!db.objectStoreNames.contains('kv')) db.createObjectStore('kv');
      if (!db.objectStoreNames.contains('water')) {
        db.createObjectStore('water', { keyPath: 'id' }).createIndex('date', 'date');
      }
      if (!db.objectStoreNames.contains('food')) {
        db.createObjectStore('food', { keyPath: 'id' }).createIndex('date', 'date');
      }
      if (!db.objectStoreNames.contains('days')) db.createObjectStore('days', { keyPath: 'date' });
    };
    req.onsuccess = () => {
      const db = req.result;
      // Another tab upgraded the DB: close so the upgrade can proceed.
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    req.onerror = () => {
      dbPromise = null;
      reject(req.error);
    };
  });
  return dbPromise;
}

/** For tests: forget the cached connection. */
export function resetDbConnection(): void {
  dbPromise = null;
}

function promisify<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted'));
  });
}

export async function kvGet<T>(key: string): Promise<T | undefined> {
  const db = await openDb();
  return promisify(db.transaction('kv').objectStore('kv').get(key)) as Promise<T | undefined>;
}

export async function kvSet<T>(key: string, value: T): Promise<void> {
  const db = await openDb();
  const tx = db.transaction('kv', 'readwrite');
  tx.objectStore('kv').put(value, key);
  await done(tx);
}

export async function put<T>(store: Exclude<StoreName, 'kv'>, value: T): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).put(value);
  await done(tx);
}

export async function get<T>(store: Exclude<StoreName, 'kv'>, key: string): Promise<T | undefined> {
  const db = await openDb();
  return promisify(db.transaction(store).objectStore(store).get(key)) as Promise<T | undefined>;
}

export async function remove(store: Exclude<StoreName, 'kv'>, key: string): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(store, 'readwrite');
  tx.objectStore(store).delete(key);
  await done(tx);
}

export async function getAll<T>(store: Exclude<StoreName, 'kv'>): Promise<T[]> {
  const db = await openDb();
  return promisify(db.transaction(store).objectStore(store).getAll()) as Promise<T[]>;
}

export async function getByDate<T>(store: 'water' | 'food', date: string): Promise<T[]> {
  const db = await openDb();
  const index = db.transaction(store).objectStore(store).index('date');
  return promisify(index.getAll(IDBKeyRange.only(date))) as Promise<T[]>;
}

export async function getByDateRange<T>(store: 'water' | 'food', from: string, to: string): Promise<T[]> {
  const db = await openDb();
  const index = db.transaction(store).objectStore(store).index('date');
  return promisify(index.getAll(IDBKeyRange.bound(from, to))) as Promise<T[]>;
}

/** Store a value only if the key is absent. Atomic. */
export async function putIfAbsent<T>(store: 'days', key: string, value: T): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(store, 'readwrite');
  const os = tx.objectStore(store);
  const req = os.getKey(key);
  req.onsuccess = () => {
    if (req.result === undefined) os.put(value);
  };
  await done(tx);
}

export interface Snapshot {
  kv: Record<string, unknown>;
  water: unknown[];
  food: unknown[];
  days: unknown[];
}

/**
 * Replace every store's content in ONE transaction: either all of the new data
 * is written or (on any error) nothing changes.
 */
export async function replaceAll(snapshot: Snapshot): Promise<void> {
  const db = await openDb();
  const tx = db.transaction(STORES, 'readwrite');
  for (const s of STORES) tx.objectStore(s).clear();
  for (const [k, v] of Object.entries(snapshot.kv)) tx.objectStore('kv').put(v, k);
  for (const v of snapshot.water) tx.objectStore('water').put(v);
  for (const v of snapshot.food) tx.objectStore('food').put(v);
  for (const v of snapshot.days) tx.objectStore('days').put(v);
  await done(tx);
}
