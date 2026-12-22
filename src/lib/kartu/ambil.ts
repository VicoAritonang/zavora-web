import { embedOf, SOCIAL } from "@/lib/core/social";
import type { SocialPlatform } from "@/lib/core/types";
import type { AlasanGagal, KartuData } from "./types";
import { appleId, kanalYoutube, spotifyDari, uraiApple, uraiBandcamp, uraiDribbble, uraiGithub, uraiInstagramEmbed, uraiOembedVideo, uraiOg, uraiPinterest, uraiSaweria, uraiSoundcloud, uraiSpotify, uraiTiktok, uraiYoutube, type Kasar } from "./urai";

/**
 * Ambil data publik satu tautan. Aturannya:
 *
 *  - hanya jalur yang memang dibuka untuk tautan: tag og:, halaman embed
 *    resmi, oEmbed, RSS, dan API publik. Situs yang menolak bot (X, Behance,
 *    KaryaKarsa) tidak dicoba; kartunya memakai desain tanpa data;
 *  - User-Agent jujur (bukan menyamar jadi crawler lain);
 *  - alamat tujuan diperiksa di setiap pengalihan, bacaan dibatasi ukuran dan
 *    waktu, karena URL-nya ditulis pengguna (SSRF) dan CPU Worker sempit.
 */

const UA = "Mozilla/5.0 (compatible; LinkPreviewBot/1.0)";
const KB = 1024;
const TIDAK_DICOBA: SocialPlatform[] = ["x", "behance", "karyakarsa"];

type Fetch = (url: string, init: RequestInit) => Promise<Response>;

export class GagalAmbil extends Error {
  constructor(public alasan: AlasanGagal) {
    super(alasan);
  }
}

/** Host publik biasa: tanpa IP, tanpa nama jaringan dalam, tanpa port khusus. */
export function hostPublik(url: URL): boolean {
  const h = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || url.port || url.username || url.password) return false;
  if (!/^[a-z0-9.-]+\.[a-z][a-z0-9-]*[a-z0-9]$/.test(h)) return false; // juga menolak IPv4/IPv6
  return !/(^|\.)(localhost|local|internal|intranet|lan|home|corp|test|example|invalid|onion|arpa)$/.test(h);
}

const HOST_DATA = ["itunes.apple.com", "api.github.com", "www.youtube.com", "consent.youtube.com", "open.spotify.com"];

function bolehDituju(platform: SocialPlatform, url: URL): boolean {
  if (!hostPublik(url)) return false;
  if (platform === "website") return true;
  const h = url.hostname.toLowerCase();
  if (platform === "bandcamp") return h.endsWith(".bandcamp.com");
  // subdomain negara: id.linkedin.com, id-id.facebook.com, ar.pinterest.com
  return HOST_DATA.includes(h) || SOCIAL[platform].hosts.some((x) => h === x || h.endsWith(`.${x.replace(/^www\./, "")}`));
}

export async function ikuti(ambil: Fetch, mulai: string, boleh: (u: URL) => boolean, headers: Record<string, string>, ms: number): Promise<Response> {
  let url = new URL(mulai);
  for (let i = 0; i < 4; i++) {
    if (!boleh(url)) throw new GagalAmbil("ditolak");
    let res: Response;
    try {
      res = await ambil(url.toString(), { headers: { "user-agent": UA, "accept-language": "id,en;q=0.8", ...headers }, redirect: "manual", signal: AbortSignal.timeout(ms) });
    } catch {
      throw new GagalAmbil("gagal");
    }
    if (res.status < 300 || res.status > 399) return res;
    const ke = res.headers.get("location");
    await res.body?.cancel().catch(() => {});
    if (!ke) throw new GagalAmbil("gagal");
    url = new URL(ke, url);
    if (url.protocol === "http:") url.protocol = "https:";
  }
  throw new GagalAmbil("gagal");
}

