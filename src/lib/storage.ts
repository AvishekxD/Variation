import type { AutopsyScan, BatchAutopsyReport, PgnSummary, Repertoire } from '@/types/chess';

const IDB_NAME = 'chronos-tree-autopsy-v1';
const IDB_VERSION = 2;
const STORE_SCANS = 'scans';
const STORE_REPERTOIRES = 'repertoires';
const STORE_BATCHES = 'batch_reports';
const STORE_PGN_LIB = 'pgn_library';

const memStore: {
  games: AutopsyScan[];
  repertoires: Repertoire[];
  batches: BatchAutopsyReport[];
  pgnLib: PgnSummary[];
} = { games: [], repertoires: [], batches: [], pgnLib: [] };

export function idbOpen(): Promise<IDBDatabase> {
  return new Promise((res, rej) => {
    if (typeof indexedDB === 'undefined') {
      rej(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(IDB_NAME, IDB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_SCANS)) {
        db.createObjectStore(STORE_SCANS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_REPERTOIRES)) {
        db.createObjectStore(STORE_REPERTOIRES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_BATCHES)) {
        db.createObjectStore(STORE_BATCHES, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_PGN_LIB)) {
        db.createObjectStore(STORE_PGN_LIB, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => res(req.result);
    req.onerror = () => rej(req.error ?? new Error('IDB open error'));
  });
}

async function idbGetAll<T>(storeName: string, fallback: T[]): Promise<{ kind: 'IndexedDB' | 'Session'; items: T[] }> {
  try {
    const db = await idbOpen();
    const items = await new Promise<T[]>((res, rej) => {
      const tx = db.transaction(storeName, 'readonly');
      const r = tx.objectStore(storeName).getAll();
      r.onsuccess = () => res((r.result as T[]) ?? []);
      r.onerror = () => rej(r.error ?? new Error('IDB read error'));
    });
    return { kind: 'IndexedDB', items };
  } catch {
    return { kind: 'Session', items: fallback };
  }
}

async function idbPut<T extends { id: string }>(storeName: string, entry: T, onFallback: () => void): Promise<void> {
  try {
    const db = await idbOpen();
    await new Promise<void>((res, rej) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(entry);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error ?? new Error('IDB write error'));
    });
  } catch {
    onFallback();
  }
}

async function idbRemove(storeName: string, id: string, onFallback: () => void): Promise<void> {
  try {
    const db = await idbOpen();
    await new Promise<void>((res, rej) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(id);
      tx.oncomplete = () => res();
      tx.onerror = () => rej(tx.error ?? new Error('IDB delete error'));
    });
  } catch {
    onFallback();
  }
}

export const idbLoadScans = () => idbGetAll<AutopsyScan>(STORE_SCANS, memStore.games);
export const idbSaveScan = (entry: AutopsyScan) =>
  idbPut(STORE_SCANS, entry, () => {
    memStore.games = [entry, ...memStore.games.filter((g) => g.id !== entry.id)].slice(0, 20);
  });
export const idbDeleteScan = (id: string) =>
  idbRemove(STORE_SCANS, id, () => {
    memStore.games = memStore.games.filter((g) => g.id !== id);
  });

export const idbLoadRepertoires = () => idbGetAll<Repertoire>(STORE_REPERTOIRES, memStore.repertoires);
export const idbSaveRepertoire = (entry: Repertoire) =>
  idbPut(STORE_REPERTOIRES, entry, () => {
    memStore.repertoires = [entry, ...memStore.repertoires.filter((r) => r.id !== entry.id)].slice(0, 30);
  });
export const idbDeleteRepertoire = (id: string) =>
  idbRemove(STORE_REPERTOIRES, id, () => {
    memStore.repertoires = memStore.repertoires.filter((r) => r.id !== id);
  });

export const idbLoadBatchReports = () => idbGetAll<BatchAutopsyReport>(STORE_BATCHES, memStore.batches);
export const idbSaveBatchReport = (entry: BatchAutopsyReport) =>
  idbPut(STORE_BATCHES, entry, () => {
    memStore.batches = [entry, ...memStore.batches.filter((b) => b.id !== entry.id)].slice(0, 20);
  });
export const idbDeleteBatchReport = (id: string) =>
  idbRemove(STORE_BATCHES, id, () => {
    memStore.batches = memStore.batches.filter((b) => b.id !== id);
  });

export const idbLoadPgnLibrary = () => idbGetAll<PgnSummary>(STORE_PGN_LIB, memStore.pgnLib);
export const idbSavePgnSummary = (entry: PgnSummary) =>
  idbPut(STORE_PGN_LIB, entry, () => {
    memStore.pgnLib = [entry, ...memStore.pgnLib.filter((p) => p.id !== entry.id)].slice(0, 120);
  });
export const idbDeletePgnSummary = (id: string) =>
  idbRemove(STORE_PGN_LIB, id, () => {
    memStore.pgnLib = memStore.pgnLib.filter((p) => p.id !== id);
  });
