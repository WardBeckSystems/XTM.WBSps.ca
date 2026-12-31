/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Measures the stores of this browser (browser-stores.ts), and says which part of each is only here.
 *
 * It only reads. A database that is not there is not made, and none is held open.
 *
 * Used by: src/app/browser-stores-face.ts (the MEMORY module).
 */
import { BROWSER_STORES, type BrowserStore } from './browser-stores';
import { fitsConsoleFile } from './config-whole';

export interface StoreSize {
  store: BrowserStore;
  /** Null: this browser does not tell. */
  bytes: number | null;
  /** The bytes that are nowhere else. */
  onlyHere: number | null;
  /** The settings that are too large for the .WBS file. */
  tooLarge: string[];
}

/** Gives about how many bytes a stored value takes: sounds and buffers exactly, texts as two bytes for each letter, as the browser counts them. */
export function sizeOf(value: unknown): number {
  if (typeof value === 'string') return value.length * 2;
  if (typeof value === 'number' || typeof value === 'bigint' || value instanceof Date) return 8;
  if (value === null || typeof value !== 'object') return 1;
  if (value instanceof Blob) return value.size;
  if (value instanceof ArrayBuffer || ArrayBuffer.isView(value)) return value.byteLength;
  const parts = value instanceof Map || value instanceof Set || Array.isArray(value) ? [...value as Iterable<unknown>] : Object.entries(value).flat();
  return parts.reduce<number>((sum, part) => sum + sizeOf(part), 0);
}

/** Opens a database that is there. Null: it went away in the meantime. */
const openDatabase = (name: string): Promise<IDBDatabase | null> => new Promise((resolve, reject) => {
  const request = indexedDB.open(name);
  // it was not there: this look must not make it
  request.onupgradeneeded = () => request.transaction!.abort();
  request.onsuccess = () => { request.result.onversionchange = () => request.result.close(); resolve(request.result); };
  request.onerror = () => { if (request.error?.name === 'AbortError') resolve(null); else reject(request.error); };
});

/** Adds the sizes of all records, one at a time, so that a large database does not come into memory. */
async function databaseSize(name: string, isKept: (key: IDBValidKey) => boolean): Promise<{ bytes: number; onlyHere: number }> {
  const total = { bytes: 0, onlyHere: 0 }, opened = await openDatabase(name);
  if (!opened) return total;
  try {
    for (const storeName of opened.objectStoreNames) {
      await new Promise<void>((resolve, reject) => {
        const request = opened.transaction(storeName, 'readonly').objectStore(storeName).openCursor();
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const cursor = request.result;
          if (!cursor) { resolve(); return; }
          const bytes = sizeOf(cursor.value);
          total.bytes += bytes;
          if (!isKept(cursor.key)) total.onlyHere += bytes;
          cursor.continue();
        };
      });
    }
  } finally { opened.close(); }
  return total;
}

/** Gives the settings of the page. Without consent they are in sessionStorage. */
function settings(): Map<string, string> {
  const found = new Map<string, string>();
  for (const storage of [sessionStorage, localStorage]) {
    for (let position = 0; position < storage.length; position++) {
      const key = storage.key(position);
      if (key !== null) found.set(key, storage.getItem(key) ?? '');
    }
  }
  return found;
}

/** Gives the keys of the entries that the Audio Tap has too. */
function keptKeys(list: string | undefined): Set<string> {
  try { return new Set(Object.keys(JSON.parse((list && localStorage.getItem(list)) || '{}') as object)); } catch { return new Set(); }
}

async function measure(store: BrowserStore, databases: string[] | null): Promise<StoreSize> {
  const unknown = { store, bytes: null, onlyHere: null, tooLarge: [] };
  if (store.kind === 'files') return unknown;
  if (store.kind === 'database') {
    if (!databases) return unknown;
    const kept = keptKeys(store.keptList), total = { bytes: 0, onlyHere: 0 };
    for (const name of store.names.filter((candidate) => databases.includes(candidate))) {
      const size = await databaseSize(name, (key) => typeof key === 'string' && kept.has(key));
      total.bytes += size.bytes;
      total.onlyHere += size.onlyHere;
    }
    return { store, ...total, tooLarge: [] };
  }
  const isFirst = (key: string): boolean => BROWSER_STORES.find((candidate) => candidate.kind === 'settings' && candidate.names.some((start) => key.startsWith(start))) === store;
  const own = [...settings()].filter(([key]) => isFirst(key));
  const bytes = own.reduce((sum, [key, value]) => sum + sizeOf(key) + sizeOf(value), 0);
  return { store, bytes, onlyHere: store.madeAgainFrom ? 0 : bytes, tooLarge: own.filter(([, value]) => !fitsConsoleFile(value)).map(([key]) => key) };
}

/** Measures each store. One that cannot be read has no size; the others still have theirs. */
export async function measureStores(): Promise<StoreSize[]> {
  let databases: string[] | null = null;
  try { databases = (await indexedDB.databases()).map(({ name }) => name ?? ''); } catch { /* blocked, or an older browser */ }
  return Promise.all(BROWSER_STORES.map((store) => measure(store, databases).catch((): StoreSize => ({ store, bytes: null, onlyHere: null, tooLarge: [] }))));
}
