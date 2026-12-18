/**
 * @handle Zavora, mengikuti cara Meta (Instagram) dan YouTube:
 *
 *  - Identitas permanen akun adalah `users.id` (uuid). Semua relasi (ikuti,
 *    karya, anggota Ruang) memakai uuid, jadi mengganti @ tidak memutus apa pun.
 *  - @ adalah alias publik yang unik tanpa memandang huruf besar/kecil:
 *    3–30 karakter, huruf kecil, angka, titik, garis bawah; tidak diawali
 *    atau diakhiri titik/garis bawah, tanpa titik berurutan.
 *  - Boleh diganti 2 kali per 14 hari. Handle lama ditahan 14 hari untuk
 *    pemiliknya (bisa diambil kembali, tautan lama dialihkan), lalu dilepas.
 *
 * Modul ini dipakai klien (cek langsung saat mengetik) dan server.
 */

export const HANDLE_MIN = 3;
export const HANDLE_MAX = 30;
export const HANDLE_HOLD_DAYS = 14;
export const HANDLE_CHANGES_PER_WINDOW = 2;

const SHAPE = /^[a-z0-9][a-z0-9._]{1,28}[a-z0-9]$/;

/**
 * Nama rute, merek, dan peran resmi. `zavora.id/@galaksi` tidak boleh
 * terlihat seperti halaman resmi, dan `@admin` tidak boleh dipakai menipu.
 */
const RESERVED = new Set([
  // rute & segmen aplikasi
  "api", "u", "k", "id", "beranda", "jelajah", "galaksi", "ruang", "crew", "jam", "belajar", "peluang", "buat", "kenalan",
  "imersif", "studio", "studio-hours", "tentang", "piagam-ai", "pengaturan", "masuk", "keluar", "daftar", "login", "logout",
  "signup", "register", "settings", "explore", "search", "cari", "notifikasi", "pesan", "inbox", "trends", "planet", "tautan",
  "links", "media", "static", "assets", "public", "_next", "well-known", "robots", "sitemap", "favicon",
  // merek & peran
  "zavora", "zavora.id", "zavoraid", "zavai", "avagenc", "official", "resmi", "admin", "administrator", "root", "system",
  "sistem", "support", "bantuan", "help", "moderator", "mod", "staff", "tim", "team", "security", "keamanan", "abuse",
  "privacy", "privasi", "legal", "billing", "pembayaran", "noreply", "no-reply", "postmaster", "webmaster", "null", "undefined",
]);

export type HandleProblem = "short" | "long" | "chars" | "edge" | "dots" | "reserved";

/** Ubah masukan bebas ("@Raka.Pratama ") menjadi bentuk kanonik. */
export function normalizeHandle(raw: string) {
  return raw.trim().replace(/^@+/, "").toLowerCase();
}

/** Masalah bentuk handle (tanpa cek ketersediaan), atau null bila sah. */
export function handleProblem(raw: string): HandleProblem | null {
  const h = normalizeHandle(raw);
  if (h.length < HANDLE_MIN) return "short";
  if (h.length > HANDLE_MAX) return "long";
  if (!/^[a-z0-9._]+$/.test(h)) return "chars";
  if (!SHAPE.test(h)) return "edge";
  if (h.includes("..")) return "dots";
  if (isReservedHandle(h)) return "reserved";
  return null;
}

export function isReservedHandle(h: string) {
  const n = normalizeHandle(h);
  // "zavora_official", "admin.zavora" juga tertutup.
  return RESERVED.has(n) || /(^|[._])(zavora|admin|official|resmi)([._]|$)/.test(n);
}

export const HANDLE_MESSAGE: Record<HandleProblem | "taken" | "held" | "limit" | "same", string> = {
  short: `Minimal ${HANDLE_MIN} karakter.`,
  long: `Maksimal ${HANDLE_MAX} karakter.`,
  chars: "Hanya huruf kecil, angka, titik, dan garis bawah.",
  edge: "Tidak boleh diawali atau diakhiri titik atau garis bawah.",
  dots: "Tidak boleh ada dua titik berurutan.",
  reserved: "Nama ini dipakai Zavora dan tidak tersedia.",
  taken: "Sudah dipakai orang lain.",
  held: "Baru saja dilepas pemiliknya dan masih ditahan. Coba lagi nanti.",
  limit: `@ hanya bisa diganti ${HANDLE_CHANGES_PER_WINDOW} kali dalam ${HANDLE_HOLD_DAYS} hari.`,
  same: "Itu @-mu sekarang.",
};

/** Saran saat handle sudah dipakai: varian pendek yang masih terbaca. */
export function suggestHandles(raw: string, taken: (h: string) => boolean, n = 3) {
  const base = normalizeHandle(raw).replace(/[^a-z0-9._]/g, "").replace(/\.{2,}/g, ".").replace(/^[._]+|[._]+$/g, "").slice(0, 24) || "kreator";
  const out: string[] = [];
  const candidates = [`${base}.id`, `${base}.karya`, `${base}.studio`, ...Array.from({ length: 12 }, (_, i) => `${base}${i + 2}`)];
  for (const h of candidates) {
    if (!handleProblem(h) && !taken(h)) out.push(h);
    if (out.length >= n) break;
  }
  return out;
}
