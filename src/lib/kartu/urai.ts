import type { SocialPlatform } from "@/lib/core/types";
import { BATAS_ITEM, type ItemKartu, type KartuData } from "./types";

/**
 * Pengurai kartu: teks mentah (HTML, JSON, RSS) → KartuData. Murni, tanpa
 * jaringan, jadi bisa dites dengan potongan jawaban asli. Setiap pengurai
 * mengembalikan null bila datanya tidak ada; bentuk halaman pihak ketiga bisa
 * berubah kapan saja dan kartu cadangan harus tetap tampil.
 */

export type Kasar = Omit<KartuData, "platform" | "url" | "diambil">;

// ── teks & angka ─────────────────────────────────────────────────────

const ENTITAS: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", bull: "•", middot: "·", hellip: "…", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”" };
const kode = (n: number) => (n > 0 && n <= 0x10ffff && !(n >= 0xd800 && n <= 0xdfff) ? String.fromCodePoint(n) : "");

export const buka = (s: string) =>
  s.replace(/&(?:#x([0-9a-f]{1,6})|#(\d{1,7})|([a-z]+));/gi, (all, hex, dec, nama) => (hex ? kode(parseInt(hex, 16)) : dec ? kode(Number(dec)) : (ENTITAS[String(nama).toLowerCase()] ?? all)));

/** Teks aman untuk disimpan: tanpa tag, tanpa karakter kontrol, dipotong. */
export function bersih(s: unknown, max = 160): string | undefined {
  if (typeof s !== "string") return undefined;
  const t = buka(s.replace(/<[^>]+>/g, " ")).replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]/g, " ").replace(/\s+/g, " ").trim();
  if (!t) return undefined;
  const huruf = Array.from(t);
  return huruf.length > max ? `${huruf.slice(0, max - 1).join("").trimEnd()}…` : t;
}

/** 684120453 → "684,1 jt". Satuan Indonesia: rb, jt, M (miliar). */
export function ringkas(n: number): string {
  const f = (v: number, s: string) => `${(v >= 100 ? Math.round(v) : Math.round(v * 10) / 10).toString().replace(".", ",")} ${s}`;
  if (n >= 1e9) return f(n / 1e9, "M");
  if (n >= 1e6) return f(n / 1e6, "jt");
  if (n >= 1e3) return f(n / 1e3, "rb");
  return String(Math.round(n));
}

/** "2.2M", "8,688", "155.196.181", "37,9 jt", "725 ribu" → angka ringkas Indonesia. */
export function angkaDari(raw: string | undefined): string | undefined {
  const m = raw?.replace(/[\u00a0\u202f]/g, " ").trim().match(/^([\d.,]+)\s*(k|m|b|rb|ribu|jt|juta|miliar)?$/i);
  if (!m) return undefined;
  const kali = { k: 1e3, rb: 1e3, ribu: 1e3, m: 1e6, jt: 1e6, juta: 1e6, b: 1e9, miliar: 1e9 }[m[2]?.toLowerCase() ?? ""] ?? 1;
  // Dengan satuan, pemisah terakhir adalah desimal; tanpa satuan, semua pemisah adalah ribuan.
  const n = Number(kali === 1 ? m[1].replace(/[.,]/g, "") : m[1].replace(",", "."));
  return Number.isFinite(n) ? ringkas(n * kali) : undefined;
}

const susunAngka = (...pasangan: [string, string | undefined][]) => pasangan.flatMap(([label, nilai]) => (nilai ? [{ label, nilai }] : []));

const https = (u: unknown): string | undefined => {
  if (typeof u !== "string") return undefined;
  const s = buka(u).trim();
  return /^https:\/\/[^\s"'<>]+$/.test(s) ? s : /^\/\/[^\s"'<>]+$/.test(s) ? `https:${s}` : undefined;
};

export function meta(html: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [tag] of html.matchAll(/<meta\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    const nama = tag.match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i)?.[1]?.toLowerCase();
    const isi = tag.match(/\bcontent\s*=\s*(?:"([^"]*)"|'([^']*)')/i);
    if (nama && isi && !(nama in out)) out[nama] = buka(isi[1] ?? isi[2] ?? "");
  }
  return out;
}

