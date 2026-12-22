import { ruang as semuaRuang } from "@/lib/data/community";
import { DEMO_HANDLE } from "@/lib/data/creators";
import { karya } from "@/lib/data/karya";
import type { Ruang } from "@/lib/core/types";
import { seedMembers, seedPlanetsOfRuang } from "@/lib/galaksi/seed";
import type { GalaxyThemeId, PlanetLook } from "@/lib/galaksi/types";
import { hashString, rng } from "@/lib/utils";
import { hariWib, letakSpiral, targetPekan, warnaAcak } from "./aturan";
import { bentukDari } from "./bentuk";
import type { Bintang, Langit, LangitMeta, Rasi } from "./types";

/**
 * Langit contoh untuk mode tanpa database (showcase, tes). Di produksi isinya
 * dari tabel `bintang` dan `rasi`: kegiatan contoh tidak pernah disuntikkan
 * ke sana, hanya identitas langit (nama, planet) yang memakai nilai bawaan ini.
 */

const LOOK: PlanetLook = { style: 0, colors: ["#2a1240", "#e58a4e", "#ffd49a"], atmo: "#ff9f6b", ring: "none" };

/** Nilai bawaan langit sebuah Ruang yang belum ditata host: mengikuti planet pertamanya. */
export function langitBawaan(r: Pick<Ruang, "slug" | "name" | "description" | "hue" | "members">): LangitMeta {
  const p = seedPlanetsOfRuang(r.slug)[0];
  return {
    ruang: r.slug,
    ruangNama: r.name,
    hue: r.hue,
    anggota: r.members,
    nama: p?.name ?? r.name,
    kalimat: p?.line ?? r.description.slice(0, 140),
    tema: (p?.galaxy as GalaxyThemeId) ?? "kamar-hangat",
    look: p?.look ?? LOOK,
    sematan: p?.showcase.slice(0, 4) ?? [],
  };
}

const KABAR = [
  "Akhirnya selesai satu halaman hari ini.",
  "Setengah jam menggambar tangan. Masih aneh, tapi mendingan.",
  "Menemukan warna yang dicari sejak Senin.",
  "Hari ini cuma merapikan folder, dan itu juga kemajuan.",
  "Dapat ide dari obrolan di angkot.",
  "Revisi ketiga. Yang ini terasa benar.",
  "Belajar satu trik baru dari thread kemarin.",
  "Istirahat dulu. Besok lanjut lagi.",
  "Kirim draf pertama ke teman, deg-degan.",
  "Hujan dari pagi, cocok buat menyelesaikan detail.",
  "Bikin versi jeleknya dulu, dan ternyata lumayan.",
  "Menghapus separuh, hasilnya lebih kuat.",
];
const SINYAL = ["Butuh satu orang untuk mencoba demo 5 menit malam ini.", "Ada yang bisa cek komposisi sampul ini sebelum besok?", "Cari vokalis untuk satu lagu pendek, suara lembut.", "Punya referensi tekstur kertas lama yang boleh dipakai?", "Butuh mata segar untuk halaman pembuka. Dua menit saja.", "Ada yang pernah mencetak A3 di dekat kampus? Minta saran.", "Macet di warna. Boleh pinjam pendapat kalian?"];
const ESTAFET: [string, string, string][] = [
  ["kucing", "Kucing yang pulang telat", "Sambung ceritanya satu kalimat. Kucing ini baru pulang jam tiga pagi."],
  ["perahu", "Perahu tanpa peta", "Setiap titik satu tempat yang disinggahi. Boleh nyata, boleh karangan."],
  ["gunungan", "Sebelum layar dibuka", "Satu suara, satu bau, atau satu warna dari belakang panggung."],
  ["gitar", "Lagu yang belum ada judulnya", "Satu baris lirik per orang, teruskan rimanya."],
  ["melati", "Halaman belakang nenek", "Satu benda yang kamu ingat, lalu serahkan ke orang berikutnya."],
];
const SAMBUNG = ["Ia membawa seutas benang merah di mulutnya.", "Benang itu menempel di pagar rumah nomor tujuh.", "Di dalamnya, radio masih menyala pelan.", "Lagunya sama dengan yang diputar kakek dulu.", "Seseorang menari sendirian di dapur.", "Lampunya berkedip dua kali, seperti menyapa.", "Lalu hujan turun, dan semua orang membuka jendela.", "Dari jauh terdengar kapal membunyikan peluit.", "Besok pagi pagar itu berubah warna.", "Tidak ada yang bertanya kenapa.", "Kecuali anak kecil yang menemukan benangnya.", "Ia mengikatnya di pergelangan, dan ceritanya mulai lagi."];

