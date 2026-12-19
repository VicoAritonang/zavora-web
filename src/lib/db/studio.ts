import "server-only";
import { authMode, HttpError } from "@/lib/auth/session";
import { findCreator } from "@/lib/data/creators";
import { db } from "./client";

/**
 * Rumah Studio Hours (migrasi 004): pemilik, undangan, dan ketukan pintu.
 * Mode live memakai Neon; mode demo (tanpa database) memakai memori proses,
 * cukup untuk mencoba alurnya di `next dev` dengan dua peramban.
 */

export type StatusAnggota = "diundang" | "mengetuk" | "anggota" | "ditolak";

export interface Aktor {
  id: string;
  handle: string;
  name: string;
}

export interface RumahInfo {
  kode: string;
  nama: string;
  kunci: boolean;
  pemilik: { handle: string; name: string };
}

export interface AnggotaRow {
  handle: string;
  name: string;
  status: StatusAnggota;
  diubah: string;
}

export interface Undangan extends RumahInfo {
  status: StatusAnggota;
  diubah: string;
}

interface Repo {
  rumahSaya(a: Aktor): Promise<RumahInfo | null>;
  buat(a: Aktor, nama: string): Promise<RumahInfo>;
  info(kode: string): Promise<RumahInfo | null>;
  status(kode: string, handle: string): Promise<StatusAnggota | null>;
  setStatus(kode: string, handle: string, status: StatusAnggota, oleh: Aktor | null): Promise<boolean>;
  hapus(kode: string, handle: string): Promise<void>;
  anggota(kode: string): Promise<AnggotaRow[]>;
  untukku(a: Aktor): Promise<Undangan[]>;
  atur(kode: string, patch: { nama?: string; kunci?: boolean }): Promise<void>;
  teman(a: Aktor): Promise<{ handle: string; name: string }[]>;
  undanganSejamTerakhir(a: Aktor): Promise<number>;
  kabari(handle: string, kind: "rumah_undangan" | "rumah_ketuk", aktor: Aktor, payload: Record<string, unknown>): Promise<void>;
}

const ALFABET = "abcdefghijkmnpqrstuvwxyz23456789";
export function kodeBaru() {
  const b = crypto.getRandomValues(new Uint8Array(10));
  return Array.from(b, (x) => ALFABET[x % ALFABET.length]).join("");
}

// ── Neon ─────────────────────────────────────────────────────────────

const INFO = `r.kode, r.nama, r.kunci, json_build_object('handle', u.handle::text, 'name', u.name) as pemilik`;

const neonRepo: Repo = {
  async rumahSaya(a) {
    const rows = (await db().query(`select ${INFO} from studio_rumah r join users u on u.id = r.pemilik_id where r.pemilik_id = $1`, [a.id])) as RumahInfo[];
    return rows[0] ?? null;
  },
  async buat(a, nama) {
    for (let i = 0; i < 3; i++) {
      const rows = (await db().query(
        `insert into studio_rumah (kode, pemilik_id, nama) values ($1, $2, $3)
         on conflict (pemilik_id) do update set diubah = now()
         returning kode`,
        [kodeBaru(), a.id, nama],
      ).catch((e: { code?: string }) => {
        if (e.code === "23505") return null; // tabrakan kode, coba lagi
        throw e;
      })) as { kode: string }[] | null;
      if (rows?.[0]) return (await this.info(rows[0].kode))!;
    }
    throw new HttpError(500, "Gagal membuat rumah. Coba lagi.");
  },
  async info(kode) {
    const rows = (await db().query(`select ${INFO} from studio_rumah r join users u on u.id = r.pemilik_id where r.kode = $1`, [kode])) as RumahInfo[];
    return rows[0] ?? null;
  },
  async status(kode, handle) {
    const rows = (await db().query(`select a.status from studio_rumah_anggota a join users u on u.id = a.user_id where a.kode = $1 and u.handle = $2`, [kode, handle])) as { status: StatusAnggota }[];
    return rows[0]?.status ?? null;
  },
  async setStatus(kode, handle, status, oleh) {
    const rows = (await db().query(
      `insert into studio_rumah_anggota (kode, user_id, status, oleh)
       select $1, u.id, $3, $4 from users u where u.handle = $2
       on conflict (kode, user_id) do update set status = excluded.status, oleh = coalesce(excluded.oleh, studio_rumah_anggota.oleh), diubah = now()
       returning 1 as ok`,
      [kode, handle, status, oleh?.id ?? null],
    )) as { ok: number }[];
    return rows.length > 0;
  },
  async hapus(kode, handle) {
    await db().query(`delete from studio_rumah_anggota a using users u where u.id = a.user_id and a.kode = $1 and u.handle = $2`, [kode, handle]);
  },
  async anggota(kode) {
    return (await db().query(
      `select u.handle::text as handle, u.name, a.status, a.diubah from studio_rumah_anggota a join users u on u.id = a.user_id where a.kode = $1 order by a.diubah desc limit 60`,
      [kode],
    )) as AnggotaRow[];
  },
  async untukku(a) {
    return (await db().query(
      `select ${INFO}, m.status, m.diubah from studio_rumah_anggota m join studio_rumah r on r.kode = m.kode join users u on u.id = r.pemilik_id
       where m.user_id = $1 and m.status in ('diundang', 'anggota', 'mengetuk') order by m.diubah desc limit 20`,
      [a.id],
    )) as Undangan[];
  },
  async atur(kode, patch) {
    await db().query(`update studio_rumah set nama = coalesce($2, nama), kunci = coalesce($3, kunci), diubah = now() where kode = $1`, [kode, patch.nama ?? null, patch.kunci ?? null]);
  },
  async teman(a) {
    // Saling mengikuti lebih dulu, lalu yang kamu ikuti.
    return (await db().query(
      `select u.handle::text as handle, u.name from follows f join users u on u.id = f.followee_id
       left join follows b on b.follower_id = f.followee_id and b.followee_id = f.follower_id
       where f.follower_id = $1 order by (b.follower_id is not null) desc, f.created_at desc limit 40`,
      [a.id],
    )) as { handle: string; name: string }[];
  },
  async undanganSejamTerakhir(a) {
    const rows = (await db().query(`select count(*)::int as n from studio_rumah_anggota where oleh = $1 and dibuat > now() - interval '1 hour'`, [a.id])) as { n: number }[];
    return rows[0]?.n ?? 0;
  },
  async kabari(handle, kind, aktor, payload) {
    await db().query(`insert into notifications (user_id, kind, actor_id, payload) select u.id, $2, $3, $4::jsonb from users u where u.handle = $1`, [handle, kind, aktor.id, JSON.stringify(payload)]);
  },
};

