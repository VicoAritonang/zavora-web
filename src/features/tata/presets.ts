import type { Creator, Karya } from "@/lib/core/types";
import { hashString } from "@/lib/utils";
import { normalize } from "./grid";
import { JENIS, type Blok, type GayaBlok, type IsiMap, type Jenis, type ProfilDoc, type Tema } from "./types";

/**
 * Gaya siap pakai, isi bawaan tiap blok, dokumen bawaan untuk akun baru,
 * dan profil contoh yang sengaja berbeda-beda (mode showcase).
 */

type Preset = Omit<Tema, "preset" | "bingkai" | "efekNama" | "lebar"> & { label: string };

export const PRESETS: Record<string, Preset> = {
  kertas: {
    label: "Kertas",
    warna: { bg: "#fbfaf7", surface: "#ffffff", ink: "#12131a", muted: "#71737d", accent: "#6b35ff", line: "#e8e5df" },
    huruf: { judul: "fraunces", isi: "manrope" },
    radius: 20,
    kartu: "garis",
    latar: { pola: "titik", warna: "#d9d5cc", kuat: 0.5 },
    animasi: "naik",
    ambien: "tanpa",
  },
  malam: {
    label: "Galeri Malam",
    warna: { bg: "#08060f", surface: "#120d24", ink: "#f3efff", muted: "#a9a6b8", accent: "#c9b8ff", line: "#2a2245" },
    huruf: { judul: "fraunces", isi: "manrope" },
    radius: 22,
    kartu: "kaca",
    latar: { pola: "faset", warna: "#6b35ff", kuat: 0.55 },
    animasi: "bertahap",
    ambien: "poligon",
  },
  brutal: {
    label: "Brutal",
    warna: { bg: "#f2ede3", surface: "#ffffff", ink: "#111111", muted: "#4a4a4a", accent: "#ff4d00", line: "#111111" },
    huruf: { judul: "unbounded", isi: "grotesk" },
    radius: 0,
    kartu: "brutal",
    latar: { pola: "kisi", warna: "#111111", kuat: 0.18 },
    animasi: "skala",
    ambien: "tanpa",
  },
  y2k: {
    label: "Kilau Y2K",
    warna: { bg: "#0c0a2a", surface: "#17134a", ink: "#f6f0ff", muted: "#b6a8e8", accent: "#ff5bd8", line: "#3b2f8f" },
    huruf: { judul: "piksel", isi: "grotesk" },
    radius: 14,
    kartu: "kaca",
    latar: { pola: "gradasi", warna: "#3a1d8f", kuat: 0.8 },
    animasi: "skala",
    ambien: "kunang",
  },
  batik: {
    label: "Batik Pagi",
    warna: { bg: "#f4ead8", surface: "#fffaf0", ink: "#3a2414", muted: "#7c5e44", accent: "#9b4a1b", line: "#d9c29f" },
    huruf: { judul: "dmserif", isi: "manrope" },
    radius: 10,
    kartu: "garis",
    latar: { pola: "kawung", warna: "#c9a77c", kuat: 0.55 },
    animasi: "pudar",
    ambien: "tanpa",
  },
  senja: {
    label: "Senja",
    warna: { bg: "#2a1240", surface: "#3a1a4f", ink: "#fff4e8", muted: "#f6cfb4", accent: "#ff9466", line: "#5c2c62" },
    huruf: { judul: "instrument", isi: "manrope" },
    radius: 26,
    kartu: "kaca",
    latar: { pola: "gradasi", warna: "#e58a4e", kuat: 0.65 },
    animasi: "naik",
    ambien: "kunang",
  },
  lumut: {
    label: "Lumut",
    warna: { bg: "#e9f3e4", surface: "#f7fbf4", ink: "#14321f", muted: "#4d6b55", accent: "#2f7d4f", line: "#bcd8c1" },
    huruf: { judul: "bricolage", isi: "bricolage" },
    radius: 28,
    kartu: "datar",
    latar: { pola: "gelombang", warna: "#a9cdb0", kuat: 0.5 },
    animasi: "naik",
    ambien: "tanpa",
  },
  majalah: {
    label: "Majalah",
    warna: { bg: "#ffffff", surface: "#ffffff", ink: "#111111", muted: "#6b6b6b", accent: "#d6455d", line: "#111111" },
    huruf: { judul: "instrument", isi: "grotesk" },
    radius: 0,
    kartu: "tanpa",
    latar: { pola: "polos", warna: "#ffffff", kuat: 0 },
    animasi: "pudar",
    ambien: "tanpa",
  },
  terminal: {
    label: "Terminal",
    warna: { bg: "#0d0f0d", surface: "#141814", ink: "#d8ffd0", muted: "#7fa67a", accent: "#c9ff3d", line: "#2b3a2a" },
    huruf: { judul: "mono", isi: "mono" },
    radius: 4,
    kartu: "garis",
    latar: { pola: "kisi", warna: "#2b3a2a", kuat: 0.6 },
    animasi: "bertahap",
    ambien: "salju",
  },
  harian: {
    label: "Buku Harian",
    warna: { bg: "#fff8ec", surface: "#fffdf7", ink: "#3b2f2f", muted: "#86716a", accent: "#e86a5b", line: "#ead9c4" },
    huruf: { judul: "caveat", isi: "manrope" },
    radius: 16,
    kartu: "bayang",
    latar: { pola: "garis", warna: "#ead9c4", kuat: 0.6 },
    animasi: "naik",
    ambien: "tanpa",
  },
};

