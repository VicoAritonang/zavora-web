import { findCreator } from "@/lib/data/creators";
import { jadwalTempat, type TempatId } from "@/lib/studio/protocol";
import { hashString } from "@/lib/utils";

/**
 * Pengunjung tetap di tiap tempat umum. Statusnya dihitung dari jam dinding
 * dan jadwal tempat itu, jadi semua yang membuka halaman melihat keadaan yang
 * sama tanpa perlu server: saat jadwal fokus, hampir semua fokus.
 */
const ROSTER: Record<TempatId, [string, string[]][]> = {
  perpustakaan: [
    ["laras", ["bab 2 Stasiun Tugu", "potong 300 kata", "baca ulang dialog"]],
    ["hafiz", ["denah rumah gadang", "transkrip wawancara", "baca arsip Toraja"]],
    ["mira", ["arsip motif Solo", "catatan pembatik", "baca sejarah wayang"]],
    ["nadia", ["studi anatomi", "baca buku warna", "kritik 5 karya"]],
    ["ratih.gamelan", ["notasi gending baru", "transkrip kepatihan", "teori laras"]],
    ["nadia.arsitek", ["detail kisi kayu", "baca standar tangga", "potongan void"]],
    ["yoga.dev", ["baca dokumentasi sinkron", "tulis tes", "review PR"]],
    ["ina.ndapa", ["hitung lungsi", "catat motif", "riset pewarna alam"]],
  ],
  kafe: [
    ["dita", ["mixing track 3 EP Senja", "rapikan low end", "tulis lirik bridge"]],
    ["raka", ["line art Gadis Payung v2", "studi tangan 30 menit", "blok warna"]],
    ["tara", ["flow checkout v3", "tulis studi kasus", "uji 5 pengguna"]],
    ["sari", ["latihan gambar kucing", "ikut tutorial bayangan", "warnai sketsa"]],
    ["galih", ["storyboard bab 5", "inking halaman 12", "lettering bab 4"]],
    ["dimas.px", ["sprite jalan 8 arah", "palet malam", "tileset kos"]],
    ["intan", ["melodi Hujan Bulan Juni", "aransemen piano", "tulis lirik"]],
  ],
  taman: [
    ["arif.lensa", ["sortir seri Jam Emas", "edit 12 foto", "catat cahaya sore"]],
    ["wulan.foto", ["sortir foto Flores", "tulis caption seri", "sketsa komposisi"]],
    ["citra.lukis", ["sketsa bale", "studi warna daun", "lapis kedua Kamasan"]],
    ["sekar", ["sketsa motif baru", "nglowong motif kawung", "catat pola daun"]],
    ["maya", ["catatan koreografi", "susun hitungan", "dengar musik latihan"]],
  ],
  kereta: [
    ["bima", ["bug pintu kamar 13", "shader toon", "porting ke web"]],
    ["kevin.gl", ["fisika ban hujan", "optimasi draw call", "lighting WebGPU"]],
    ["nara.dev", ["shader ubur-ubur", "partikel TSL", "profiling GPU"]],
    ["fajar.3d", ["retopo Pak Darto", "bake tekstur", "rig tangan"]],
    ["rendra", ["potong adegan 3", "color grading", "tulis treatment"]],
    ["aldo.audio", ["mixing Sigulempong", "EQ taganing", "bounce stem"]],
    ["reza.drone", ["render timelapse", "sinkron audio", "sortir klip"]],
  ],
};

export interface Resident {
  id: string;
  handle: string;
  name: string;
  task: string;
  status: "fokus" | "istirahat";
}

const SLOT_MS = 7 * 60_000;

function residentAt(tempat: TempatId, handle: string, tasks: string[], now: number): Resident | null {
  const h = hashString(handle);
  const slot = Math.floor((now + h * 977) / SLOT_MS);
  const roll = (slot * 31 + h) % 100;
  if (roll >= 88) return null;
  const c = findCreator(handle);
  // Mengikuti jadwal tempat: saat fokus, sebagian kecil masih rehat; saat istirahat, sebagian kecil tetap lanjut.
  const fase = jadwalTempat(tempat, now).phase;
  const status = fase === "fokus" ? (roll % 9 === 0 ? "istirahat" : "fokus") : roll % 5 === 0 ? "fokus" : "istirahat";
  return { id: `r-${handle}`, handle, name: c?.name.split(" ")[0] ?? handle, task: tasks[Math.floor(slot / 7 + h) % tasks.length], status };
}

export function residentsAt(tempat: TempatId, now: number): Resident[] {
  return ROSTER[tempat].flatMap(([h, t]) => residentAt(tempat, h, t, now) ?? []);
}

/** Kabar terakhir, disusun dari perubahan kehadiran di beberapa slot belakangan. */
export function recentNews(tempat: TempatId, now: number, n = 6): { id: string; text: string; minutes: number }[] {
  const out: { id: string; text: string; minutes: number }[] = [];
  for (const [handle, tasks] of ROSTER[tempat]) {
    const h = hashString(handle);
    const phase = (now + h * 977) % SLOT_MS;
    const before = residentAt(tempat, handle, tasks, now - phase - 1000);
    const after = residentAt(tempat, handle, tasks, now);
    const minutes = Math.floor(phase / 60_000);
    const name = findCreator(handle)?.name.split(" ")[0] ?? handle;
    if (!after && before) out.push({ id: `${handle}-out`, text: `${name} beranjak pulang`, minutes });
    else if (after && !before) out.push({ id: `${handle}-in`, text: `${name} baru duduk: ${after.task}`, minutes });
  }
  return out.sort((a, b) => a.minutes - b.minutes).slice(0, n);
}