const cari = (slug: string) => semuaRuang.find((r) => r.slug === slug);

export function seedLangit(slug: string, now = Date.now(), kosong = false): Langit | null {
  const r = cari(slug);
  if (!r) return null;
  const meta = langitBawaan(r);
  const biji = hashString(slug);
  const acak = rng(biji);
  // akun demo adalah penontonnya sendiri: bintangnya tidak dikarang
  const orang = seedMembers(r).map((a) => a.handle).filter((h) => h !== DEMO_HANDLE);
  const HARI = 86_400_000;
  const id = (awalan: "b" | "r", n: number) => {
    const a = "abcdefghijklmnopqrstuvwxyz234567";
    let h = hashString(`${slug}/${awalan}/${n}`);
    return `${awalan}_${Array.from({ length: 12 }, () => a[(h = Math.imul(h ^ (h >>> 13), 1540483477) >>> 0) & 31]).join("")}`;
  };
  const otomatis: Bintang[] = karya
    .filter((k) => k.ruang === slug || meta.sematan.includes(k.id))
    .slice(0, 14)
    .map((k) => {
      const dibuat = new Date(now - k.hoursAgo * 3_600_000).toISOString();
      return { id: `k:${k.id}`, handle: k.owner, dibuat, hari: hariWib(dibuat), jenis: "karya", kalimat: k.title, karya: k.id, ...letakSpiral(hashString(k.id)), warna: warnaAcak(k.id), sinar: Math.min(40, Math.round(k.appreciations / 12)), bantu: [], otomatis: true, sematan: meta.sematan.includes(k.id) };
    });
  if (kosong || !orang.length) return { ...meta, bintang: otomatis, rasi: [], pekan: { cahaya: 0, target: targetPekan(0), lalu: 0 }, kreator: [], karya: [] };

  const n = 26 + Math.floor(acak() * 26);
  const bintang: Bintang[] = Array.from({ length: n }, (_, i) => {
    const umur = 0.1 + Math.pow(acak(), 1.5) * 42;
    const dibuat = new Date(now - umur * HARI).toISOString();
    return { id: id("b", i), handle: orang[Math.floor(acak() * orang.length)], dibuat, hari: hariWib(dibuat), jenis: "kabar", kalimat: KABAR[Math.floor(acak() * KABAR.length)], ...letakSpiral(biji + i * 131), warna: Math.floor(acak() * 12), sinar: Math.floor(Math.pow(acak(), 2.2) * 16), bantu: [] };
  });
  const s = new Date(now - (3 + acak() * 30) * 3_600_000).toISOString();
  bintang.push({ id: id("b", 900), handle: orang[biji % orang.length], dibuat: s, hari: hariWib(s), jenis: "sinyal", kalimat: SINYAL[biji % SINYAL.length], ...letakSpiral(biji + 77_777), warna: 6, sinar: 2, bantu: [orang[(biji + 1) % orang.length]] });

  const buatRasi = (i: number, umur: number, isi: number | "penuh"): Rasi => {
    const [bentuk, judul, ajakan] = ESTAFET[(biji + i) % ESTAFET.length];
    const jumlah = bentukDari(bentuk).titik.length;
    const banyak = isi === "penuh" ? jumlah : Math.min(jumlah - 2, isi);
    const mulai = now - umur * HARI;
    return {
      id: id("r", i),
      bentuk,
      judul,
      ajakan,
      jumlah,
      pembuka: r.hosts[0],
      dibuat: new Date(mulai).toISOString(),
      selesai: isi === "penuh" ? new Date(mulai + banyak * 0.6 * HARI).toISOString() : undefined,
      titik: Array.from({ length: banyak }, (_, t) => ({ urut: t, handle: orang[(biji + i + t * 3 + (t % 2)) % orang.length], kalimat: SAMBUNG[(t + i * 4) % SAMBUNG.length], dibuat: new Date(mulai + (t + 0.5) * 0.6 * HARI).toISOString() })),
    };
  };
  const rasi = [buatRasi(0, 30, "penuh"), buatRasi(1, 4, 5)];
  const lalu = 14 + Math.floor(acak() * 16);
  return { ...meta, bintang: [...otomatis, ...bintang].sort((a, b) => Date.parse(b.dibuat) - Date.parse(a.dibuat)), rasi, pekan: { cahaya: Math.floor(targetPekan(lalu) * (0.35 + acak() * 0.5)), target: targetPekan(lalu), lalu }, kreator: [], karya: [] };
}

export const seedSemuaLangit = (now = Date.now(), kosong = false) => semuaRuang.map((r) => seedLangit(r.slug, now, kosong)!);
