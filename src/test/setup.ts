import { beforeEach, vi } from "vitest";

/** Storage di memori: store zustand (persist) dan intent memakai localStorage/sessionStorage. */
function memoryStorage(): Storage {
  let data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    clear: () => (data = new Map()),
    getItem: (k) => data.get(k) ?? null,
    key: (i) => [...data.keys()][i] ?? null,
    removeItem: (k) => void data.delete(k),
    setItem: (k, v) => void data.set(k, String(v)),
  };
}

vi.stubGlobal("localStorage", memoryStorage());
vi.stubGlobal("sessionStorage", memoryStorage());

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
});
