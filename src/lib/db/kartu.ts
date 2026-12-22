import "server-only";
import { cached, invalidate, tag } from "@/lib/db/cache";
import { db, withDb } from "@/lib/db/client";
import { normalizeSocial, SOCIAL_ORDER } from "@/lib/core/social";
import type { SocialLinks, SocialPlatform } from "@/lib/core/types";
import { kreatorContoh } from "@/lib/data/creators";
import { ambilKartu, GagalAmbil, simpanGambar } from "@/lib/kartu/ambil";
import type { AlasanGagal, KartuData } from "@/lib/kartu/types";
import { buangPelacak } from "@/lib/kartu/alamat";
import { signMedia } from "@/lib/media/sign";
import { putObject } from "@/lib/media/storage";

/**
 * Penyimpanan kartu tautan. Pembaca profil hanya membaca baris yang sudah
 * ada (cepat, tanpa menghubungi platform lain); mengambil data terjadi saat
 * kreator menempel tautan, atau lewat /api/v1/kartu/segar bila sudah tua.
 */

export type StatusKartu = "ok" | AlasanGagal;
export interface HasilKartu {
  platform: SocialPlatform;
  url: string;
  status: StatusKartu;
  kartu?: KartuData;
}

const SEGAR_HARI = 3;
export const urlKartu = (platform: SocialPlatform, raw: string) => {
  const url = normalizeSocial(platform, raw);
  return url ? buangPelacak(url) : null;
};
async function kunciKartu(platform: string, url: string) {
  const d = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${platform}|${url}`)));
  return Array.from(d.subarray(0, 16), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Kunci R2 → URL bertanda tangan (berlaku 1–2 jam, lihat media/sign.ts). */
async function tandaTangani(k: KartuData): Promise<KartuData> {
  const s = (x?: string) => (x?.startsWith("pub/kartu/") ? signMedia(x) : undefined);
  const [gambar, sampul, ...item] = await Promise.all([s(k.gambar), s(k.sampul), ...(k.item ?? []).map((i) => s(i.gambar))]);
  return { ...k, gambar, sampul, item: k.item?.map((x, i) => ({ ...x, gambar: item[i] })) };
}

const kartuMentah = cached(
  "kartu",
  (handle: string) =>
    withDb(async (sql) => {
      const u = (await sql.query(`select links from users where handle = $1`, [handle])) as { links: SocialLinks | null }[];
      const kunci = await kunciDari(u[0]?.links);
      if (!kunci.length) return [];
      return ((await sql.query(`select data from kartu_sosial where kunci = any($1) and status = 'ok' and data is not null`, [kunci.map((k) => k.kunci)])) as { data: KartuData }[]).map((r) => r.data);
    }, [] as KartuData[], { read: true }),
  { revalidate: 600, tags: (handle) => [tag.user(handle)] },
);

async function kunciDari(links: SocialLinks | null | undefined) {
  const out: { platform: SocialPlatform; url: string; kunci: string }[] = [];
  for (const p of SOCIAL_ORDER) {
    const url = links?.[p] ? urlKartu(p, links[p]) : null;
    if (url) out.push({ platform: p, url, kunci: await kunciKartu(p, url) });
  }
  return out;
}

export const kartuPublik = async (handle: string) => Promise.all((await kartuMentah(handle)).map(tandaTangani));

async function ambilDanSimpan(platform: SocialPlatform, url: string, kunci: string): Promise<{ status: StatusKartu; data?: KartuData }> {
  try {
    const data = await simpanGambar(await ambilKartu(platform, url), `pub/kartu/${kunci}`, putObject);
    return { status: "ok", data };
  } catch (e) {
    if (e instanceof GagalAmbil) return { status: e.alasan };
    console.error("[kartu]", platform, e instanceof Error ? e.message : e);
    return { status: "gagal" };
  }
}

/** Ambil satu kartu untuk pemilik (editor). Baris yang masih baru dipakai ulang. */
export async function mintaKartu(platform: SocialPlatform, url: string, live: boolean): Promise<HasilKartu> {
  const kunci = await kunciKartu(platform, url);
  if (!live) {
    const h = await ambilDanSimpan(platform, url, kunci);
    return { platform, url, status: h.status, kartu: h.data && (await tandaTangani(h.data)) };
  }
  const sql = db();
  const ada = (await sql.query(`select data, status from kartu_sosial where kunci = $1 and ((status = 'ok' and diambil > now() - interval '12 hours') or (status <> 'ok' and status <> 'menunggu' and dicoba > now() - interval '5 minutes'))`, [kunci])) as { data: KartuData | null; status: StatusKartu }[];
  if (ada[0]) return { platform, url, status: ada[0].status, kartu: ada[0].data ? await tandaTangani(ada[0].data) : undefined };
  const h = await ambilDanSimpan(platform, url, kunci);
  await simpanBaris(kunci, platform, url, h);
  return { platform, url, status: h.status, kartu: h.data && (await tandaTangani(h.data)) };
}

/** Gagal mengambil ulang tidak menghapus data lama: kartu lama lebih baik daripada kartu kosong. */
const simpanBaris = (kunci: string, platform: string, url: string, h: { status: StatusKartu; data?: KartuData }) =>
  db().query(
    `insert into kartu_sosial (kunci, platform, url, data, status, diambil, dicoba) values ($1, $2, $3, $4::jsonb, $5, case when $5 = 'ok' then now() end, now())
     on conflict (kunci) do update set data = coalesce(excluded.data, kartu_sosial.data),
       status = case when excluded.status <> 'ok' and kartu_sosial.data is not null then 'ok' else excluded.status end,
       diambil = coalesce(excluded.diambil, kartu_sosial.diambil), dicoba = now()`,
    [kunci, platform, url, h.data ? JSON.stringify(h.data) : null, h.status],
  );

/**
 * Segarkan SATU kartu tertua milik `handle` (dipicu pengunjung profil).
 * URL hanya diambil dari database, dan baris diklaim dulu lewat `dicoba`,
 * jadi seramai apa pun profilnya, tiap kartu diambil paling sering sekali
 * per hari dan tidak pernah dua kali bersamaan.
 */
export async function segarkanKartu(handle: string): Promise<{ hasil?: HasilKartu; sisa: number }> {
  const sql = db();
  const u = (await sql.query(`select links from users where handle = $1`, [handle])) as { links: SocialLinks | null }[];
  // Tautan kreator contoh menunjuk akun yang tidak dijamin ada: jangan diambil.
  const contoh = kreatorContoh(handle)?.links;
  const semua = (await kunciDari(u[0]?.links)).filter((k) => !contoh?.[k.platform] || urlKartu(k.platform, contoh[k.platform]!) !== k.url);
  if (!semua.length) return { sisa: 0 };
  const perlu = (await sql.query(
    `select x.kunci from unnest($1::text[]) with ordinality x(kunci, n) left join kartu_sosial k on k.kunci = x.kunci
     where k.kunci is null or (k.dicoba < now() - interval '1 day' and (k.status <> 'ok' or k.diambil < now() - make_interval(days => $2)))
     order by k.diambil nulls first, x.n`,
    [semua.map((k) => k.kunci), SEGAR_HARI],
  )) as { kunci: string }[];
  const k = semua.find((x) => x.kunci === perlu[0]?.kunci);
  if (!k) return { sisa: 0 };
  const klaim = (await sql.query(
    `insert into kartu_sosial (kunci, platform, url) values ($1, $2, $3)
     on conflict (kunci) do update set dicoba = now() where kartu_sosial.dicoba < now() - interval '1 day' returning 1 as ok`,
    [k.kunci, k.platform, k.url],
  )) as { ok: number }[];
  if (!klaim.length) return { sisa: perlu.length - 1 };
  const h = await ambilDanSimpan(k.platform, k.url, k.kunci);
  await simpanBaris(k.kunci, k.platform, k.url, h);
  if (h.data) invalidate([tag.user(handle)]);
  return { hasil: { platform: k.platform, url: k.url, status: h.status, kartu: h.data && (await tandaTangani(h.data)) }, sisa: perlu.length - 1 };
}