function json(teks: string | undefined): Record<string, never> | null {
  if (!teks) return null;
  try {
    return JSON.parse(teks);
  } catch {
    return null;
  }
}
// Data asing tanpa tipe: dibaca lewat jalur opsional lalu disaring `bersih`/`https`/`Number`.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Asing = any;
const nextData = (html: string): Asing => json(html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)?.[1]);
const daftar = (v: unknown): Asing[] => (Array.isArray(v) ? v : []);
const bil = (v: unknown) => (typeof v === "number" && Number.isFinite(v) ? v : undefined);
const ringkasBil = (v: unknown) => (bil(v) === undefined ? undefined : ringkas(bil(v)!));

const segmen = (url: string) => new URL(url).pathname.split("/").filter(Boolean).map((s) => decodeURIComponent(s));

// ── musik ────────────────────────────────────────────────────────────

const SPOTIFY = ["artist", "album", "playlist", "track", "show", "episode"] as const;
export function spotifyDari(url: string): { tipe: (typeof SPOTIFY)[number]; id: string } | null {
  const s = segmen(url);
  const at = s.findIndex((x) => (SPOTIFY as readonly string[]).includes(x));
  return at >= 0 && /^[A-Za-z0-9]{10,40}$/.test(s[at + 1] ?? "") ? { tipe: s[at] as (typeof SPOTIFY)[number], id: s[at + 1] } : null;
}

const JENIS_SPOTIFY = { artist: "artis", album: "album", playlist: "playlist", track: "lagu", show: "acara", episode: "acara" } as const;

/** `embed` = halaman pemutar resmi (daftar lagu, warna); `halaman` = og: untuk pendengar bulanan. */
export function uraiSpotify(tipe: (typeof SPOTIFY)[number], embed: string, halaman = ""): Kasar | null {
  const e = nextData(embed)?.props?.pageProps?.state?.data?.entity as Asing;
  const m = meta(halaman);
  const nama = bersih(e?.name ?? e?.title ?? m["og:title"], 80);
  if (!nama) return null;
  const w = e?.visualIdentity?.backgroundBase;
  const rgb = [w?.red, w?.green, w?.blue].map(bil);
  const gambar = daftar(e?.visualIdentity?.image).sort((a, b) => (b?.maxWidth ?? 0) - (a?.maxWidth ?? 0)).find((g) => (g?.maxWidth ?? 0) <= 640);
  const item: ItemKartu[] = daftar(e?.trackList).slice(0, BATAS_ITEM).flatMap((t) => {
    const judul = bersih(t?.title, 80);
    const id = typeof t?.uri === "string" ? t.uri.split(":") : [];
    return judul ? [{ judul, sub: bersih(t.subtitle, 60), durasi: bil(t.duration) ? Math.round(t.duration / 1000) : undefined, url: /^[A-Za-z0-9]{10,40}$/.test(id[2] ?? "") ? `https://open.spotify.com/${id[1] === "episode" ? "episode" : "track"}/${id[2]}` : undefined }] : [];
  });
  const artis = daftar(e?.artists).map((a) => a?.name).filter(Boolean).join(", ");
  return {
    jenis: JENIS_SPOTIFY[tipe],
    nama,
    akun: tipe === "artist" ? undefined : bersih(artis || (e?.subtitle !== "Top tracks" ? e?.subtitle : undefined), 60),
    gambar: https(gambar?.url) ?? https(m["og:image"]),
    angka: susunAngka(["pendengar bulanan", angkaDari(m["og:description"]?.match(/([\d.,]+\s*[KMB]?)\s+monthly listeners/i)?.[1])]),
    item,
    warna: rgb.every((v) => v !== undefined) ? `#${rgb.map((v) => Math.min(255, Math.max(0, v!)).toString(16).padStart(2, "0")).join("")}` : undefined,
  };
}

