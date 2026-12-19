import type { CSSProperties } from "react";
import { circle, ngon, rect, type Pt } from "@/components/poligon/geometry";
import type { TempatId } from "@/lib/studio/protocol";
import type { AmbientKind } from "../useAmbient";

/**
 * Suasana tiap tempat: warna, gaya kartu, bingkai halaman, partikel, dan
 * lambang poligon untuk animasi peralihan. Seperti nuansa di Trends, tapi
 * mengikuti tempat: perpustakaan penuh rak dan buku, kafe beratap kanopi,
 * taman berdaun, kereta berjendela, rumah dengan meja belajar dan meja kerja.
 */

export type SuasanaId = TempatId | "belajar" | "kerja";
export type FxId = "debu" | "uap" | "daun" | "lampu" | "rumus" | "kode";

export interface Suasana {
  id: SuasanaId;
  nama: string;
  /** latar atas → bawah */
  bg: [string, string];
  accent: string;
  accent2: string;
  /** warna kartu (dengan alfa) */
  kartu: string;
  garis: string;
  fx: FxId;
  suara: AmbientKind | null;
  salam: string;
  aturan: string;
  /** lambang 100 × 100 (pusat 50,50), dipakai peralihan dan pemilih tempat */
  lambang: () => Pt[];
}

/** Buku terbuka: dua halaman miring yang bertemu di punggung. */
function buku(): Pt[] {
  return [
    [50, 30], [64, 22], [84, 20], [92, 24], [92, 74], [84, 70], [64, 72], [50, 80],
    [36, 72], [16, 70], [8, 74], [8, 24], [16, 20], [36, 22],
  ];
}
/** Cangkir dengan gagang dan tatakan. */
function cangkir(): Pt[] {
  return [
    [22, 34], [74, 34], [74, 42], [84, 42], [90, 48], [90, 56], [84, 62], [72, 62],
    [66, 72], [86, 74], [86, 80], [10, 80], [10, 74], [30, 72], [24, 62],
  ];
}
/** Daun dengan tangkai. */
function daun(): Pt[] {
  const kiri = Array.from({ length: 9 }, (_, i) => {
    const t = i / 8;
    return [50 - Math.sin(t * Math.PI) * 26, 12 + t * 64] as const;
  });
  const kanan = kiri.map(([x, y]) => [100 - x, y] as const).reverse();
  return [...kiri, [48, 78], [46, 92], [50, 92], [52, 78], ...kanan];
}
/** Kereta dari depan: badan membulat, roda bawah. */
function kereta(): Pt[] {
  return [
    [26, 18], [74, 18], [84, 28], [86, 70], [80, 76], [74, 76], [76, 88], [64, 88], [62, 76],
    [38, 76], [36, 88], [24, 88], [26, 76], [20, 76], [14, 70], [16, 28],
  ];
}
/** Pensil miring. */
function pensil(): Pt[] {
  return [[14, 78], [20, 62], [70, 12], [88, 30], [38, 80], [22, 86]];
}
/** Monitor dengan kaki. */
function monitor(): Pt[] {
  return [[10, 18], [90, 18], [90, 66], [58, 66], [62, 80], [74, 84], [26, 84], [38, 80], [42, 66], [10, 66]];
}

export const SUASANA: Record<SuasanaId, Suasana> = {
  perpustakaan: {
    id: "perpustakaan",
    nama: "Perpustakaan",
    bg: ["#0c120e", "#1f2b22"],
    accent: "#e8c27a",
    accent2: "#8fbf9e",
    kartu: "rgba(243, 234, 216, 0.045)",
    garis: "rgba(232, 194, 122, 0.18)",
    fx: "debu",
    suara: "halaman",
    salam: "Rak setinggi langit-langit dan lampu baca hijau. Di sini semua orang diam, jadi kamu juga bisa.",
    aturan: "Hening total · anggukan saja",
    lambang: buku,
  },
  kafe: {
    id: "kafe",
    nama: "Kafe",
    bg: ["#160d08", "#3b2317"],
    accent: "#f0a35e",
    accent2: "#f2dcc2",
    kartu: "rgba(24, 30, 24, 0.55)",
    garis: "rgba(242, 220, 194, 0.22)",
    fx: "uap",
    suara: "kafe",
    salam: "Riuh pelan, wangi kopi, dan orang asing yang sama-sama sedang mengejar tenggat.",
    aturan: "Tanpa obrolan · senyum boleh",
    lambang: cangkir,
  },
  taman: {
    id: "taman",
    nama: "Taman",
    bg: ["#0b1a12", "#284d33"],
    accent: "#b9e07a",
    accent2: "#ffd36b",
    kartu: "rgba(120, 84, 48, 0.16)",
    garis: "rgba(185, 224, 122, 0.2)",
    fx: "daun",
    suara: "angin",
    salam: "Bangku kayu, angin sore, dan daun yang jatuh pelan. Kerja di udara terbuka.",
    aturan: "Tanpa obrolan · lambaikan tangan",
    lambang: daun,
  },
  kereta: {
    id: "kereta",
    nama: "Kereta Malam",
    bg: ["#05060f", "#161a3a"],
    accent: "#ffcf6b",
    accent2: "#7fb4ff",
    kartu: "rgba(255, 245, 220, 0.04)",
    garis: "rgba(255, 207, 107, 0.2)",
    fx: "lampu",
    suara: "rel",
    salam: "Gerbong malam yang tenang. Perjalanan panjang, satu tugas besar, sampai stasiun berikutnya.",
    aturan: "Gerbong tenang · tanpa obrolan",
    lambang: kereta,
  },
  belajar: {
    id: "belajar",
    nama: "Meja Belajar",
    bg: ["#120f0a", "#2c2418"],
    accent: "#ffd27a",
    accent2: "#9ad1ff",
    kartu: "rgba(255, 248, 230, 0.045)",
    garis: "rgba(154, 209, 255, 0.2)",
    fx: "rumus",
    suara: "halaman",
    salam: "Buku catatan terbuka, pensil yang baru diraut, dan teman yang belajar di sebelahmu.",
    aturan: "Rumah · boleh ngobrol",
    lambang: pensil,
  },
  kerja: {
    id: "kerja",
    nama: "Meja Kerja",
    bg: ["#080b12", "#172031"],
    accent: "#7ee0c3",
    accent2: "#c9b8ff",
    kartu: "rgba(210, 230, 255, 0.04)",
    garis: "rgba(126, 224, 195, 0.2)",
    fx: "kode",
    suara: "kipas",
    salam: "Layar menyala, kopi di samping papan ketik, dan rekan kerja yang kamu pilih sendiri.",
    aturan: "Rumah · boleh ngobrol",
    lambang: monitor,
  },
};

/** Variabel CSS suasana untuk semua anak (kartu, tombol, cincin timer). */
export const suasanaVars = (s: Suasana) =>
  ({
    "--sh-bg-a": s.bg[0],
    "--sh-bg-b": s.bg[1],
    "--sh-accent": s.accent,
    "--sh-accent-2": s.accent2,
    "--sh-kartu": s.kartu,
    "--sh-garis": s.garis,
  }) as CSSProperties;

/** Bentuk penuh layar untuk tengah peralihan (dalam koordinat 100 × 100, diskalakan). */
export const penuh = () => rect(-80, -80, 260, 260, 40);
export const titik = () => circle(50, 50, 0.5);
export const bintang = () => ngon(6, 50, 50, 46);
