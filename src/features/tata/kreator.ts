import { rng } from "@/lib/utils";

/** Perhitungan di balik blok kreator (BlokKreator.tsx). Murni, jadi bisa diuji tanpa React. */

const TAU = Math.PI * 2;

/**
 * Segel guilloche: satu kurva mawar digambar berulang sambil diputar dan
 * dikecilkan sedikit. Jumlah kelopak, dalamnya, dan putarannya dari seed.
 */
export function segel(seed: number): string[] {
  const r = rng(seed);
  const n1 = 7 + Math.floor(r() * 8);
  const n2 = n1 * 2 + 1 + Math.floor(r() * 4);
  const a1 = 0.06 + r() * 0.08;
  const a2 = 0.03 + r() * 0.05;
  const putar = 0.02 + r() * 0.03;
  return Array.from({ length: 24 }, (_, k) => {
    const R = 96 * (1 - k * 0.031);
    const f = k * putar;
    let d = "";
    for (let i = 0; i <= 150; i++) {
      const t = (i / 150) * TAU;
      const q = R * (0.8 + a1 * Math.sin(n1 * t + f * n1) + a2 * Math.sin(n2 * t - f * n2));
      d += `${i ? "L" : "M"}${(Math.cos(t) * q).toFixed(1)} ${(Math.sin(t) * q).toFixed(1)}`;
    }
    return `${d}Z`;
  });
}

/** "2.022 baris" → { awal: "", angka: 2022, akhir: " baris" }. Pecahan dan teks lain dibiarkan apa adanya. */
export function bacaAngka(s: string): { awal: string; angka: number; akhir: string } | null {
  const m = /^([^\d]*)(\d{1,3}(?:\.\d{3})+|\d+)(?![\d.,/]*\d)(.*)$/.exec(s.trim());
  if (!m) return null;
  return { awal: m[1], angka: Number(m[2].replace(/\./g, "")), akhir: m[3] };
}

export function jamDi(d: Date, iana: string): { jam: number; menit: number } {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: iana, hour: "2-digit", minute: "2-digit", hourCycle: "h23" }).formatToParts(d);
  const v = (t: string) => Number(p.find((x) => x.type === t)?.value ?? 0);
  return { jam: v("hour"), menit: v("minute") };
}

export const hariDi = (d: Date, iana: string) => new Intl.DateTimeFormat("id-ID", { timeZone: iana, weekday: "long", day: "numeric", month: "long" }).format(d);

export const SAPAAN = {
  malam: "Kalau belum dibalas, mungkin sedang tidur.",
  subuh: "Kota ini baru bangun.",
  siang: "Jam yang bagus untuk menyapa.",
  senja: "Sore yang tepat untuk menyelesaikan sesuatu.",
} as const;

/** Angka lengkap bertitik ribuan: di blok Angka, 2.022 tidak boleh menjadi "2 rb". */
export const ribuan = (n: number) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ".");
