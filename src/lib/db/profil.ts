import "server-only";
import { HttpError } from "@/lib/auth/session";
import { barangDipakai, parseDoc } from "@/features/tata/schema";
import { defaultDoc, seedDoc, tiru } from "@/features/tata/presets";
import type { ProfilDoc } from "@/features/tata/types";
import { findCreator } from "@/lib/data/creators";
import { karya, karyaBy } from "@/lib/data/karya";
import type { Creator } from "@/lib/core/types";
import { cached, invalidate, tag } from "./cache";
import { db, withDb } from "./client";
import { idMilik } from "./toko";

/**
 * Tata Profil di Neon (migrasi 003). Bacaan publik dicache per handle;
 * tulis divalidasi ulang di sini (Zod + kepemilikan barang toko), jadi
 * dokumen dari klien tidak pernah dipercaya begitu saja.
 */

interface Row {
  doc: unknown;
  jumlah_tiru: number;
  tiru_dari: string | null;
}

const tersimpan = cached(
  "profil",
  (handle: string) =>
    withDb(
      async (sql) => {
        const rows = (await sql.query(
          `select p.doc, p.jumlah_tiru, s.handle::text as tiru_dari from profil_tata p join users u on u.id = p.user_id left join users s on s.id = p.tiru_dari where u.handle = $1`,
          [handle],
        )) as Row[];
        return rows[0] ?? null;
      },
      null as Row | null,
      { read: true },
    ),
  // memo pendek: isolate lain tidak tahu dokumen ini baru disimpan, dan hasil bacanya ikut tersimpan di halaman ISR
  { revalidate: 300, tags: (handle) => [tag.user(handle)], memo: 1 },
);

/** Dokumen milik sendiri, langsung dari database: Mode Tata tidak boleh mulai dari salinan cache. */
export async function profilSendiri(userId: string): Promise<ProfilDoc | null> {
  const rows = (await db().query(
    `select p.doc, s.handle::text as tiru_dari from profil_tata p left join users s on s.id = p.tiru_dari where p.user_id = $1`,
    [userId],
  )) as Pick<Row, "doc" | "tiru_dari">[];
  if (!rows[0]) return null;
  const doc = parseDoc(rows[0].doc);
  return { ...doc, tiruDari: rows[0].tiru_dari ?? doc.tiruDari ?? null };
}

/** Dokumen yang tampil di /@handle: tersimpan, atau profil contoh, atau bawaan dari craft & hue. */
export async function profilPublik(c: Creator): Promise<{ doc: ProfilDoc; jumlah: number }> {
  const row = await tersimpan(c.handle);
  if (row) {
    try {
      const doc = parseDoc(row.doc);
      return { doc: { ...doc, tiruDari: row.tiru_dari ?? doc.tiruDari ?? null }, jumlah: row.jumlah_tiru };
    } catch {
      // dokumen lama/rusak: tampilkan bawaan, jangan sampai profil tidak bisa dibuka
    }
  }
  return { doc: seedDoc(c, karyaBy(c.handle), karya) ?? defaultDoc(c), jumlah: 0 };
}

async function pastikanMilik(userId: string, doc: ProfilDoc) {
  const perlu = barangDipakai(doc);
  if (!perlu.length) return;
  const punya = await idMilik(userId);
  const kurang = perlu.filter((id) => !punya.has(id));
  if (kurang.length) throw new HttpError(409, `Barang ini belum ada di koleksimu: ${kurang.join(", ")}`);
}

export async function simpanProfil(user: { id: string; handle: string }, input: unknown) {
  const doc = parseDoc(input);
  await pastikanMilik(user.id, doc);
  // kredit tiru dipegang database (tiru_dari), bukan dokumen kiriman klien
  const { tiruDari: _t, ...rest } = doc;
  void _t;
  await db().query(
    `insert into profil_tata (user_id, doc) values ($1, $2::jsonb)
     on conflict (user_id) do update set doc = excluded.doc, updated_at = now()`,
    [user.id, JSON.stringify(rest)],
  );
  invalidate([tag.user(user.handle)], true);
}

/** Tiru tata letak @dari ke akun ini: gaya & susunan saja, isi pribadi dikosongkan. */
export async function tiruProfil(user: { id: string; handle: string }, dari: string) {
  if (dari === user.handle) throw new HttpError(400, "Itu tata letakmu sendiri.");
  const sql = db();
  const src = (await sql.query(`select id, handle::text as handle from users where handle = $1`, [dari])) as { id: string; handle: string }[];
  const c = findCreator(dari);
  if (!src[0] && !c) throw new HttpError(404, "Profil sumber tidak ditemukan.");
  const asal = c ? await profilPublik(c) : await (async () => {
    const r = await tersimpan(dari);
    if (!r) throw new HttpError(404, "Profil ini belum menata tata letaknya.");
    return { doc: parseDoc(r.doc), jumlah: r.jumlah_tiru };
  })();
  const punya = await idMilik(user.id);
  const doc = tiru(asal.doc, dari, (id) => punya.has(id));
  const { tiruDari: _t, ...rest } = doc;
  void _t;
  const sumber = src[0]?.id ?? null;
  await sql.transaction([
    sql.query(
      `insert into profil_tata (user_id, doc, tiru_dari) values ($1, $2::jsonb, $3)
       on conflict (user_id) do update set doc = excluded.doc, tiru_dari = excluded.tiru_dari, updated_at = now()`,
      [user.id, JSON.stringify(rest), sumber],
    ),
    // sumber yang belum pernah menyimpan dokumen tetap dihitung: barisnya dibuat dari dokumen yang tampil
    ...(sumber
      ? [
          sql.query(`insert into profil_tata (user_id, doc) values ($1, $2::jsonb) on conflict (user_id) do nothing`, [sumber, JSON.stringify({ ...asal.doc, tiruDari: undefined })]),
          sql.query(`insert into tata_tiru (sumber_id, peniru_id) values ($1, $2) on conflict do nothing`, [sumber, user.id]),
        ]
      : []),
  ]);
  invalidate([tag.user(user.handle), tag.user(dari)], true);
}

export interface GayaPopuler {
  handle: string;
  doc: ProfilDoc;
  jumlah: number;
}

/** Tata letak yang paling banyak ditiru, untuk /gaya. */
export const galeriGaya = cached(
  "gaya",
  () =>
    withDb(
      async (sql) => {
        const rows = (await sql.query(
          `select u.handle::text as handle, p.doc, p.jumlah_tiru from profil_tata p join users u on u.id = p.user_id where p.jumlah_tiru > 0 order by p.jumlah_tiru desc, p.updated_at desc limit 24`,
        )) as { handle: string; doc: unknown; jumlah_tiru: number }[];
        return rows.flatMap((r) => {
          try {
            return [{ handle: r.handle, doc: parseDoc(r.doc), jumlah: r.jumlah_tiru }];
          } catch {
            return [];
          }
        });
      },
      [] as GayaPopuler[],
      { read: true },
    ),
  { revalidate: 600, tags: () => ["gaya"] },
);