// ── Memori (mode demo) ───────────────────────────────────────────────

interface Mem {
  rumah: Map<string, { kode: string; pemilik: { handle: string; name: string }; nama: string; kunci: boolean }>;
  anggota: Map<string, Map<string, { name: string; status: StatusAnggota; oleh: string | null; dibuat: number; diubah: number }>>;
}
const g = globalThis as unknown as { __zvStudio?: Mem };
const mem = (g.__zvStudio ??= { rumah: new Map(), anggota: new Map() });
const nameOf = (handle: string) => findCreator(handle)?.name ?? handle;

const memRepo: Repo = {
  async rumahSaya(a) {
    for (const r of mem.rumah.values()) if (r.pemilik.handle === a.handle) return { ...r };
    return null;
  },
  async buat(a, nama) {
    const ada = await this.rumahSaya(a);
    if (ada) return ada;
    const r = { kode: kodeBaru(), pemilik: { handle: a.handle, name: a.name }, nama, kunci: true };
    mem.rumah.set(r.kode, r);
    return { ...r };
  },
  async info(kode) {
    const r = mem.rumah.get(kode);
    return r ? { ...r } : null;
  },
  async status(kode, handle) {
    return mem.anggota.get(kode)?.get(handle)?.status ?? null;
  },
  async setStatus(kode, handle, status, oleh) {
    const m = mem.anggota.get(kode) ?? new Map();
    mem.anggota.set(kode, m);
    const prev = m.get(handle);
    m.set(handle, { name: prev?.name ?? nameOf(handle), status, oleh: oleh?.handle ?? prev?.oleh ?? null, dibuat: prev?.dibuat ?? Date.now(), diubah: Date.now() });
    return true;
  },
  async hapus(kode, handle) {
    mem.anggota.get(kode)?.delete(handle);
  },
  async anggota(kode) {
    return [...(mem.anggota.get(kode) ?? new Map()).entries()].map(([handle, v]) => ({ handle, name: v.name, status: v.status, diubah: new Date(v.diubah).toISOString() })).sort((a, b) => b.diubah.localeCompare(a.diubah));
  },
  async untukku(a) {
    const out: Undangan[] = [];
    for (const [kode, m] of mem.anggota) {
      const v = m.get(a.handle);
      const r = mem.rumah.get(kode);
      if (v && r && v.status !== "ditolak") out.push({ ...r, status: v.status, diubah: new Date(v.diubah).toISOString() });
    }
    return out.sort((x, y) => y.diubah.localeCompare(x.diubah));
  },
  async atur(kode, patch) {
    const r = mem.rumah.get(kode);
    if (r) Object.assign(r, Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined)));
  },
  async teman() {
    return [];
  },
  async undanganSejamTerakhir(a) {
    let n = 0;
    for (const m of mem.anggota.values()) for (const v of m.values()) if (v.oleh === a.handle && Date.now() - v.dibuat < 3_600_000) n++;
    return n;
  },
  async kabari() {},
};

export const studioRepo = (): Repo => (authMode() === "live" ? neonRepo : memRepo);

/** Simpan nama di memori demo saat seseorang memperkenalkan diri (mengetuk/masuk). */
export function kenalkan(kode: string, a: Aktor) {
  if (authMode() === "live") return;
  const v = mem.anggota.get(kode)?.get(a.handle);
  if (v) v.name = a.name;
}