export const temaDari = (preset: string, extra?: Partial<Tema>): Tema => {
  const p = PRESETS[preset] ?? PRESETS.kertas;
  const { label: _label, ...rest } = p;
  void _label;
  return { preset, ...rest, warna: { ...rest.warna }, huruf: { ...rest.huruf }, latar: { ...rest.latar }, bingkai: null, efekNama: "tanpa", lebar: "normal", ...extra };
};

export function isiBawaan<J extends Jenis>(jenis: J): IsiMap[J] {
  const map: { [K in Jenis]: IsiMap[K] } = {
    identitas: { varian: "poster" },
    kartunama: { peran: "", keahlian: [], catatan: "", bahan: "holo" },
    proyek: { items: [], tampilan: "panggung" },
    buka: { status: "terbuka", untuk: [], catatan: "", url: "", ajakan: "" },
    angka: { items: [] },
    alat: { items: [], tampilan: "pita" },
    tanya: { items: [] },
    waktu: { kota: "", zona: "wib", catatan: "" },
    tautan: { tampilan: "ubin", halaman: true },
    rumah: {},
    karya: { sumber: "semua", ids: [], tampilan: "masonry", kolom: 3 },
    favorit: { ids: [], jumlah: 4 },
    pengaruh: { items: [] },
    kurasi: { judul: "Kurasi pertamaku", deskripsi: "", ids: [] },
    teks: { isi: "Tulis sesuatu tentang caramu berkarya.", ukuran: "sedang", gaya: "biasa" },
    sedang: { mengerjakan: "", mendengarkan: "", membaca: "", belajar: "" },
    perjalanan: { items: [] },
    etalase: { ids: [] },
    pemutar: { url: "" },
    hiasan: { bentuk: "bintang", warna: "#6b35ff", putar: 0, gerak: "melayang", teks: "" },
    signal: {},
    crew: {},
  };
  return structuredClone(map[jenis]);
}

let seq = 0;
export const blokId = () => `b${Date.now().toString(36)}${(seq++).toString(36)}${Math.floor(Math.random() * 1296).toString(36)}`;

export function buatBlok<J extends Jenis>(jenis: J, rect: { x: number; y: number; w?: number; h?: number }, isi?: Partial<IsiMap[J]>, gaya: GayaBlok = {}, id?: string): Blok {
  const [dw, dh] = JENIS[jenis].def;
  return { id: id ?? blokId(), jenis, x: rect.x, y: rect.y, w: rect.w ?? dw, h: rect.h ?? dh, gaya, isi: { ...isiBawaan(jenis), ...isi } } as Blok;
}

