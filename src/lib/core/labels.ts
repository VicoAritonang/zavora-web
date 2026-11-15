import type { Craft, KaryaFormat, Status } from "./types";

export const CRAFT_LABEL: Record<Craft, string> = {
  ilustrasi: "Ilustrasi",
  komik: "Komik",
  musik: "Musik",
  tulisan: "Tulisan",
  foto: "Fotografi",
  film: "Film",
  tech: "Teknologi",
  game: "Game",
  "3d": "3D",
  desain: "Desain",
  kriya: "Kriya",
  performa: "Performa",
  arsitektur: "Arsitektur",
};

/** Chip "Aku suka" di landing dan onboarding. */
export const CRAFT_CHIPS: { id: Craft; label: string }[] = [
  { id: "ilustrasi", label: "Ilustrasi" },
  { id: "musik", label: "Musik" },
  { id: "game", label: "Game" },
  { id: "desain", label: "Desain" },
  { id: "foto", label: "Foto" },
  { id: "tulisan", label: "Tulisan" },
  { id: "komik", label: "Komik" },
  { id: "arsitektur", label: "Arsitektur" },
  { id: "film", label: "Film" },
  { id: "tech", label: "Teknologi" },
  { id: "3d", label: "3D" },
  { id: "kriya", label: "Kriya" },
  { id: "performa", label: "Performa" },
];

export const FORMAT_LABEL: Record<KaryaFormat, string> = {
  kanvas: "Kanvas",
  panel: "Panel",
  cetak: "Cetak",
  gelombang: "Gelombang",
  layar: "Layar",
  halaman: "Halaman",
  repo: "Repo",
  cartridge: "Cartridge",
  alas: "Alas",
  "studi-kasus": "Studi kasus",
  lookbook: "Lookbook",
  panggung: "Panggung",
  buku: "Buku",
  dunia: "Dunia",
  situs: "Web",
};

export const STATUS_LABEL: Record<Status, string> = {
  "buka-komisi": "Buka Komisi",
  "cari-crew": "Cari Crew",
  "mau-belajar": "Mau Belajar",
  "bisa-mengajar": "Bisa Mengajar",
  "sedang-fokus": "Sedang Fokus",
};

export function timeAgo(hours: number) {
  if (hours < 1) return `${Math.max(1, Math.round(hours * 60))} mnt`;
  if (hours < 24) return `${Math.round(hours)} j`;
  const d = Math.round(hours / 24);
  if (d < 7) return `${d} h`;
  return `${Math.round(d / 7)} mgg`;
}

export function formatDuration(sec: number) {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function formatCount(n: number) {
  return new Intl.NumberFormat("id-ID").format(n);
}

export const MONTHS = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];
