/**
 * Pagar biaya rute AI: batas per klien dan cache jawaban (plan/12 §5).
 * Tersimpan di memori isolate, jadi ini batas lunak, bukan kuota pasti.
 */

const hits = new Map<string, number[]>();

export function rateLimit(key: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < windowMs);
  if (recent.length >= limit) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

export function clientKey(req: Request) {
  return req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "lokal";
}

/** LRU kecil: permintaan yang sama tidak dibayar dua kali. */
class Memo {
  private store = new Map<string, unknown>();
  constructor(private max: number) {}
  get(key: string) {
    const v = this.store.get(key);
    if (v !== undefined) {
      this.store.delete(key);
      this.store.set(key, v);
    }
    return v;
  }
  set(key: string, value: unknown) {
    this.store.set(key, value);
    if (this.store.size > this.max) this.store.delete(this.store.keys().next().value as string);
  }
}

export const memo = new Memo(100);