const besarkanApple = (u: unknown) => (typeof u === "string" ? https(u.replace(/\/\d+x\d+bb\./, "/300x300bb.")) : undefined);
export function appleId(url: string): { id: string; negara: string; daftarPutar: boolean } {
  const s = segmen(url);
  const lagu = new URL(url).searchParams.get("i");
  const angka = [...s].reverse().find((x) => /^\d{5,14}$/.test(x)) ?? "";
  return { id: lagu && /^\d+$/.test(lagu) ? lagu : angka, negara: /^[a-z]{2}$/.test(s[0] ?? "") ? s[0] : "id", daftarPutar: s.includes("playlist") };
}
export function uraiApple(lookup: string, halaman = ""): Kasar | null {
  const hasil = daftar(json(lookup)?.results);
  const m = meta(halaman);
  const induk = hasil[0];
  const nama = bersih(induk?.wrapperType === "artist" ? induk.artistName : (induk?.wrapperType === "track" ? induk.trackName : induk?.collectionName) ?? m["og:title"]?.replace(/\s+(on|di) Apple Music$/i, ""), 80);
  if (!nama) return null;
  const lagu = hasil.filter((r) => r?.wrapperType === "track");
  return {
    jenis: induk?.wrapperType === "artist" ? "artis" : induk?.wrapperType === "track" ? "lagu" : induk ? "album" : "playlist",
    nama,
    akun: induk?.wrapperType === "artist" ? undefined : bersih(induk?.artistName, 60),
    bio: bersih(induk?.primaryGenreName, 40),
    gambar: induk?.wrapperType === "artist" || !induk ? https(m["og:image"]) ?? besarkanApple(lagu[0]?.artworkUrl100) : besarkanApple(induk.artworkUrl100),
    item: (induk?.wrapperType === "track" ? [] : lagu).slice(0, BATAS_ITEM).flatMap((t) => {
      const judul = bersih(t.trackName, 80);
      return judul ? [{ judul, sub: bersih(t.collectionName, 60), gambar: besarkanApple(t.artworkUrl100), url: https(t.trackViewUrl), durasi: bil(t.trackTimeMillis) ? Math.round(t.trackTimeMillis / 1000) : undefined }] : [];
    }),
  };
}

export function uraiSoundcloud(html: string): Kasar | null {
  const data = daftar(json(html.match(/window\.__sc_hydration\s*=\s*(\[[\s\S]*?\]);<\/script>/)?.[1]));
  const cari = (h: string) => data.find((d) => d?.hydratable === h)?.data;
  const lagu = cari("sound") ?? cari("playlist");
  const u = cari("user") ?? lagu?.user;
  const m = meta(html);
  const nama = bersih(lagu?.title ?? u?.username ?? m["og:title"], 80);
  if (!nama) return null;
  const besar = (x: unknown) => (typeof x === "string" ? https(x.replace("-large.", "-t500x500.")) : undefined);
  return {
    jenis: lagu ? (cari("sound") ? "lagu" : "playlist") : "artis",
    nama,
    akun: bersih(lagu ? u?.username : u?.permalink ? `@${u.permalink}` : undefined, 60),
    bio: bersih(lagu ? undefined : (u?.description ?? m["og:description"])),
    gambar: besar(lagu?.artwork_url) ?? besar(u?.avatar_url) ?? https(m["og:image"]),
    sampul: https(u?.visuals?.visuals?.[0]?.visual_url),
    angka: susunAngka(["pengikut", ringkasBil(u?.followers_count)], ["lagu", ringkasBil(u?.track_count)]),
    terverifikasi: !!u?.verified || undefined,
    item: daftar(lagu?.tracks).slice(0, BATAS_ITEM).flatMap((t) => (bersih(t?.title, 80) ? [{ judul: bersih(t.title, 80)!, durasi: bil(t.duration) ? Math.round(t.duration / 1000) : undefined, url: https(t.permalink_url) }] : [])),
  };
}

