import "server-only";
import { authMode, HttpError } from "@/lib/auth/session";
import { RASA_DIMS, type Karya } from "@/lib/core/types";
import { ruang as katalogRuang } from "@/lib/data/community";
import { kreatorContoh } from "@/lib/data/creators";
import { getKarya } from "@/lib/data/karya";
import { cached, invalidate, tag } from "@/lib/db/cache";
import { db, withDb } from "@/lib/db/client";
import { KARYA_COLS, karyaFromRow, toCreator, USER_COLS, type KaryaRow, type UserRow } from "@/lib/db/repo";
import type { GalaxyThemeId, PlanetLook } from "@/lib/galaksi/types";
import { hashString } from "@/lib/utils";
import { alasanTolak, geserDariPlanet, hariWib, idAcak, letakSpiral, targetPekan, terapkan, warnaAcak } from "./aturan";
import { bentukDari } from "./bentuk";
import type { LangitInput } from "./schema";
import { langitBawaan, seedLangit, seedSemuaLangit } from "./seed";
import { BATAS, type Aksi, type Bintang, type Langit, type Rasi } from "./types";

/**
 * Langit di Neon (migrasi 005). Satu pemuat untuk satu Ruang maupun semua
 * Ruang: lima query, berapa pun jumlah Ruangnya. Tiap langit punya tag cache
 * sendiri, jadi menyalakan bintang di satu Ruang tidak mengganggu yang lain.
 */

const tagLangit = tag.langit;
const TAG_SEMUA_LANGIT = tag.semuaLangit;

interface MetaRow {
  slug: string;
  name: string;
  description: string;
  hue: number;
  members: number;
  nama: string | null;
  kalimat: string | null;
  tema: GalaxyThemeId | null;
  look: PlanetLook | null;
  sematan: string[] | null;
  p_nama: string | null;
  p_kalimat: string | null;
  p_tema: GalaxyThemeId | null;
  p_look: PlanetLook | null;
  p_sematan: string[] | null;
  cahaya: number;
  lalu: number;
}
interface BintangRow {
  id: string;
  ruang: string;
  handle: string;
  hari: string;
  jenis: Bintang["jenis"];
  kalimat: string;
  karya: string | null;
  x: number;
  y: number;
  warna: number;
  sinar: number;
  terjawab: boolean;
  dibuat: string;
  bantu: string[];
}
interface KaryaBintangRow {
  ruang: string;
  id: string;
  title: string;
  handle: string;
  dibuat: string;
  apresiasi: number;
}
interface RasiRow extends Omit<Rasi, "selesai" | "pembuka" | "titik"> {
  ruang: string;
  selesai: string | null;
  pembuka: string | null;
  titik: { urut: number; handle: string; kalimat: string; karya: string | null; dibuat: string }[];
}
type Mentah = Omit<Langit, "karya"> & { karyaRows: KaryaRow[] };

const PEKAN = `(date_trunc('week', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta')`;