const minOf = (b: Blok) => JENIS[b.jenis].min as readonly [number, number];
export const rapikan = (blok: Blok[]) => normalize(blok, minOf);

/** Gaya bawaan dari craft dan hue kreator: tiap akun baru sudah berbeda sejak hari pertama. */
function presetFor(c: Creator): string {
  const craft = c.crafts[0];
  if (craft === "musik" || craft === "performa") return "senja";
  if (craft === "tech" || craft === "game") return "terminal";
  if (craft === "kriya") return "batik";
  if (craft === "tulisan") return "harian";
  if (craft === "foto" || craft === "film") return "majalah";
  if (craft === "arsitektur" || craft === "3d") return "brutal";
  const pool = ["kertas", "malam", "lumut"];
  return pool[hashString(c.handle) % pool.length];
}

/** Dokumen untuk akun yang belum pernah menata profilnya. Deterministik di server dan klien. */
export function defaultDoc(c: Creator): ProfilDoc {
  const preset = presetFor(c);
  const blok = [
    buatBlok("identitas", { x: 0, y: 0 }, {}, {}, "identitas"),
    buatBlok("kartunama", { x: 7, y: 0 }, {}, {}, "kartunama"),
    buatBlok("tautan", { x: 0, y: 9, h: 8 }, {}, {}, "tautan"),
    buatBlok("rumah", { x: 0, y: 17 }, {}, { judul: `Rumah ${c.name.split(" ")[0]}` }, "rumah"),
    buatBlok("karya", { x: 0, y: 32 }, {}, { judul: "Karya" }, "karya"),
    buatBlok("waktu", { x: 0, y: 43, w: 4, h: 6 }, {}, {}, "waktu"),
    buatBlok("crew", { x: 4, y: 43, w: 8, h: 6 }, {}, { judul: "Crew & Ruang" }, "crew"),
  ];
  return { v: 1, tema: temaDari(preset), blok, rumah: {} };
}

const ids = (list: Karya[], n: number, from = 0) => list.slice(from, from + n).map((k) => k.id);

/**
 * Profil contoh yang sengaja sangat berbeda satu sama lain: tunjukkan
 * bahwa tata letak, gaya, dan isi bisa dibentuk sebebas mungkin.
 */