export function uraiBandcamp(html: string, asal: string): Kasar | null {
  const m = meta(html);
  const nama = bersih(m["og:title"] ?? html.match(/<title>([^<]*)/i)?.[1]?.replace(/^Music \| /i, ""), 80);
  if (!nama) return null;
  const item: ItemKartu[] = [];
  for (const [, isi] of html.matchAll(/<li[^>]*class="[^"]*music-grid-item[^"]*"[^>]*>([\s\S]*?)<\/li>/gi)) {
    if (item.length >= BATAS_ITEM) break;
    const judul = bersih(isi.match(/<p class="title">([\s\S]*?)(?:<br|<\/p>)/i)?.[1], 80);
    const href = isi.match(/href="([^"]+)"/i)?.[1];
    const img = isi.match(/data-original="([^"]+)"/i)?.[1] ?? isi.match(/<img[^>]*src="([^"]+)"/i)?.[1];
    if (judul && href) item.push({ judul, gambar: https(img?.includes("blank.gif") ? undefined : img), url: https(new URL(buka(href), asal).toString()) });
  }
  const gambar = https(m["og:image"]);
  return { jenis: item.length ? "artis" : m["og:type"] === "album" ? "album" : m["og:type"] === "song" ? "lagu" : "artis", nama, bio: bersih(m["og:description"] ?? m.description), gambar: gambar?.includes("blank.gif") ? undefined : gambar, item };
}

// ── video ────────────────────────────────────────────────────────────