async function muat(slugs: string[], perRuang: number): Promise<Mentah[]> {
  return withDb(async (sql) => {
    const meta = (await sql.query(
      `select r.slug, r.name, r.description, r.hue, r.members_count as members, l.nama, l.kalimat, l.tema, l.look, l.sematan,
         p.name as p_nama, p.line as p_kalimat, p.galaxy_slug as p_tema, p.look as p_look, p.sematan as p_sematan,
         (select count(*) from bintang b where b.ruang_slug = r.slug and b.dibuat >= ${PEKAN})::int
           + (select count(*) from bintang_sinar s join bintang b on b.id = s.bintang_id where b.ruang_slug = r.slug and s.dibuat >= ${PEKAN})::int
           + (select count(*) from rasi_titik t join rasi x on x.id = t.rasi_id where x.ruang_slug = r.slug and t.dibuat >= ${PEKAN})::int as cahaya,
         (select count(*) from bintang b where b.ruang_slug = r.slug and b.dibuat >= ${PEKAN} - interval '7 days' and b.dibuat < ${PEKAN})::int
           + (select count(*) from bintang_sinar s join bintang b on b.id = s.bintang_id where b.ruang_slug = r.slug and s.dibuat >= ${PEKAN} - interval '7 days' and s.dibuat < ${PEKAN})::int
           + (select count(*) from rasi_titik t join rasi x on x.id = t.rasi_id where x.ruang_slug = r.slug and t.dibuat >= ${PEKAN} - interval '7 days' and t.dibuat < ${PEKAN})::int as lalu
       from ruang r left join langit l on l.ruang_slug = r.slug
       left join lateral (
         select p.name, p.line, p.galaxy_slug, p.look, array(select s.karya_id from planet_showcase s where s.planet_id = p.id order by s.position limit 4) as sematan
         from planets p where p.ruang_slug = r.slug and p.status = 'live' order by p.created_at, p.id limit 1
       ) p on true
       where r.slug = any($1)`,
      [slugs],
    )) as MetaRow[];
    if (!meta.length) return [];
    const disemat = meta.map((m) => ({ ruang: m.slug, ids: m.sematan ?? m.p_sematan ?? [] }));
    const [bintang, karyaRows, rasi] = (await Promise.all([
      sql.query(
        `select * from (
           select b.id, b.ruang_slug as ruang, u.handle::text as handle, b.hari::text as hari, b.jenis, b.kalimat, b.karya_id as karya, b.x, b.y, b.warna, b.sinar,
             (b.terjawab is not null) as terjawab, b.dibuat,
             coalesce((select array_agg(h.handle::text) from (select uh.handle from bintang_sinar s join users uh on uh.id = s.user_id where s.bintang_id = b.id and s.bantu order by s.dibuat limit 6) h), '{}') as bantu,
             row_number() over (partition by b.ruang_slug order by b.dibuat desc) as n
           from bintang b join users u on u.id = b.user_id
           where b.ruang_slug = any($1) and b.dibuat > now() - make_interval(days => $2)
         ) x where n <= $3`,
        [slugs, BATAS.hariTampil, perRuang],
      ),
      // Karya yang terbit di Ruang menyala sendiri, kecuali anggotanya memilih tidak tampil.
      sql.query(
        `select * from (
           select x.ruang, k.id, k.title, u.handle::text as handle, k.published_at as dibuat, k.appreciation_count as apresiasi,
             row_number() over (partition by x.ruang order by x.semat desc, k.published_at desc) as n
           from (
             select ruang, id, bool_or(semat) as semat from (
             select ruang_slug as ruang, id, false as semat from karya where ruang_slug = any($1) and status = 'published' and visibility = 'public'
             union all
             select s.ruang, i.id, true from jsonb_to_recordset($2::jsonb) as s(ruang text, ids jsonb), lateral (select jsonb_array_elements_text(s.ids) as id) i
             ) g group by ruang, id
           ) x join karya k on k.id = x.id and k.status = 'published' and k.visibility = 'public' join users u on u.id = k.owner_id
           where not exists (select 1 from ruang_members m where m.ruang_slug = x.ruang and m.user_id = k.owner_id and not m.galaxy_visible)
         ) y where n <= $3`,
        [slugs, JSON.stringify(disemat), Math.min(60, perRuang)],
      ),
      sql.query(
        `select * from (
           select r.id, r.ruang_slug as ruang, r.bentuk, r.judul, r.ajakan, r.jumlah, r.dibuat, r.selesai, p.handle::text as pembuka,
             coalesce((select jsonb_agg(jsonb_build_object('urut', t.urut, 'handle', u.handle::text, 'kalimat', t.kalimat, 'karya', t.karya_id, 'dibuat', t.dibuat) order by t.urut)
                       from rasi_titik t join users u on u.id = t.user_id where t.rasi_id = r.id), '[]') as titik,
             row_number() over (partition by r.ruang_slug order by r.dibuat desc) as n
           from rasi r left join users p on p.id = r.pembuka where r.ruang_slug = any($1)
         ) x where n <= $2 order by dibuat`,
        [slugs, BATAS.rasi],
      ),
    ])) as [BintangRow[], KaryaBintangRow[], RasiRow[]];

    // Kreator dan karya di luar katalog bawaan, sekali ambil untuk semua Ruang.
    const handles = [...new Set([...bintang.flatMap((b) => [b.handle, ...b.bantu]), ...karyaRows.map((k) => k.handle), ...rasi.flatMap((r) => [r.pembuka ?? "", ...r.titik.map((t) => t.handle)])])].filter((h) => h && !kreatorContoh(h));
    const ids = [...new Set([...bintang.map((b) => b.karya), ...karyaRows.map((k) => k.id), ...rasi.flatMap((r) => r.titik.map((t) => t.karya))])].filter((x): x is string => !!x && !getKarya(x));
    const [kreator, karya] = (await Promise.all([
      handles.length ? sql.query(`select ${USER_COLS} from users where handle = any($1)`, [handles]) : [],
      ids.length ? sql.query(`select ${KARYA_COLS} from karya k join users u on u.id = k.owner_id where k.id = any($1::text[]) and k.status = 'published' and k.visibility = 'public'`, [ids]) : [],
    ])) as [UserRow[], KaryaRow[]];
    const publik = new Set(karya.map((k) => k.id));
    const terlihat = (id: string | null) => (id && (getKarya(id) || publik.has(id)) ? id : undefined);

    return meta.map((m) => {
      const bawaan = langitBawaan({ slug: m.slug, name: m.name, description: m.description, hue: m.hue, members: m.members });
      const sematan = m.sematan ?? m.p_sematan ?? [];
      const punya: Bintang[] = bintang.filter((b) => b.ruang === m.slug).map((b) => ({ id: b.id, handle: b.handle, dibuat: new Date(b.dibuat).toISOString(), hari: b.hari, jenis: b.jenis, kalimat: b.kalimat, karya: terlihat(b.karya), x: b.x, y: b.y, warna: b.warna, sinar: b.sinar, bantu: b.bantu, terjawab: b.terjawab || undefined }));
      const terbit: Bintang[] = karyaRows
        .filter((k) => k.ruang === m.slug)
        .map((k) => ({ id: `k:${k.id}`, handle: k.handle, dibuat: new Date(k.dibuat).toISOString(), hari: hariWib(k.dibuat), jenis: "karya", kalimat: k.title, karya: k.id, ...letakSpiral(hashString(k.id)), warna: warnaAcak(k.id), sinar: Math.min(40, Math.round(k.apresiasi / 12)), bantu: [], otomatis: true, sematan: sematan.includes(k.id) }));
      const milik: Rasi[] = rasi.filter((r) => r.ruang === m.slug).map((r) => ({ id: r.id, bentuk: r.bentuk, judul: r.judul, ajakan: r.ajakan, jumlah: r.jumlah, pembuka: r.pembuka ?? undefined, dibuat: new Date(r.dibuat).toISOString(), selesai: r.selesai ? new Date(r.selesai).toISOString() : undefined, titik: r.titik.map((t) => ({ ...t, karya: terlihat(t.karya) })) }));
      const dipakai = new Set([...punya, ...terbit].flatMap((b) => [b.handle, ...b.bantu]).concat(milik.flatMap((r) => [r.pembuka ?? "", ...r.titik.map((t) => t.handle)])));
      const idKarya = new Set([...punya, ...terbit].map((b) => b.karya).concat(milik.flatMap((r) => r.titik.map((t) => t.karya))));
      return {
        ...bawaan,
        nama: m.nama ?? m.p_nama ?? bawaan.nama,
        kalimat: m.kalimat ?? m.p_kalimat?.slice(0, 140) ?? bawaan.kalimat,
        tema: m.tema ?? m.p_tema ?? bawaan.tema,
        look: m.look ?? m.p_look ?? bawaan.look,
        sematan,
        bintang: [...punya, ...terbit].sort((a, b) => Date.parse(b.dibuat) - Date.parse(a.dibuat)),
        rasi: milik,
        pekan: { cahaya: m.cahaya, lalu: m.lalu, target: targetPekan(m.lalu) },
        kreator: kreator.map(toCreator).filter((c) => dipakai.has(c.handle)),
        karyaRows: karya.filter((k) => idKarya.has(k.id)),
      };
    });
  }, [] as Mentah[], { read: true });
}

