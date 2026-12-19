import "server-only";
import { HttpError } from "@/lib/auth/session";
import { SEED_MILIK } from "@/features/toko/katalog";
import { cached, invalidate, tag } from "./cache";
import { db, withDb } from "./client";

/**
 * Toko (migrasi 003). Harga, stok, dan nomor seri hanya ditentukan database:
 * pembelian lewat fungsi toko_beli() dalam satu transaksi.
 */

export interface MilikRow {
  id: string;
  serial: number;
}

const PESAN: Record<string, [number, string]> = {
  item_tidak_ada: [404, "Barang tidak ditemukan."],
  item_tidak_dijual: [409, "Barang ini sedang tidak dijual."],
  sudah_punya: [409, "Barang ini sudah ada di koleksimu."],
  habis: [409, "Edisi ini sudah habis terjual."],
  saldo_kurang: [402, "Koinmu belum cukup."],
};

/** Barang milik @handle untuk dipamerkan (Etalase, bingkai, efek). Akun contoh memakai koleksi seed. */
export const milikPublik = cached(
  "milik",
  (handle: string) =>
    withDb(
      async (sql) => {
        const rows = (await sql.query(`select m.barang_id as id, m.serial from barang_milik m join users u on u.id = m.user_id where u.handle = $1 order by m.created_at`, [handle])) as MilikRow[];
        return rows.length ? rows : (SEED_MILIK[handle] ?? []);
      },
      SEED_MILIK[handle] ?? [],
      { read: true },
    ),
  { revalidate: 300, tags: (handle) => [tag.user(handle)] },
);

/** Dompet, koleksi, dan jumlah terjual per barang (untuk sisa edisi). */
export async function tokoSaya(userId: string) {
  const sql = db();
  await sql.query(`select dompet_pastikan($1)`, [userId]);
  const [saldo, milik, stok] = (await Promise.all([
    sql.query(`select saldo from dompet where user_id = $1`, [userId]),
    sql.query(`select barang_id as id, serial from barang_milik where user_id = $1 order by created_at`, [userId]),
    sql.query(`select id, terjual from toko_barang where aktif`),
  ])) as [{ saldo: number }[], MilikRow[], { id: string; terjual: number }[]];
  return { saldo: saldo[0]?.saldo ?? 0, milik, stok: Object.fromEntries(stok.map((s) => [s.id, { terjual: s.terjual }])) };
}

export async function stokPublik() {
  return withDb(async (sql) => {
    const rows = (await sql.query(`select id, terjual from toko_barang where aktif`)) as { id: string; terjual: number }[];
    return Object.fromEntries(rows.map((r) => [r.id, { terjual: r.terjual }])) as Record<string, { terjual: number }>;
  }, {} as Record<string, { terjual: number }>);
}

export async function beliBarang(user: { id: string; handle: string }, id: string) {
  try {
    const rows = (await db().query(`select serial, saldo from toko_beli($1, $2)`, [user.id, id])) as { serial: number; saldo: number }[];
    invalidate([tag.user(user.handle)], true);
    return rows[0];
  } catch (e) {
    const kode = e instanceof Error ? Object.keys(PESAN).find((k) => e.message.includes(k)) : undefined;
    if (kode) {
      const [status, msg] = PESAN[kode];
      const err = new HttpError(status, msg) as HttpError & { kode?: string };
      err.kode = kode;
      throw err;
    }
    throw e;
  }
}

/** Barang yang dimiliki akun (untuk memeriksa dokumen sebelum disimpan). */
export async function idMilik(userId: string): Promise<Set<string>> {
  const rows = (await db().query(`select barang_id from barang_milik where user_id = $1`, [userId])) as { barang_id: string }[];
  return new Set(rows.map((r) => r.barang_id));
}