/** Halaman kanal: identitas; feed RSS resmi: video terbaru. */
export function uraiYoutube(html: string, rss = ""): Kasar | null {
  const m = meta(html);
  const nama = bersih(m["og:title"] ?? rss.match(/<title>([^<]*)/)?.[1], 80);
  if (!nama) return null;
  const label = html.match(/"([\d.,]+[\s\u00a0]*(?:K|M|B|rb|ribu|jt|juta)?)[\s\u00a0](?:subscribers?|pelanggan|disubscribe)[^"]*"/i)?.[1];
  const video = html.match(/subscribers?, ([\d.,]+[\s\u00a0]*(?:K|M|rb|ribu|jt)?)[\s\u00a0]videos?"/i)?.[1];
  const item: ItemKartu[] = [...rss.matchAll(/<entry>([\s\S]*?)<\/entry>/g)].slice(0, 4).flatMap(([, e]) => {
    const id = e.match(/<yt:videoId>([\w-]{11})</)?.[1];
    const judul = bersih(e.match(/<title>([^<]*)/)?.[1], 90);
    const views = Number(e.match(/<media:statistics views="(\d+)"/)?.[1]);
    return id && judul ? [{ judul, url: `https://www.youtube.com/watch?v=${id}`, gambar: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`, angka: views ? ringkas(views) : undefined }] : [];
  });
  // Feed RSS kadang menjawab 503; halaman kanal memuat video yang sama.
  if (!item.length)
    for (const blok of html.split('"lockupViewModel":{').slice(1)) {
      const id = blok.match(/i\.ytimg\.com\/vi\/([\w-]{11})\//)?.[1];
      const lit = blok.match(/"lockupMetadataViewModel":\{"title":\{"content":("(?:[^"\\]|\\.)*")/)?.[1];
      const judul = lit ? bersih(json(lit) as unknown, 90) : undefined;
      if (id && judul && item.length < 4) item.push({ judul, url: `https://www.youtube.com/watch?v=${id}`, gambar: `https://i.ytimg.com/vi/${id}/mqdefault.jpg` });
    }
  return {
    jenis: "profil",
    nama,
    akun: bersih(html.match(/"canonicalBaseUrl":"\/(@[^"\\]{2,60})"/)?.[1] ?? html.match(/"vanityChannelUrl":"[^"]*\/(@[^"\\]{2,60})"/)?.[1], 60),
    bio: bersih(m["og:description"] ?? m.description),
    gambar: https(m["og:image"]?.replace(/=s\d+-/, "=s240-")),
    angka: susunAngka(["subscriber", angkaDari(label)], ["video", angkaDari(video)]),
    item,
  };
}
export const kanalYoutube = (html: string) => html.match(/<link rel="canonical" href="https:\/\/www\.youtube\.com\/channel\/(UC[\w-]{22})"/)?.[1] ?? html.match(/"externalId":"(UC[\w-]{22})"/)?.[1] ?? null;

export function uraiOembedVideo(teks: string): Kasar | null {
  const d = json(teks) as Asing;
  const nama = bersih(d?.title, 90);
  return nama ? { jenis: "video", nama, akun: bersih(d.author_name, 60), gambar: https(d.thumbnail_url) } : null;
}

export function uraiTiktok(html: string): Kasar | null {
  const teks = html.match(/<script id="__FRONTITY_CONNECT_STATE__"[^>]*>([\s\S]*?)<\/script>/)?.[1];
  const d = Object.values((json(teks) as Asing)?.source?.data ?? {}).find((x) => (x as Asing)?.userInfo) as Asing;
  const u = d?.userInfo;
  const nama = bersih(u?.nickname ?? u?.uniqueId, 60);
  if (!nama) return null;
  return {
    jenis: "profil",
    nama,
    akun: bersih(u.uniqueId && `@${u.uniqueId}`, 60),
    bio: bersih(u.signature),
    gambar: https(u.avatarThumbUrl),
    terverifikasi: !!u.verified || undefined,
    angka: susunAngka(["pengikut", ringkasBil(u.followerCount)], ["suka", ringkasBil(u.heartCount)]),
    item: (u.privateAccount ? [] : daftar(d.videoList)).slice(0, BATAS_ITEM).flatMap((v) => (/^\d+$/.test(v?.id) ? [{ judul: bersih(v.desc, 90) ?? "Video TikTok", gambar: https(v.coverUrl), url: `https://www.tiktok.com/@${encodeURIComponent(u.uniqueId)}/video/${v.id}`, angka: ringkasBil(v.playCount) }] : [])),
  };
}

// ── sosial ───────────────────────────────────────────────────────────

/** Baca satu literal string JSON mulai dari tanda kutip pembukanya. */
function literal(s: string, mulai: number): string | null {
  for (let i = mulai + 1; i < s.length; i++) {
    if (s[i] === "\\") i++;
    else if (s[i] === '"') return s.slice(mulai, i + 1);
  }
  return null;
}

/** Embed profil resmi Instagram (/<nama>/embed/): pengikut, jumlah post, dan post terbaru. */
export function uraiInstagramEmbed(html: string): Kasar | null {
  const at = html.indexOf('"contextJSON":"');
  if (at < 0) return null;
  const lit = literal(html, at + '"contextJSON":'.length);
  const c = (json((lit ? (json(lit) as unknown) : undefined) as string | undefined) as Asing)?.context;
  const nama = bersih(c?.full_name || c?.username, 60);
  if (!nama) return null;
  return {
    jenis: "profil",
    nama,
    akun: bersih(c.username && `@${c.username}`, 60),
    gambar: https(c.profile_pic_url),
    terverifikasi: !!(c.is_verified ?? c.verified) || undefined,
    angka: susunAngka(["pengikut", ringkasBil(c.followers_count)], ["post", ringkasBil(c.posts_count)]),
    item: daftar(c.graphql_media).slice(0, BATAS_ITEM).flatMap((g) => {
      const x = g?.shortcode_media;
      if (!/^[\w-]{5,30}$/.test(x?.shortcode ?? "")) return [];
      return [{ judul: bersih(x.edge_media_to_caption?.edges?.[0]?.node?.text, 90) ?? "Post Instagram", gambar: https(x.display_resources?.[0]?.src) ?? https(x.display_url), url: `https://www.instagram.com/p/${x.shortcode}/` }];
    }),
  };
}

const POLA_PENGIKUT = /([\d.,]+[\s\u00a0]*(?:K|M|B|rb|ribu|jt|juta|miliar)?)[\s\u00a0]*(?:Followers|Pengikut)/i;

/** og: halaman profil Instagram, Threads, Facebook, LinkedIn, Twitch, Trakteer, dan situs biasa. */
export function uraiOg(platform: SocialPlatform, html: string): Kasar | null {
  const m = meta(html);
  const judul = m["og:title"] ?? m["twitter:title"] ?? (platform === "website" ? html.match(/<title[^>]*>([^<]*)/i)?.[1] : undefined);
  const teks = m["og:description"] ?? m["twitter:description"] ?? m.description ?? "";
  const gambar = https(m["og:image"] ?? m["og:image:url"] ?? m["twitter:image"]);
  const tanda = judul?.match(/^(.*?)\s*\(?@([\w.]{1,40})\)?/);
  const pengikut = angkaDari(teks.match(POLA_PENGIKUT)?.[1]);
  let nama: string | undefined = judul;
  let akun: string | undefined;
  let bio: string | undefined = teks;
  switch (platform) {
    case "instagram":
      nama = tanda?.[1] || tanda?.[2];
      akun = tanda?.[2] && `@${tanda[2]}`;
      bio = m.description?.match(/:\s*["“]([\s\S]*)["”]\s*$/)?.[1];
      break;
    case "threads":
      nama = tanda?.[1] || tanda?.[2];
      akun = tanda?.[2] && `@${tanda[2]}`;
      bio = teks.split("•").slice(2).join("•").replace(/\.?\s*(See the latest|Lihat (?:diskusi|percakapan))[\s\S]*$/i, "");
      break;
    case "facebook":
      bio = teks.replace(/^[\s\S]*?(?:membicarakan ini|talking about this|berada di sini|were here)\.\s*/i, "");
      break;
    case "linkedin":
      nama = judul?.replace(/\s*\|\s*LinkedIn\s*$/i, "").split(" - ")[0];
      bio = teks.split(/\s·\s(?:Experience|Pengalaman|Education|Pendidikan|Location|Lokasi)/)[0];
      break;
    case "twitch":
      nama = judul?.replace(/\s*-\s*Twitch\s*$/i, "");
      bio = teks.split(/\s+—\s+/)[0];
      break;
    case "trakteer":
      nama = tanda?.[1]?.replace(/^Dukungan untuk\s+/i, "") ?? undefined;
      akun = tanda?.[2] && `@${tanda[2]}`;
      bio = undefined;
      break;
    case "github":
      nama = judul?.replace(/\s*-\s*Overview$/i, "");
      break;
    case "spotify":
      bio = undefined;
      break;
    default:
  }
  const bersihNama = bersih(nama, 80);
  if (!bersihNama || /^(log ?in|masuk|facebook|instagram|threads|linkedin|just a moment\.*|attention required!?.*|access denied|error|404.*|page not found.*)$/i.test(bersihNama) && platform !== "website" && !pengikut) return null;
  if (platform === "website" && /^(just a moment\.*|attention required!?.*|access denied|40[34].*)$/i.test(bersihNama)) return null;
  return {
    jenis: platform === "website" ? "situs" : "profil",
    nama: bersihNama,
    akun: bersih(akun, 60),
    bio: bersih(bio),
    ...(platform === "website" ? { sampul: gambar } : { gambar: platform === "saweria" || gambar?.includes("default_open_graph") ? undefined : gambar }),
    angka: susunAngka(["pengikut", pengikut], ["post", platform === "instagram" ? angkaDari(teks.match(/([\d.,]+\s*[KMB]?)\s*(?:Posts|Postingan)/i)?.[1]) : undefined], ["utas", platform === "threads" ? angkaDari(teks.match(/([\d.,]+[\s\u00a0]*(?:K|M|rb|jt)?)[\s\u00a0]*(?:Threads|Utas)/i)?.[1]) : undefined]),
    warna: platform === "website" && /^#[0-9a-f]{6}$/i.test(m["theme-color"] ?? "") ? m["theme-color"] : undefined,
  };
}

// ── portofolio & dukungan ────────────────────────────────────────────

const BAHASA: Record<string, string> = { TypeScript: "#3178c6", JavaScript: "#f1e05a", Python: "#3572A5", Go: "#00ADD8", Rust: "#dea584", C: "#8a8a8a", "C++": "#f34b7d", "C#": "#178600", Java: "#b07219", Kotlin: "#A97BFF", Swift: "#F05138", PHP: "#7b85c9", Ruby: "#cc342d", Dart: "#00B4AB", HTML: "#e34c26", CSS: "#a371f7", Shell: "#89e051", GDScript: "#478cbf", Vue: "#41b883", Svelte: "#ff3e00", Lua: "#5b5bd6" };
export function uraiGithub(user: string, repos: string): Kasar | null {
  const u = json(user) as Asing;
  const nama = bersih(u?.name || u?.login, 60);
  if (!u?.login || !nama) return null;
  return {
    jenis: "profil",
    nama,
    akun: `@${bersih(u.login, 40)}`,
    bio: bersih(u.bio),
    gambar: https(u.avatar_url && `${u.avatar_url}&s=240`),
    angka: susunAngka(["pengikut", ringkasBil(u.followers)], ["repo", ringkasBil(u.public_repos)]),
    item: daftar(json(repos)).filter((r) => r && !r.fork).sort((a, b) => (b.stargazers_count ?? 0) - (a.stargazers_count ?? 0)).slice(0, 4).flatMap((r) => (bersih(r.name, 60) ? [{ judul: bersih(r.name, 60)!, sub: bersih(r.description, 90), url: https(r.html_url), angka: r.stargazers_count ? ringkas(r.stargazers_count) : undefined, warna: BAHASA[r.language] }] : [])),
  };
}

export function uraiDribbble(html: string): Kasar | null {
  const m = meta(html);
  const nama = bersih(m["og:title"], 60);
  if (!nama) return null;
  const item: ItemKartu[] = [];
  for (const [, id, isi] of html.matchAll(/<li\s+id="screenshot-(\d+)"([\s\S]*?)<\/figure>/g)) {
    if (item.length >= BATAS_ITEM) break;
    const src = https(isi.match(/<noscript>\s*<img\s+src="([^"]+)"/)?.[1]);
    if (src) item.push({ judul: bersih(isi.match(/alt="([^"]*)"/)?.[1], 80) ?? "Shot", gambar: src, url: `https://dribbble.com/shots/${id}` });
  }
  return { jenis: "profil", nama, bio: bersih(m.description?.split(" | ")[1]), gambar: https(html.match(/<img[^>]+class="[^"]*(?:profile-avatar|masthead-avatar)[^"]*"[^>]+src="([^"]+)"/)?.[1]), item };
}

export function uraiPinterest(rss: string): Kasar | null {
  const kepala = rss.split("<item>")[0];
  const nama = bersih(kepala.match(/<title>([\s\S]*?)<\/title>/)?.[1], 60);
  if (!nama) return null;
  const item = [...rss.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, BATAS_ITEM).flatMap(([, x]) => {
    const gambar = https(buka(x).match(/<img src="([^"]+)"/)?.[1]);
    return gambar ? [{ judul: bersih(x.match(/<title>([\s\S]*?)<\/title>/)?.[1], 80) ?? "Pin", gambar, url: https(x.match(/<link>([^<]+)<\/link>/)?.[1]) }] : [];
  });
  return { jenis: "profil", nama, bio: bersih(kepala.match(/<description>([\s\S]*?)<\/description>/)?.[1]), item };
}

export function uraiSaweria(html: string): Kasar | null {
  const d = nextData(html)?.props?.pageProps?.data as Asing;
  const nama = bersih(d?.username, 60);
  return nama ? { jenis: "profil", nama, akun: `@${nama.toLowerCase()}`, bio: bersih(d.description), gambar: https(d.profile_picture), terverifikasi: !!d.verified || undefined } : null;
}