// URL media ditandatangani setelah cache dibaca (lihat db/repo.ts).
const lengkapi = async ({ karyaRows, ...l }: Mentah): Promise<Langit> => ({ ...l, karya: await Promise.all(karyaRows.map(karyaFromRow)) });

const satu = cached("langit-satu", async (slug: string) => (await muat([slug], BATAS.bintang))[0] ?? null, { revalidate: 60, tags: (slug) => [tagLangit(slug)], memo: 8 });
const semua = cached("langit-semua", () => muat(katalogRuang.map((r) => r.slug), 40), { revalidate: 120, tags: () => [TAG_SEMUA_LANGIT] });

/**
 * Kegiatan contoh hanya untuk demo yang diminta terang-terangan (atau dev lokal).
 * authMode() saja tidak cukup: build di Cloudflare tidak punya database, jadi
 * terbaca "demo" dan bintang karangan ikut terpanggang ke halaman statis.
 */
const kosong = () => authMode() === "live" || (process.env.ZAVORA_AUTH !== "demo" && process.env.NODE_ENV === "production");

export async function getLangit(slug: string): Promise<Langit | null> {
  const l = await satu(slug);
  return l ? lengkapi(l) : seedLangit(slug, Date.now(), kosong());
}

export async function semuaLangit(): Promise<Langit[]> {
  const list = await semua();
  if (!list.length) return seedSemuaLangit(Date.now(), kosong());
  const urutan = new Map(katalogRuang.map((r, i) => [r.slug, i]));
  return Promise.all([...list].sort((a, b) => (urutan.get(a.ruang) ?? 0) - (urutan.get(b.ruang) ?? 0)).map(lengkapi));
}

