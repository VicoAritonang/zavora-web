import "server-only";
import { revalidateTag, unstable_cache } from "next/cache";

/**
 * Cache baca dua lapis, pola umum media sosial (baca ≫ tulis):
 *
 *  L1  memo per isolate/proses, TTL pendek. Request yang datang bersamaan
 *      berbagi satu promise, jadi lonjakan trafik ke karya yang sama hanya
 *      menjadi satu query (thundering herd).
 *  L2  Next data cache (unstable_cache) bertag. Di Cloudflare disimpan di R2
 *      + cache regional; di `next start` di disk. Ditandai basi lewat
 *      `invalidate(tag)` setelah tulis.
 *
 * Data pribadi (state penonton, sesi) TIDAK lewat sini.
 */

interface Entry {
  exp: number;
  value: Promise<unknown>;
  tags: string[];
}

const L1_MAX = 500;
const l1 = new Map<string, Entry>();

function l1Get(key: string) {
  const e = l1.get(key);
  if (!e) return undefined;
  if (e.exp < Date.now()) {
    l1.delete(key);
    return undefined;
  }
  return e.value;
}

function l1Set(key: string, value: Promise<unknown>, ttlMs: number, tags: string[]) {
  l1.delete(key);
  l1.set(key, { exp: Date.now() + ttlMs, value, tags });
  if (l1.size > L1_MAX) l1.delete(l1.keys().next().value as string);
  // Query gagal tidak boleh ikut tersimpan.
  value.catch(() => l1.delete(key));
}

export interface CacheOpts<A extends unknown[]> {
  /** detik sebelum L2 dihitung ulang */
  revalidate: number;
  tags: (...args: A) => string[];
  /** TTL L1 dalam detik (default 15) */
  memo?: number;
}

/** Bungkus fungsi baca async dengan cache L1 + L2. */
export function cached<A extends (string | number)[], R>(name: string, fn: (...args: A) => Promise<R>, opts: CacheOpts<A>) {
  return (...args: A): Promise<R> => {
    const key = `${name}:${args.join("|")}`;
    const hit = l1Get(key);
    if (hit) return hit as Promise<R>;
    const tags = [name, ...opts.tags(...args)];
    const run = unstable_cache(() => fn(...args), [name, ...args.map(String)], { tags, revalidate: opts.revalidate });
    const value = run().catch((e: unknown) => {
      // Di luar konteks request Next (mis. skrip), unstable_cache tidak tersedia.
      if (e instanceof Error && /incrementalCache|static generation store|outside a request/i.test(e.message)) return fn(...args);
      throw e;
    });
    l1Set(key, value, (opts.memo ?? 15) * 1000, tags);
    return value;
  };
}

/**
 * Tandai data basi setelah tulis. `immediate` untuk data yang pemiliknya
 * harus langsung melihat perubahan (mis. karya baru di profilnya sendiri);
 * selain itu stale-while-revalidate ("max") supaya pembaca lain tetap cepat.
 */
export function invalidate(tags: string[], immediate = false) {
  for (const [key, e] of l1) if (e.tags.some((t) => tags.includes(t))) l1.delete(key);
  for (const t of tags) {
    try {
      revalidateTag(t, immediate ? { expire: 0 } : "max");
    } catch {}
  }
}

export const tag = {
  karya: (id: string) => `karya:${id}`,
  user: (handle: string) => `user:${handle.toLowerCase()}`,
  feed: "feed",
  ruang: (slug: string) => `ruang:${slug}`,
  /** satu galaksi (planet + karya pilihannya); tiap galaksi berdiri sendiri */
  galaxy: (slug: string) => `galaksi:${slug}`,
  /** daftar galaksi di /galaksi */
  galaxies: "galaksi",
  /** asteroid satu planet */
  planet: (id: string) => `planet:${id}`,
};