/** Baca badan sampai `maks` byte lalu putuskan sambungan. */
export async function baca(res: Response, maks: number): Promise<Uint8Array> {
  const reader = res.body?.getReader();
  if (!reader) return new Uint8Array();
  const bagian: Uint8Array[] = [];
  let n = 0;
  try {
    while (n < maks) {
      const { done, value } = await reader.read();
      if (done) break;
      bagian.push(value);
      n += value.byteLength;
    }
  } catch {
    throw new GagalAmbil("gagal");
  } finally {
    reader.cancel().catch(() => {});
  }
  const out = new Uint8Array(n);
  let at = 0;
  for (const b of bagian) {
    out.set(b, at);
    at += b.byteLength;
  }
  return out;
}

const teksDari = (b: Uint8Array) => new TextDecoder().decode(b);

/**
 * Halaman kanal YouTube ±2,5 MB. Mendekode dan me-regex semuanya memakan
 * jatah CPU, jadi yang didekode hanya jendela kecil di sekitar penandanya.
 */
export function jendelaYoutube(b: Uint8Array): string {
  const buf = Buffer.from(b.buffer, b.byteOffset, b.byteLength);
  const potong = (penanda: string, sebelum: number, sesudah: number) => {
    const at = buf.indexOf(penanda);
    return at < 0 ? "" : buf.toString("utf8", Math.max(0, at - sebelum), at + sesudah);
  };
  return [potong('<link rel="canonical"', 0, 3000), potong('"canonicalBaseUrl":"/@', 0, 120), potong('"externalId":"UC', 0, 60), potong('"lockupViewModel":{', 0, 160 * KB), potong(" subscriber, ", 40, 60) || potong(" subscribers, ", 40, 60) || potong(' subscribers"', 40, 20) || potong(' subscriber"', 40, 20)].join("\n");
}