// ── penonton & tulis ─────────────────────────────────────────────────

export interface AkuDiLangit {
  anggota: boolean;
  host: boolean;
  /** id bintang yang sudah kusinari */
  sinari: string[];
}

export async function akuDiLangit(userId: string, slug: string): Promise<AkuDiLangit> {
  const sql = db();
  const [m, s] = (await Promise.all([
    sql.query(`select role from ruang_members where ruang_slug = $1 and user_id = $2`, [slug, userId]),
    sql.query(`select s.bintang_id as id from bintang_sinar s join bintang b on b.id = s.bintang_id where s.user_id = $2 and b.ruang_slug = $1 and b.dibuat > now() - make_interval(days => $3)`, [slug, userId, BATAS.hariTampil]),
  ])) as [{ role: string }[], { id: string }[]];
  return { anggota: m.length > 0, host: m[0]?.role === "host", sinari: s.map((x) => x.id) };
}

/** Karya tayang milik penonton, untuk dilampirkan ke bintang atau titik rasi. */
export async function karyaSaya(userId: string): Promise<Karya[]> {
  const rows = (await db().query(`select ${KARYA_COLS} from karya k join users u on u.id = k.owner_id where k.owner_id = $1 and k.status = 'published' and k.visibility = 'public' order by k.published_at desc limit 18`, [userId])) as KaryaRow[];
  return Promise.all(rows.map(karyaFromRow));
}

const beri = (userIdSql: string, kind: string) => `insert into notifications (user_id, kind, actor_id, payload) select ${userIdSql}, '${kind}', $2::uuid, $3::jsonb`;

/**
 * Jalankan satu aksi. Aturan yang sama dengan klien (alasanTolak) memberi pesan
 * yang ramah; kunci unik di database yang menjamin saat dua orang bersamaan.
 */
