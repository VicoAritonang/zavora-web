import { RASA_DIMS } from "@/lib/core/types";
import { hashString, rng } from "@/lib/utils";
import { bentukDari } from "./bentuk";
import { BATAS, type Aksi, type Bintang, type Langit, type Pekan, type Rasi } from "./types";

/**
 * Aturan langit, murni: dipakai server (repo.ts), pembaruan optimistis di
 * klien, dan mode demo, jadi ketiganya tidak bisa berbeda pendapat.
 */

const JAM = 3_600_000;
const HARI = 24 * JAM;

/** Tanggal WIB (UTC+7, tanpa musim panas) dari sebuah waktu. */
export const hariWib = (t: number | string) => new Date(new Date(t).getTime() + 7 * JAM).toISOString().slice(0, 10);

/** Senin 00.00 WIB pada pekan berisi `t`, sebagai epoch ms. */
export function awalPekan(t: number) {
  const wib = t + 7 * JAM;
  const hari = Math.floor(wib / HARI);
  // 1 Januari 1970 hari Kamis: (hari + 3) % 7 = 0 pada Senin
  return (hari - ((hari + 3) % 7)) * HARI - 7 * JAM;
}

/** Target pekan ini sedikit di atas pekan lalu: selalu terjangkau, untuk Ruang kecil maupun ramai. */
export const targetPekan = (lalu: number) => Math.max(7, Math.ceil(lalu * 1.15));

export const sinyalAktif = (b: Bintang, now: number) => b.jenis === "sinyal" && !b.terjawab && now - Date.parse(b.dibuat) < BATAS.sinyalHari * HARI;

/** Sinyal milikku yang sudah ditawari bantuan dan belum kutandai terbantu. */
export const tawaranUntuk = <L extends Pick<Langit, "bintang">>(daftar: L[], handle: string | undefined, now: number) =>
  handle ? daftar.flatMap((l) => l.bintang.filter((b) => b.handle === handle && b.bantu.length > 0 && sinyalAktif(b, now)).map((b) => ({ l, b }))) : [];

export const rasiBerjalan = (l: Pick<Langit, "rasi">) => l.rasi.find((r) => !r.selesai);
export const bintangHariIni = (l: Pick<Langit, "bintang">, handle: string, now: number) => l.bintang.find((b) => b.handle === handle && !b.otomatis && b.hari === hariWib(now));

// ── letak ────────────────────────────────────────────────────────────

const jepit = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const TEMPAT: [number, number][] = [[-640, -560], [640, -520], [620, 560], [-640, 560], [0, -760], [0, 770], [-860, 0], [870, 20]];
/** Kelengkungan lengan per satuan langit; debu 3D dan 2D memakai angka yang sama. */
export const LENGKUNG = 0.0062;
/** Lengan spiral: bintang mengikuti dua lengan yang berputar menjauh dari planet, dan menyisakan tempat rasi. */
export function letakSpiral(biji: number): { x: number; y: number } {
  const r = rng(biji);
  let x = 0;
  let y = 0;
  for (let i = 0; i < 12; i++) {
    const jauh = 270 + Math.pow(r(), 0.8) * 660;
    const lengan = r() < 0.5 ? 0 : Math.PI;
    const sudut = lengan + jauh * LENGKUNG + (r() - 0.5) * 0.95;
    x = Math.round(jepit(Math.cos(sudut) * jauh, -980, 980));
    y = Math.round(jepit(Math.sin(sudut) * jauh, -980, 980));
    if (TEMPAT.slice(0, 4).every(([a, b]) => Math.hypot(a - x, b - y) > 235)) break;
  }
  return { x, y };
}

/** Tempat kosong yang disarankan: dari beberapa calon, yang paling jauh dari bintang lain. */
export function saranLetak(l: Pick<Langit, "bintang" | "rasi">, biji: number): { x: number; y: number } {
  let terbaik = letakSpiral(biji);
  let nilai = -1;
  const rasi = l.rasi.flatMap((r, i) => titikDunia(r, i));
  for (let i = 0; i < 18; i++) {
    const c = letakSpiral(biji + i * 977);
    let d = Infinity;
    for (const b of l.bintang) d = Math.min(d, Math.hypot(b.x - c.x, b.y - c.y));
    for (const t of rasi) d = Math.min(d, Math.hypot(t.x - c.x, t.y - c.y));
    if (d > nilai) [terbaik, nilai] = [c, d];
  }
  return terbaik;
}

/** Planet ada di tengah: bintang tidak boleh diletakkan di atasnya. */
export function geserDariPlanet(x: number, y: number) {
  const d = Math.hypot(x, y);
  if (d >= 210) return { x: Math.round(jepit(x, -1000, 1000)), y: Math.round(jepit(y, -1000, 1000)) };
  const a = d < 1 ? -Math.PI / 2 : Math.atan2(y, x);
  return { x: Math.round(Math.cos(a) * 210), y: Math.round(Math.sin(a) * 210) };
}

/** Tempat rasi ditentukan bijinya sendiri (urutan dibuka), jadi tidak berpindah saat rasi baru datang. */
export function titikDunia(r: Rasi, i: number): { x: number; y: number }[] {
  const [cx, cy] = TEMPAT[i % TEMPAT.length];
  const s = 175;
  return bentukDari(r.bentuk).titik.map(([x, y]) => ({ x: Math.round(cx + x * s), y: Math.round(cy + y * s) }));
}
/** Rasi diurutkan dari yang paling lama supaya indeks tempatnya tetap. */
export const urutRasi = (rasi: Rasi[]) => [...rasi].sort((a, b) => Date.parse(a.dibuat) - Date.parse(b.dibuat));

