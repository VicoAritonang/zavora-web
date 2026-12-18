import type { Creator, Karya } from "@/lib/core/types";

/**
 * Jembatan katalog ↔ database.
 *
 * Katalog seed dibundel dan dibaca sinkron oleh banyak komponen
 * (`getKarya`, `findCreator`). Karya dan profil yang hanya ada di database
 * (unggahan baru, akun Google) didaftarkan di sini oleh halaman server atau
 * oleh sesi, lalu ikut ditemukan oleh fungsi pencari yang sama.
 *
 * Isinya hanya data publik. Di server modul ini dibagi antar-request dalam
 * satu isolate, jadi ukurannya dibatasi (LRU sederhana lewat urutan Map).
 */

const LIMIT = 400;
const karyaMap = new Map<string, Karya>();
const creatorMap = new Map<string, Creator>();
const byOwner = new Map<string, Set<string>>();
let version = 0;
const listeners = new Set<() => void>();

function put<T>(map: Map<string, T>, key: string, value: T) {
  map.delete(key);
  map.set(key, value);
  if (map.size > LIMIT) map.delete(map.keys().next().value as string);
}

function changed() {
  version++;
  for (const l of listeners) l();
}

export function registerKarya(list: Karya[]) {
  if (!list.length) return;
  for (const k of list) {
    put(karyaMap, k.id, k);
    const set = byOwner.get(k.owner) ?? new Set();
    set.add(k.id);
    byOwner.set(k.owner, set);
  }
  changed();
}

export function registerCreator(c: Creator) {
  const prev = creatorMap.get(c.handle);
  if (prev && JSON.stringify(prev) === JSON.stringify(c)) return;
  put(creatorMap, c.handle, c);
  changed();
}

export const registeredKarya = (id: string) => karyaMap.get(id);
export const registeredCreator = (handle: string) => creatorMap.get(handle);

export function registeredKaryaBy(handle: string): Karya[] {
  const ids = byOwner.get(handle);
  if (!ids) return [];
  const out: Karya[] = [];
  for (const id of ids) {
    const k = karyaMap.get(id);
    if (k) out.push(k);
  }
  return out.sort((a, b) => a.hoursAgo - b.hoursAgo);
}

/** Untuk useSyncExternalStore: komponen bisa render ulang saat registry bertambah. */
export function subscribeRegistry(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}
export const registryVersion = () => version;