export function seedDoc(c: Creator, works: Karya[], all: Karya[]): ProfilDoc | null {
  const others = all.filter((k) => k.owner !== c.handle);
  switch (c.handle) {
    case "raka":
      return {
        v: 1,
        tema: temaDari("malam", { bingkai: "bingkai-orbit", efekNama: "kilau", warna: { bg: "#0b0817", surface: "#151030", ink: "#f3efff", muted: "#a9a6b8", accent: "#ffb86b", line: "#2c2450" } }),
        blok: rapikan([
          buatBlok("identitas", { x: 0, y: 0, w: 12, h: 9 }, { varian: "tengah", tagline: "Menggambar karakter yang kelihatan lelah tapi tetap jalan." }),
          buatBlok("favorit", { x: 0, y: 9, w: 8, h: 7 }, { ids: ids(others, 4, 2) }, { judul: "Empat karya yang bikin aku mulai menggambar" }),
          buatBlok("hiasan", { x: 8, y: 9, w: 4, h: 7 }, { bentuk: "stiker-holo", warna: "#ffb86b", gerak: "melayang", teks: "#007 dari 50" }),
          buatBlok("tautan", { x: 0, y: 16, w: 12, h: 4 }, { tampilan: "ikon" }),
          buatBlok("rumah", { x: 0, y: 20, w: 12, h: 15 }, {}, { judul: "Mampir ke studio" }),
          buatBlok("karya", { x: 0, y: 35, w: 8, h: 12 }, { tampilan: "masonry", kolom: 2 }, { judul: "Karya" }),
          buatBlok("pengaruh", { x: 8, y: 35, w: 4, h: 12 }, { items: [{ handle: "nadia", catatan: "Cara dia memakai warna." }, { handle: "galih", catatan: "Panel komik yang berani kosong." }, { handle: "sari", catatan: "Disiplin sketsa harian." }] }, { judul: "Pengaruh" }),
          buatBlok("kurasi", { x: 0, y: 47, w: 6, h: 10 }, { judul: "Hujan dalam gambar", deskripsi: "Karya siapa saja yang membuat hujan terasa hangat.", ids: ids(others, 6, 6) }),
          buatBlok("etalase", { x: 6, y: 47, w: 6, h: 10 }, { ids: ["benda-kucing-kosmik", "bingkai-orbit", "stiker-holo"] }, { judul: "Etalase" }),
          buatBlok("buka", { x: 0, y: 57, w: 5, h: 7 }, { status: "selektif", untuk: ["Sampul buku", "Karakter untuk game", "Kolaborasi zine"], catatan: "Dua slot komisi setiap bulan. Tidak mengerjakan logo." }),
          buatBlok("tanya", { x: 5, y: 57, w: 7, h: 7 }, { items: [{ t: "Kenapa karaktermu selalu kelihatan capek?", j: "Karena mereka sedang di jalan pulang. Orang yang masih jalan walau capek selalu menarik untuk digambar." }, { t: "Mulai dari sketsa atau warna?", j: "Warna. Kalau suasananya sudah benar, garisnya biasanya ikut." }] }),
        ]),
        rumah: {},
      };
    case "dita":
      return {
        v: 1,
        tema: temaDari("senja", { bingkai: "bingkai-neon", efekNama: "neon", latar: { pola: "aurora", warna: "#ff9466", kuat: 0.7 } }),
        blok: rapikan([
          buatBlok("identitas", { x: 0, y: 0, w: 6, h: 10 }, { varian: "poster" }),
          buatBlok("kurasi", { x: 6, y: 0, w: 6, h: 10 }, { judul: "Lagu untuk pulang", deskripsi: "Rilisan teman-teman yang menemaniku menulis EP Senja.", ids: all.filter((k) => k.format === "gelombang").map((k) => k.id).slice(0, 8) }),
          buatBlok("sedang", { x: 0, y: 10, w: 4, h: 7 }, { mengerjakan: "EP Senja, lagu ketiga", mendengarkan: "Rekaman hujan dari Kaliurang", membaca: "Catatan produser lo-fi", belajar: "Mixing vokal" }),
          buatBlok("teks", { x: 4, y: 10, w: 8, h: 7 }, { isi: "Musik untuk pulang. Direkam di kamar kos, dengan kipas angin yang kadang ikut masuk ke rekaman.", ukuran: "besar", gaya: "kutipan" }),
          buatBlok("karya", { x: 0, y: 17, w: 12, h: 8 }, { tampilan: "pita" }, { judul: "Rilisan" }),
          buatBlok("tautan", { x: 0, y: 25, w: 12, h: 9 }),
          buatBlok("rumah", { x: 0, y: 34, w: 12, h: 15 }, {}, { judul: "Kamar produksi" }),
          buatBlok("perjalanan", { x: 0, y: 49, w: 6, h: 9 }, { items: [{ tahun: "2022", teks: "Lagu pertama, direkam pakai HP." }, { tahun: "2024", teks: "Host Lo-fi Jogja di Zavora." }, { tahun: "2026", teks: "EP Senja, mencari vokalis." }] }, { judul: "Perjalanan" }),
          buatBlok("etalase", { x: 6, y: 49, w: 6, h: 9 }, { ids: ["benda-piringan-emas", "latar-aurora", "bingkai-neon"] }, { judul: "Koleksi" }),
          buatBlok("kartunama", { x: 0, y: 58, w: 5, h: 9 }, { peran: "Produser lo-fi", keahlian: ["Produksi", "Mixing", "Field recording"], catatan: "Kirim rekaman mentahmu, aku suka yang berisik.", bahan: "emas" }),
          buatBlok("waktu", { x: 5, y: 58, w: 7, h: 9 }, { zona: "wib", catatan: "Biasanya rekaman setelah jam sepuluh malam." }),
        ]),
        rumah: {},
      };
    case "sekar":
      return {
        v: 1,
        tema: temaDari("batik", { bingkai: "bingkai-kawung", latar: { pola: "mega", warna: "#c9a77c", kuat: 0.55 } }),
        blok: rapikan([
          buatBlok("identitas", { x: 0, y: 0, w: 8, h: 9 }, { varian: "poster" }),
          buatBlok("hiasan", { x: 8, y: 0, w: 4, h: 9 }, { bentuk: "stiker-batik", warna: "#9b4a1b", gerak: "berputar" }),
          buatBlok("teks", { x: 0, y: 9, w: 12, h: 5 }, { isi: "Canting, malam, dan pewarna dari kulit kayu. Satu kain butuh tiga minggu, dan aku tidak ingin mempercepatnya.", ukuran: "besar", gaya: "manifesto" }),
          buatBlok("perjalanan", { x: 0, y: 14, w: 5, h: 10 }, { items: [{ tahun: "2015", teks: "Belajar membatik dari nenek di Pekalongan." }, { tahun: "2021", teks: "Beralih ke pewarna alam sepenuhnya." }, { tahun: "2025", teks: "Membuka kelas membatik setiap Sabtu." }] }, { judul: "Tiga minggu per kain" }),
          buatBlok("karya", { x: 5, y: 14, w: 7, h: 10 }, { tampilan: "kisi", kolom: 2 }, { judul: "Kain" }),
          buatBlok("rumah", { x: 0, y: 24, w: 12, h: 15 }, {}, { judul: "Bengkel batik" }),
          buatBlok("etalase", { x: 0, y: 39, w: 6, h: 8 }, { ids: ["benda-bonsai-emas", "latar-mega", "bingkai-kawung"] }, { judul: "Etalase" }),
          buatBlok("tautan", { x: 6, y: 39, w: 6, h: 8 }, { tampilan: "daftar" }),
        ]),
        rumah: {},
      };
    case "bima":
      return {
        v: 1,
        tema: temaDari("y2k", { efekNama: "glitch", latar: { pola: "bintang", warna: "#3a1d8f", kuat: 0.8 } }),
        blok: rapikan([
          buatBlok("hiasan", { x: 0, y: 0, w: 3, h: 4 }, { bentuk: "permata", warna: "#ff5bd8", gerak: "berputar" }),
          buatBlok("identitas", { x: 3, y: 0, w: 9, h: 8 }, { varian: "ringkas", tagline: "Game kecil, ide besar. Godot sejak 2019." }),
          buatBlok("hiasan", { x: 0, y: 4, w: 3, h: 4 }, { bentuk: "segitiga", warna: "#5bd8ff", gerak: "berdenyut" }),
          buatBlok("etalase", { x: 0, y: 8, w: 7, h: 8 }, { ids: ["benda-arkade", "benda-garuda-piksel", "efek-glitch", "latar-bintang"] }, { judul: "INVENTORY" }),
          buatBlok("sedang", { x: 7, y: 8, w: 5, h: 8 }, { mengerjakan: "Game jam 48 jam, tema hujan", mendengarkan: "Chiptune", membaca: "Dokumentasi Godot 4", belajar: "Shader" }),
          buatBlok("rumah", { x: 0, y: 16, w: 12, h: 15 }, {}, { judul: "BASE" }),
          buatBlok("karya", { x: 0, y: 31, w: 12, h: 11 }, { tampilan: "kisi", kolom: 3 }, { judul: "GAMES" }),
          buatBlok("tautan", { x: 0, y: 42, w: 12, h: 5 }, { tampilan: "ikon" }),
          buatBlok("alat", { x: 0, y: 47, w: 12, h: 4 }, { items: ["Godot", "Blender", "Aseprite", "Krita", "FMOD", "Tiled", "Git"] }),
        ]),
        rumah: {},
      };
    case "nadia":
      return {
        v: 1,
        tema: temaDari("brutal", { bingkai: "bingkai-mahkota", efekNama: "pelangi", warna: { bg: "#ffe9f1", surface: "#ffffff", ink: "#111111", muted: "#4a4a4a", accent: "#ff2e88", line: "#111111" } }),
        blok: rapikan([
          buatBlok("identitas", { x: 0, y: 0, w: 7, h: 10 }, { varian: "poster" }),
          buatBlok("favorit", { x: 7, y: 0, w: 5, h: 10 }, { ids: ids(others, 4, 12), jumlah: 4 }, { judul: "TOP 4" }),
          buatBlok("teks", { x: 0, y: 10, w: 12, h: 4 }, { isi: "WARNA DULU, BENTUK MENYUSUL.", ukuran: "raksasa", gaya: "manifesto" }),
          buatBlok("karya", { x: 0, y: 14, w: 12, h: 12 }, { tampilan: "masonry", kolom: 4 }),
          buatBlok("rumah", { x: 0, y: 26, w: 8, h: 11 }, {}, { judul: "STUDIO" }),
          buatBlok("tautan", { x: 8, y: 26, w: 4, h: 11 }),
        ]),
        rumah: {},
      };
    default:
      return null;
  }
}