export async function jalankanAksi(user: { id: string; handle: string }, slug: string, a: Aksi): Promise<Langit> {
  const sql = db();
  const [segar] = await muat([slug], BATAS.bintang);
  if (!segar) throw new HttpError(404, "Langit ini tidak ada.");
  const aku = await akuDiLangit(user.id, slug);
  const now = Date.now();
  const l: Langit = { ...segar, karya: [] };
  const tolak = alasanTolak(l, a, { handle: user.handle, host: aku.host, now });
  if (tolak) throw new HttpError(409, tolak);
  // Menulis di langit berarti menjadi anggota: tidak ada langkah gabung terpisah.
  if (!aku.anggota && a.aksi !== "padam") await sql.query(`insert into ruang_members (ruang_slug, user_id) values ($1, $2) on conflict do nothing`, [slug, user.id]);

  const karyaku = async (id: string | undefined) => {
    if (!id) return null;
    const k = (await sql.query(`select 1 from karya where id = $1 and owner_id = $2 and status = 'published' and visibility = 'public'`, [id, user.id])) as unknown[];
    if (!k.length) throw new HttpError(400, "Lampirkan karyamu sendiri yang sudah tayang.");
    return id;
  };
  let id = "";
  try {
    switch (a.aksi) {
      case "nyala": {
        id = idAcak("b");
        const p = geserDariPlanet(a.x, a.y);
        const k = await karyaku(a.karya);
        await sql.query(`insert into bintang (id, ruang_slug, user_id, jenis, kalimat, karya_id, x, y, warna) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)`, [id, slug, user.id, a.jenis === "sinyal" ? "sinyal" : k ? "karya" : "kabar", a.kalimat, k, p.x, p.y, a.warna % RASA_DIMS.length]);
        break;
      }
      case "padam":
        await sql.query(`delete from bintang where id = $1 and ruang_slug = $2`, [a.bintang, slug]);
        break;
      case "sinar":
        if (a.on) {
          const r = (await sql.query(
            `insert into bintang_sinar (bintang_id, user_id, bantu) values ($1, $2, $3)
             on conflict (bintang_id, user_id) do update set bantu = excluded.bantu where excluded.bantu and not bintang_sinar.bantu returning 1 as ok`,
            [a.bintang, user.id, !!a.bantu],
          )) as unknown[];
          if (r.length && a.bantu) await sql.query(`${beri("b.user_id", "sinyal-bantu")} from bintang b where b.id = $1`, [a.bintang, user.id, JSON.stringify({ ruang: slug, bintang: a.bintang })]);
        } else await sql.query(`delete from bintang_sinar where bintang_id = $1 and user_id = $2`, [a.bintang, user.id]);
        break;
      case "terjawab":
        await sql.query(`update bintang set terjawab = now() where id = $1 and user_id = $2`, [a.bintang, user.id]);
        break;
      case "rasi-buka":
        id = idAcak("r");
        await sql.query(`insert into rasi (id, ruang_slug, pembuka, bentuk, judul, ajakan, jumlah) values ($1, $2, $3, $4, $5, $6, $7)`, [id, slug, user.id, a.bentuk, a.judul, a.ajakan, bentukDari(a.bentuk).titik.length]);
        break;
      case "rasi-isi": {
        const k = await karyaku(a.karya);
        await sql.query(`insert into rasi_titik (rasi_id, urut, user_id, kalimat, karya_id) values ($1, $2, $3, $4, $5)`, [a.rasi, a.urut, user.id, a.kalimat, k]);
        await sql.query(`update rasi set selesai = now() where id = $1 and selesai is null and (select count(*) from rasi_titik where rasi_id = $1) >= jumlah`, [a.rasi]);
        break;
      }
      case "rasi-tutup":
        await sql.query(`delete from rasi where id = $1 and ruang_slug = $2 and selesai is null`, [a.rasi, slug]);
        break;
    }
  } catch (e) {
    // 23505: kunci unik. Dua permintaan bersamaan; yang kedua diberi tahu dengan bahasa biasa.
    if ((e as { code?: string }).code !== "23505") throw e;
    throw new HttpError(409, a.aksi === "nyala" ? "Bintangmu hari ini sudah menyala. Besok lagi, ya." : a.aksi === "rasi-isi" ? "Titik ini baru saja diisi orang lain. Lihat dulu lanjutannya." : "Rasi lain baru saja dibuka.");
  }
  invalidate([tagLangit(slug)], true);
  invalidate([TAG_SEMUA_LANGIT]);
  return terapkan(l, a, { handle: user.handle, now }, id);
}

/** Anggota memilih apakah karyanya yang terbit di Ruang ikut menyala di langitnya. */
export async function aturTampil(userId: string, slug: string, tampil: boolean) {
  const rows = (await db().query(`update ruang_members set galaxy_visible = $3 where ruang_slug = $1 and user_id = $2 returning 1 as ok`, [slug, userId, tampil])) as unknown[];
  if (!rows.length) throw new HttpError(404, "Kamu belum bergabung dengan Ruang ini.");
  invalidate([tagLangit(slug), TAG_SEMUA_LANGIT], true);
}

export async function tampilSaya(userId: string) {
  return (await db().query(`select m.ruang_slug as slug, r.name, m.galaxy_visible as visible from ruang_members m join ruang r on r.slug = m.ruang_slug where m.user_id = $1 order by m.joined_at`, [userId])) as { slug: string; name: string; visible: boolean }[];
}

/** Host menata langitnya. Karya sematan disaring: publik, dan milik anggota atau terbit di Ruang ini. */
export async function simpanLangit(userId: string, slug: string, p: LangitInput): Promise<void> {
  const aku = await akuDiLangit(userId, slug);
  if (!aku.host) throw new HttpError(403, "Hanya host Ruang yang bisa menata langitnya.");
  await db().query(
    `insert into langit (ruang_slug, nama, kalimat, tema, look, sematan)
     select $1, $2, $3, $4, $5::jsonb, coalesce((select array_agg(k.id order by x.n) from unnest($6::text[]) with ordinality x(id, n) join karya k on k.id = x.id and k.status = 'published' and k.visibility = 'public'
       where k.ruang_slug = $1 or exists (select 1 from ruang_members m where m.ruang_slug = $1 and m.user_id = k.owner_id)), '{}')
     on conflict (ruang_slug) do update set nama = excluded.nama, kalimat = excluded.kalimat, tema = excluded.tema, look = excluded.look, sematan = excluded.sematan, diubah = now()`,
    [slug, p.nama, p.kalimat, p.tema, JSON.stringify(p.look), p.sematan],
  );
  invalidate([tagLangit(slug), TAG_SEMUA_LANGIT], true);
}