export const warnaAcak = (s: string) => hashString(s) % RASA_DIMS.length;

// ── aturan main ──────────────────────────────────────────────────────

export interface Aku {
  handle: string;
  host: boolean;
  now: number;
}

/** Alasan sebuah aksi tidak boleh, atau null bila boleh. */
export function alasanTolak(l: Langit, a: Aksi, aku: Aku): string | null {
  const b = "bintang" in a ? l.bintang.find((x) => x.id === a.bintang) : undefined;
  if ("bintang" in a && !b) return "Bintang ini sudah tidak ada.";
  switch (a.aksi) {
    case "nyala":
      if (bintangHariIni(l, aku.handle, aku.now)) return "Bintangmu hari ini sudah menyala. Besok lagi, ya.";
      if (!a.kalimat.trim() && !a.karya) return "Tulis satu kalimat dulu.";
      if (a.jenis === "sinyal" && a.kalimat.trim().length < 8) return "Jelaskan sedikit bantuan apa yang kamu butuhkan.";
      return null;
    case "padam":
      if (b!.otomatis) return "Bintang karya mengikuti karyanya.";
      return b!.handle === aku.handle || aku.host ? null : "Hanya pemilik atau host yang bisa memadamkan bintang ini.";
    case "sinar":
      return b!.otomatis ? "Beri apresiasi langsung di karyanya." : b!.handle === aku.handle ? "Bintangmu disinari oleh orang lain." : null;
    case "terjawab":
      return b!.jenis === "sinyal" && b!.handle === aku.handle ? null : "Hanya pengirim sinyal yang bisa menandainya selesai.";
    case "rasi-buka":
      if (rasiBerjalan(l)) return "Masih ada rasi yang berjalan. Selesaikan dulu bersama-sama.";
      return a.judul.trim() ? null : "Beri nama rasinya.";
    case "rasi-isi": {
      const r = l.rasi.find((x) => x.id === a.rasi);
      if (!r || r.selesai) return "Rasi ini sudah selesai.";
      if (a.urut !== r.titik.length) return "Titik ini baru saja diisi orang lain. Lihat dulu lanjutannya.";
      if (r.titik.length && r.titik[r.titik.length - 1].handle === aku.handle) return "Titik terakhir milikmu. Tunggu satu orang menjawabnya.";
      return a.kalimat.trim() || a.karya ? null : "Tulis satu kalimat dulu.";
    }
    case "rasi-tutup": {
      const r = l.rasi.find((x) => x.id === a.rasi);
      if (!r || r.selesai) return "Rasi ini sudah selesai.";
      return aku.host || r.pembuka === aku.handle ? null : "Hanya host atau pembukanya yang bisa menutup rasi.";
    }
  }
}

/** Langit setelah sebuah aksi. `id` untuk benda baru (dari server, atau sementara di klien). */
export function terapkan(l: Langit, a: Aksi, aku: Pick<Aku, "handle" | "now">, id: string): Langit {
  const iso = new Date(aku.now).toISOString();
  const cahaya = (n: number): Pekan => ({ ...l.pekan, cahaya: Math.max(0, l.pekan.cahaya + n) });
  const ubah = (bid: string, f: (b: Bintang) => Bintang) => l.bintang.map((b) => (b.id === bid ? f(b) : b));
  switch (a.aksi) {
    case "nyala":
      return { ...l, pekan: cahaya(1), bintang: [{ id, handle: aku.handle, dibuat: iso, hari: hariWib(aku.now), jenis: a.jenis === "sinyal" ? "sinyal" : a.karya ? "karya" : "kabar", kalimat: a.kalimat.trim(), karya: a.karya, ...geserDariPlanet(a.x, a.y), warna: a.warna, sinar: 0, bantu: [] }, ...l.bintang] };
    case "padam":
      return { ...l, bintang: l.bintang.filter((b) => b.id !== a.bintang) };
    case "sinar":
      return { ...l, pekan: cahaya(a.on ? 1 : -1), bintang: ubah(a.bintang, (b) => ({ ...b, sinar: Math.max(0, b.sinar + (a.on ? 1 : -1)), bantu: a.on && a.bantu ? [...new Set([...b.bantu, aku.handle])] : a.on ? b.bantu : b.bantu.filter((h) => h !== aku.handle) })) };
    case "terjawab":
      return { ...l, bintang: ubah(a.bintang, (b) => ({ ...b, terjawab: true })) };
    case "rasi-buka":
      return { ...l, rasi: [...l.rasi, { id, bentuk: a.bentuk, judul: a.judul.trim(), ajakan: a.ajakan.trim(), jumlah: bentukDari(a.bentuk).titik.length, pembuka: aku.handle, dibuat: iso, titik: [] }] };
    case "rasi-isi":
      return {
        ...l,
        pekan: cahaya(1),
        rasi: l.rasi.map((r) => {
          if (r.id !== a.rasi) return r;
          const titik = [...r.titik, { urut: a.urut, handle: aku.handle, kalimat: a.kalimat.trim(), karya: a.karya, dibuat: iso }];
          return { ...r, titik, selesai: titik.length >= r.jumlah ? iso : undefined };
        }),
      };
    case "rasi-tutup":
      return { ...l, rasi: l.rasi.filter((r) => r.id !== a.rasi) };
  }
}

export function idAcak(awalan: "b" | "r") {
  const alphabet = "abcdefghijklmnopqrstuvwxyz234567";
  return `${awalan}_${Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => alphabet[b & 31]).join("")}`;
}