/**
 * Tiru tata letak: gaya + susunan blok orang lain, tanpa isinya. Isi yang
 * menunjuk karya/kreator dikosongkan supaya diisi dengan milikmu sendiri.
 * Barang toko (bingkai, latar langka, efek) hanya ikut bila kamu memilikinya.
 */
export function tiru(src: ProfilDoc, fromHandle: string, owns: (id: string) => boolean): ProfilDoc {
  const blok = src.blok.map((b) => {
    const isi = isiBawaan(b.jenis);
    // gaya penyajian ikut, isi pribadi tidak
    if (b.jenis === "karya") Object.assign(isi, { tampilan: (b.isi as IsiMap["karya"]).tampilan, kolom: (b.isi as IsiMap["karya"]).kolom });
    if (b.jenis === "tautan" || b.jenis === "identitas") Object.assign(isi, b.isi);
    if (b.jenis === "identitas") delete (isi as IsiMap["identitas"]).tagline;
    if (b.jenis === "kartunama") (isi as IsiMap["kartunama"]).bahan = (b.isi as IsiMap["kartunama"]).bahan;
    if (b.jenis === "proyek" || b.jenis === "alat") Object.assign(isi, { tampilan: (b.isi as { tampilan: string }).tampilan });
    if (b.jenis === "favorit") (isi as IsiMap["favorit"]).jumlah = (b.isi as IsiMap["favorit"]).jumlah;
    if (b.jenis === "teks") Object.assign(isi, { ukuran: (b.isi as IsiMap["teks"]).ukuran, gaya: (b.isi as IsiMap["teks"]).gaya });
    if (b.jenis === "hiasan") {
      const h = b.isi as IsiMap["hiasan"];
      Object.assign(isi, { ...h, bentuk: h.bentuk.startsWith("stiker-") && !owns(h.bentuk) ? "bintang" : h.bentuk, teks: "" });
    }
    return { ...b, id: blokId(), isi } as Blok;
  });
  const t = src.tema;
  const tema: Tema = {
    ...t,
    bingkai: t.bingkai && owns(t.bingkai) ? t.bingkai : null,
    efekNama: t.efekNama !== "tanpa" && t.efekNama !== "garis" && !owns(`efek-${t.efekNama}`) ? "tanpa" : t.efekNama,
    latar: { ...t.latar, pola: ["aurora", "hujan", "bintang", "mega"].includes(t.latar.pola) && !owns(`latar-${t.latar.pola}`) ? "gradasi" : t.latar.pola },
  };
  const { elemen: _e, galeri: _g, motto: _m, ...rumahGaya } = src.rumah;
  void _e;
  void _g;
  void _m;
  return { v: 1, tema, blok, rumah: rumahGaya, tiruDari: fromHandle };
}
