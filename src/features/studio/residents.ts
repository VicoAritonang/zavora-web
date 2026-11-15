import { findCreator } from "@/lib/data/creators";
import type { RoomId, ZoneId } from "@/lib/studio/protocol";
import { hashString } from "@/lib/utils";

/**
 * Penghuni contoh di tiap ruang. Statusnya dihitung dari jam dinding, jadi semua
 * yang membuka halaman melihat keadaan yang sama tanpa perlu server.
 */
const ROSTER: Record<RoomId, [string, string[]][]> = {
  "meja-bersama": [
    ["dita", ["mixing track 3 EP Senja", "rapikan low end", "tulis lirik bridge"]],
    ["raka", ["line art Gadis Payung v2", "studi tangan 30 menit", "blok warna"]],
    ["laras", ["bab 2 Stasiun Tugu", "potong 300 kata", "baca ulang dialog"]],
    ["nadia", ["kritik 5 karya pendatang", "thumbnail poster", "studi anatomi"]],
    ["sekar", ["nglowong motif kawung", "sketsa motif baru", "celupan sogan"]],
    ["tara", ["flow checkout v3", "tulis studi kasus", "uji 5 pengguna"]],
    ["arif.lensa", ["sortir seri Jam Emas", "cuci negatif", "edit 12 foto"]],
    ["wulan.foto", ["sortir foto Flores", "tulis caption seri", "kalibrasi monitor"]],
    ["citra.lukis", ["lapis kedua Kamasan", "campur oker", "sketsa bale"]],
    ["mira", ["arsip motif Solo", "wawancara pembatik", "tatah gunungan"]],
    ["hafiz", ["denah rumah gadang", "transkrip wawancara", "sortir foto Toraja"]],
    ["maya", ["catatan koreografi", "edit video latihan", "susun hitungan"]],
  ],
  "kamar-kos": [
    ["intan", ["melodi Hujan Bulan Juni", "rekam gitar", "aransemen piano"]],
    ["aldo.audio", ["mixing Sigulempong", "EQ taganing", "bounce stem"]],
    ["ratih.gamelan", ["notasi gending baru", "rekam rebab", "transkrip kepatihan"]],
    ["galih", ["storyboard bab 5", "inking halaman 12", "lettering bab 4"]],
    ["sari", ["latihan gambar kucing", "ikut tutorial bayangan", "warnai sketsa"]],
    ["rendra", ["potong adegan 3", "color grading", "tulis treatment"]],
    ["reza.drone", ["render timelapse", "sinkron audio", "sortir klip"]],
    ["ina.ndapa", ["hitung lungsi", "catat motif", "foto kain baru"]],
  ],
  bengkel: [
    ["bima", ["bug pintu kamar 13", "shader toon", "porting ke web"]],
    ["yoga.dev", ["sinkron offline", "tulis tes", "review PR"]],
    ["kevin.gl", ["fisika ban hujan", "optimasi draw call", "lighting WebGPU"]],
    ["nara.dev", ["shader ubur-ubur", "partikel TSL", "profiling GPU"]],
    ["fajar.3d", ["retopo Pak Darto", "bake tekstur", "rig tangan"]],
    ["dimas.px", ["sprite jalan 8 arah", "palet malam", "tileset kos"]],
    ["nadia.arsitek", ["detail kisi kayu", "render sore", "potongan void"]],
  ],
};

export interface Resident {
  id: string;
  handle: string;
  name: string;
  task: string;
  status: "fokus" | "istirahat";
  zone: ZoneId;
}

/**
 * Penghuni berpindah zona seperti orang sungguhan: yang fokus duduk di meja
 * kerja atau perpustakaan (kadang rapat), yang istirahat ke dapur atau meja
 * diskusi. Dihitung dari slot waktu, jadi semua klien melihat denah yang sama.
 */
function zoneFor(h: number, slot: number, status: Resident["status"]): ZoneId {
  const r = (h + slot * 7) % 12;
  if (status === "istirahat") return r < 6 ? "pantry" : "diskusi";
  if (r === 0 || r === 1) return "meeting";
  return r < 5 ? "perpustakaan" : "kerja";
}

const SLOT_MS = 6 * 60_000;

function residentAt(handle: string, tasks: string[], now: number): Resident | null {
  const h = hashString(handle);
  const slot = Math.floor((now + h * 977) / SLOT_MS);
  const roll = (slot * 31 + h) % 100;
  if (roll >= 92) return null;
  const c = findCreator(handle);
  const status = roll < 76 ? "fokus" : "istirahat";
  const zone = zoneFor(h, slot, status);
  return {
    id: `r-${handle}`,
    handle,
    name: c?.name.split(" ")[0] ?? handle,
    task: zone === "meeting" ? "rapat Crew" : tasks[Math.floor(slot / 7 + h) % tasks.length],
    status,
    zone,
  };
}

export function residentsAt(room: RoomId, now: number): Resident[] {
  return ROSTER[room].flatMap(([h, t]) => residentAt(h, t, now) ?? []);
}

/** Kabar terakhir, disusun dari perubahan status di beberapa slot belakangan. */
export function recentNews(room: RoomId, now: number, n = 6): { id: string; text: string; minutes: number }[] {
  const out: { id: string; text: string; minutes: number }[] = [];
  for (const [handle, tasks] of ROSTER[room]) {
    const h = hashString(handle);
    const phase = (now + h * 977) % SLOT_MS;
    const before = residentAt(handle, tasks, now - phase - 1000);
    const after = residentAt(handle, tasks, now);
    const minutes = Math.floor(phase / 60_000);
    const name = findCreator(handle)?.name.split(" ")[0] ?? handle;
    if (!after && before) out.push({ id: `${handle}-out`, text: `${name} meninggalkan mejanya`, minutes });
    else if (after && !before) out.push({ id: `${handle}-in`, text: `${name} baru duduk: ${after.task}`, minutes });
    else if (after?.status === "istirahat" && before?.status === "fokus") out.push({ id: `${handle}-rest`, text: `${name} selesai satu sesi`, minutes });
    else if (after?.status === "fokus" && before?.status === "istirahat") out.push({ id: `${handle}-back`, text: `${name} lanjut: ${after.task}`, minutes });
  }
  return out.sort((a, b) => a.minutes - b.minutes).slice(0, n);
}
