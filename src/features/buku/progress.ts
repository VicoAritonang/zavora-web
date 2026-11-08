/** Posisi baca per buku, disimpan di perangkat (localStorage). */
export interface BukuProgress {
  last?: number;
  bookmark?: number | null;
}

const keyOf = (id: string) => `zavora-buku-${id}`;

export function readProgress(id: string): BukuProgress {
  try {
    return JSON.parse(localStorage.getItem(keyOf(id)) ?? "{}") as BukuProgress;
  } catch {
    return {};
  }
}

export function saveProgress(id: string, patch: BukuProgress) {
  try {
    localStorage.setItem(keyOf(id), JSON.stringify({ ...readProgress(id), ...patch }));
  } catch {}
}