export async function ambilKartu(platform: SocialPlatform, url: string, ambil: Fetch = (u, i) => fetch(u, i)): Promise<KartuData> {
  if (TIDAK_DICOBA.includes(platform)) throw new GagalAmbil("ditolak");
  const boleh = (u: URL) => bolehDituju(platform, u);
  const bytes = async (u: string, maks: number, headers: Record<string, string> = {}) => {
    const res = await ikuti(ambil, u, boleh, headers, 9000);
    if (!res.ok) {
      await res.body?.cancel().catch(() => {});
      throw new GagalAmbil(res.status === 404 || res.status === 410 ? "tidak-ada" : [401, 403, 429, 451, 999].includes(res.status) ? "ditolak" : "gagal");
    }
    return baca(res, maks);
  };
  const teks = async (u: string, maks: number, headers?: Record<string, string>) => teksDari(await bytes(u, maks, headers));
  /** Sumber tambahan: bila gagal, kartu tetap jadi tanpa bagian itu. */
  const opsional = (u: string, maks: number, headers?: Record<string, string>) => teks(u, maks, headers).catch(() => "");
  const jelajah = { accept: "text/html,application/xhtml+xml" };
  const og = async (kb = 96) => uraiOg(platform, await teks(url, kb * KB, jelajah));
  const seg = new URL(url).pathname.split("/").filter(Boolean);

  const kasar = await (async (): Promise<Kasar | null> => {
    switch (platform) {
      case "spotify": {
        const s = spotifyDari(url);
        if (!s) return og();
        const [embed, halaman] = await Promise.all([teks(`https://open.spotify.com/embed/${s.tipe}/${s.id}`, 400 * KB), opsional(`https://open.spotify.com/${s.tipe}/${s.id}`, 32 * KB, { "accept-language": "en" })]);
        return uraiSpotify(s.tipe, embed, halaman);
      }
      case "applemusic": {
        const a = appleId(url);
        const [cari, halaman] = await Promise.all([a.daftarPutar || !a.id ? "" : opsional(`https://itunes.apple.com/lookup?id=${a.id}&entity=song&limit=6&country=${a.negara}`, 200 * KB), opsional(url, 64 * KB, jelajah)]);
        return uraiApple(cari, halaman);
      }
      case "soundcloud":
        return uraiSoundcloud(await teks(url, 500 * KB, jelajah));
      case "bandcamp":
        return uraiBandcamp(await teks(url, 700 * KB, jelajah), url);
      case "youtube": {
        if (embedOf("youtube", url)) return uraiOembedVideo(await teks(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`, 32 * KB));
        const html = jendelaYoutube(await bytes(url.replace("//music.youtube.com", "//www.youtube.com").replace("//m.youtube.com", "//www.youtube.com"), 4096 * KB, jelajah));
        const id = kanalYoutube(html);
        return uraiYoutube(html, id ? await opsional(`https://www.youtube.com/feeds/videos.xml?channel_id=${id}`, 100 * KB) : "");
      }
      case "tiktok": {
        const nama = seg[0]?.match(/^@[\w.]{2,40}$/)?.[0];
        if (!nama || seg[1]) return uraiOembedVideo(await teks(`https://www.tiktok.com/oembed?url=${encodeURIComponent(url)}`, 32 * KB));
        return uraiTiktok(await teks(`https://www.tiktok.com/embed/${nama}`, 700 * KB, jelajah));
      }
      case "instagram": {
        const nama = seg.length === 1 && /^[\w.]{1,40}$/.test(seg[0]) ? seg[0] : null;
        const embed = nama ? uraiInstagramEmbed(await opsional(`https://www.instagram.com/${nama}/embed/`, 400 * KB, jelajah)) : null;
        return embed ?? og();
      }
      case "github": {
        if (seg.length !== 1 || !/^[\w-]{1,40}$/.test(seg[0])) return og();
        const api = { accept: "application/vnd.github+json" };
        const [u, r] = await Promise.all([opsional(`https://api.github.com/users/${seg[0]}`, 64 * KB, api), opsional(`https://api.github.com/users/${seg[0]}/repos?sort=pushed&per_page=30`, 400 * KB, api)]);
        return uraiGithub(u, r) ?? og(200);
      }
      case "dribbble":
        return uraiDribbble(await teks(url, 260 * KB, jelajah));
      case "pinterest": {
        const nama = seg.length === 1 && /^[\w-]{2,40}$/.test(seg[0]) ? seg[0] : null;
        return (nama ? uraiPinterest(await opsional(`https://www.pinterest.com/${nama}/feed.rss`, 200 * KB)) : null) ?? og(200);
      }
      case "saweria": {
        const html = await teks(url, 300 * KB, jelajah);
        return uraiSaweria(html) ?? uraiOg(platform, html);
      }
      default:
        return og();
    }
  })();
  if (!kasar) throw new GagalAmbil("gagal");
  return { ...kasar, platform, url, diambil: new Date().toISOString() };
}

const TIPE_GAMBAR: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/gif": "gif", "image/avif": "avif" };

/**
 * Salin gambar kartu ke penyimpanan sendiri. URL CDN Instagram, Facebook, dan
 * TikTok kedaluwarsa dalam hitungan hari dan menolak ditampilkan dari situs
 * lain; pengunjung juga tidak perlu menghubungi server platform itu.
 * Gambar yang gagal dibuang, kartunya tetap jadi.
 */
export async function simpanGambar(k: KartuData, awalan: string, simpan: (kunci: string, data: ArrayBuffer, tipe: string) => Promise<void>, ambil: Fetch = (u, i) => fetch(u, i)): Promise<KartuData> {
  const salin = async (u: string | undefined, nama: string): Promise<string | undefined> => {
    if (!u) return undefined;
    try {
      const res = await ikuti(ambil, u, hostPublik, { accept: "image/avif,image/webp,image/*" }, 7000);
      const tipe = res.headers.get("content-type")?.split(";")[0].trim().toLowerCase() ?? "";
      const maks = 1536 * KB;
      if (!res.ok || !TIPE_GAMBAR[tipe] || Number(res.headers.get("content-length") ?? 0) > maks) {
        await res.body?.cancel().catch(() => {});
        return undefined;
      }
      const data = await baca(res, maks + 1);
      if (!data.byteLength || data.byteLength > maks) return undefined;
      const kunci = `${awalan}/${nama}.${TIPE_GAMBAR[tipe]}`;
      await simpan(kunci, data.buffer as ArrayBuffer, tipe);
      return kunci;
    } catch {
      return undefined;
    }
  };
  const [gambar, sampul, ...item] = await Promise.all([salin(k.gambar, "profil"), salin(k.sampul, "sampul"), ...(k.item ?? []).map((x, i) => salin(x.gambar, `item-${i}`))]);
  return { ...k, gambar, sampul, item: k.item?.map((x, i) => ({ ...x, gambar: item[i] })) };
}
