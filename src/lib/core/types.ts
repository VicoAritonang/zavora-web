/**
 * Model domain Zavora (plan/03, plan/07 §4, plan/15 §9).
 * Satu sumber kebenaran untuk feed, detail, Zavai, dan dunia 3D.
 */

export type Craft =
  | "ilustrasi"
  | "komik"
  | "musik"
  | "tulisan"
  | "foto"
  | "film"
  | "tech"
  | "game"
  | "3d"
  | "desain"
  | "kriya"
  | "performa"
  | "arsitektur";

/** Wajah format di feed (plan/15 §3). */
export type KaryaFormat =
  | "kanvas"
  | "panel"
  | "cetak"
  | "gelombang"
  | "layar"
  | "halaman"
  | "repo"
  | "cartridge"
  | "alas"
  | "studi-kasus"
  | "lookbook"
  | "panggung"
  | "buku"
  | "dunia"
  | "situs";

/** Spektrum Rasa: kosakata estetika bersama lintas media (plan/12 §3.1). */
export const RASA_DIMS = [
  "melankolis",
  "hangat",
  "tenang",
  "riuh",
  "nostalgia",
  "urban",
  "organik",
  "futuristik",
  "lembut",
  "tegang",
  "sunyi",
  "ceria",
] as const;
export type RasaDim = (typeof RASA_DIMS)[number];
export type RasaVector = Record<RasaDim, number>;

export type Status =
  | "buka-komisi"
  | "cari-crew"
  | "mau-belajar"
  | "bisa-mengajar"
  | "sedang-fokus";

export interface Signal {
  minggu: number; // minggu berturut berkarya
  kritikBerguna: number;
  proyekRilis: number;
  mengajar?: number;
  jam?: number;
  host?: string;
}

/** Profil kreator di platform lain. Zavora bukan satu-satunya tempat mereka berkarya. */
export type SocialPlatform =
  | "spotify"
  | "applemusic"
  | "soundcloud"
  | "bandcamp"
  | "youtube"
  | "tiktok"
  | "twitch"
  | "instagram"
  | "facebook"
  | "x"
  | "threads"
  | "linkedin"
  | "behance"
  | "dribbble"
  | "pinterest"
  | "github"
  | "karyakarsa"
  | "saweria"
  | "trakteer"
  | "website";
export type SocialLinks = Partial<Record<SocialPlatform, string>>;

export interface Creator {
  handle: string;
  name: string;
  crafts: Craft[];
  city: string;
  bio: string;
  statuses: Status[];
  signal: Signal;
  /** hue 0–360 untuk avatar elips default */
  hue: number;
  joined: string;
  isNew?: boolean;
  tools: string[];
  followers: number;
  role?: string;
  links?: SocialLinks;
  /** foto profil (mis. dari Google); tanpa ini avatar memakai simbol bertint */
  avatar?: string;
}

export type ArtScene =
  | "rain-city"
  | "mountains"
  | "portrait"
  | "blobs"
  | "bauhaus"
  | "sea"
  | "botanic"
  | "kawung"
  | "street"
  | "cat"
  | "dusk-field"
  | "night-window"
  | "pixel"
  | "house";

export interface ArtSpec {
  scene: ArtScene;
  seed: number;
  /** rasio lebar/tinggi asli karya (tidak pernah di-crop) */
  ratio: number;
}

export interface AudioMeta {
  bpm: number;
  key: string;
  durationSec: number;
  /** pola akor (indeks progresi di synth) */
  progression: number;
  timbre: "lofi" | "ambient" | "keroncong" | "synth" | "acoustic";
  stems?: string[];
  /** rekaman sungguhan; tanpa ini lagu dimainkan oleh mesin prosedural */
  src?: string;
}

export interface TextMeta {
  kind: "cerpen" | "puisi" | "esai";
  readMinutes: number;
  body: string[];
  series?: { bab: number; total: number };
}

export interface CodeMeta {
  repo: string;
  stack: string[];
  languages: { name: string; pct: number }[];
  snippet: string;
  live: boolean;
  license: string;
  activity: string;
}

export interface GameMeta {
  controls: string;
  platforms: string[];
  jamLabel?: string;
}

export interface PhotoMeta {
  camera: string;
  lens: string;
  aperture: string;
  shutter: string;
  iso: number;
  series?: number;
}

export interface ModelMeta {
  poly: string;
  tools: string[];
  shape: "karakter" | "vas" | "kursi";
}

export interface BookMeta {
  pages: number;
  chapters: { title: string; start: number }[];
  direction: "ltr" | "rtl";
  cover: "hardcover" | "softcover" | "zine";
}

export interface DuniaMeta {
  rooms: number;
  area: number;
  location: string;
  manifestId: string;
}

export interface VideoMeta {
  duration: string;
  aspect: "2.39" | "16:9" | "9:16";
  chapters: number[];
}

/** Karya yang hidup di web sendiri: pratinjau di Zavora, tautan ke aslinya. */
export interface SiteMeta {
  url: string;
  host: string;
  /** situs mengizinkan dibuka di iframe */
  embed: boolean;
}

export interface MediaCredit {
  author: string;
  license: string;
  /** nama berkas Wikimedia Commons, atau "threejs" */
  source: string;
}

/**
 * Aset nyata sebuah karya. Seed: /mock/{id}-{480|1280}.webp.
 * Unggahan: `src` berisi URL turunan yang dilayani /api/media (bukan original).
 */
export interface KaryaMedia {
  img: boolean;
  /** hanya ukuran 480 (sampul kecil) */
  small?: boolean;
  video?: string;
  credit?: MediaCredit;
  /** md = 960 px (unggahan lewat pipeline S3 → Lambda) */
  src?: { thumb: string; display: string; md?: string; audio?: string };
  /** playlist HLS bertanda tangan (musik/video hasil Lambda) */
  hls?: string;
  alt?: string;
}

/** Pilihan kreator untuk melindungi karyanya (lihat docs/PERLINDUNGAN-KONTEN.md). */
export interface Protection {
  /** tanda air handle di tampilan penuh */
  watermark: boolean;
  /** izinkan unduh resolusi tampilan */
  allowDownload: boolean;
  /** izinkan dipakai untuk melatih AI (default tidak) */
  aiTraining: boolean;
}

export interface CaseMeta {
  problem: string;
  solution: string;
  result: string;
}

export interface CraftMeta {
  origin: string;
  technique: string;
  duration: string;
}

export interface JejakStep {
  label: string;
  note: string;
  /** progres 0..1 dipakai untuk merender versi WIP dari karya generatif */
  stage: number;
  when: string;
}

export interface Critique {
  author: string;
  worked: string;
  improve: string;
  suggestion: string;
  useful: boolean;
  when: string;
  anchor?: { x: number; y: number } | { ms: number };
}

export interface Comment {
  author: string;
  body: string;
  when: string;
  atMs?: number;
  replies?: Comment[];
}

export interface Karya {
  id: string;
  slug: string;
  title: string;
  format: KaryaFormat;
  craft: Craft;
  sub: string;
  owner: string;
  credits?: { handle: string; role: string }[];
  hoursAgo: number;
  ruang?: string;
  jam?: string;
  description: string;
  tools: string[];
  tags: string[];
  rasa: RasaVector;
  palette: string[];
  art: ArtSpec;
  wantsCritique?: boolean;
  critiqueFocus?: string[];
  aiLabel: "none" | "assisted";
  appreciations: number;
  critiques: Critique[];
  comments: Comment[];
  jejak?: JejakStep[];
  isFirst?: boolean;
  audio?: AudioMeta;
  text?: TextMeta;
  code?: CodeMeta;
  game?: GameMeta;
  photo?: PhotoMeta;
  model?: ModelMeta;
  book?: BookMeta;
  dunia?: DuniaMeta;
  video?: VideoMeta;
  caseStudy?: CaseMeta;
  kriya?: CraftMeta;
  site?: SiteMeta;
  media?: KaryaMedia;
  protection?: Protection;
}

export interface Thread {
  id: string;
  type: "Pertanyaan" | "Show & Tell" | "Diskusi" | "Pengumuman" | "Sambutan";
  title: string;
  author: string;
  replies: number;
  lastActive: string;
  pinned?: boolean;
  excerpt: string;
}

export interface Ruang {
  slug: string;
  name: string;
  description: string;
  crafts: Craft[];
  city?: string;
  hosts: string[];
  members: number;
  activeThisWeek: number;
  rules: string[];
  threads: Thread[];
  hue: number;
}

export interface RoleSlot {
  id: string;
  title: string;
  crafts: Craft[];
  skills: string[];
  commitment: string;
  beginnerFriendly: boolean;
  filledBy?: string;
}

/** Kartu kreator yang sampai di meja ketua Crew. */
export interface Pelamar {
  handle: string;
  /** id slot peran */
  role: string;
  pitch: string;
  /** cara menghubungi, mis. "DM Zavora", "Email" */
  kanal: string;
  /** jam luang per minggu */
  jam: string;
  when: string;
}

export interface Crew {
  slug: string;
  title: string;
  goal: string;
  owner: string;
  status: "Merekrut" | "Berjalan" | "Rilis";
  nature: "Hobi" | "Portfolio" | "Berbayar" | "Jam";
  deadline: string;
  crafts: Craft[];
  roles: RoleSlot[];
  log: { when: string; text: string }[];
  followers: number;
  /** kartu yang menunggu di meja ketua */
  applicants?: Pelamar[];
}

/** Suasana Trend bulanan: menentukan efek, palet, dan piala. */
export type TrendVibe = "merdeka" | "gugur" | "seram" | "hujan" | "salju" | "kembang-api";

/** Trend (dulu Jam): satu tema tiap bulan. */
export interface Jam {
  slug: string;
  number: number;
  theme: string;
  /** 0 = Januari */
  month: number;
  year: number;
  vibe: TrendVibe;
  brief: string;
  /** sisa jam sampai fase berikutnya: tutup (berlangsung) atau buka (segera) */
  endsInHours: number;
  entries: number;
  crafts: number;
  status: "segera" | "berlangsung" | "voting" | "selesai";
  sponsor?: string;
  prize?: string;
}

export interface LearnRequest {
  id: string;
  title: string;
  author: string;
  level: "Pemula" | "Menengah" | "Lanjut";
  format: string;
  meToo: number;
  answers: number;
  craft: Craft;
  when: string;
}

export interface Sesi {
  id: string;
  title: string;
  mentor: string;
  date: string;
  day: string;
  month: string;
  time: string;
  seats: number;
  taken: number;
  price: string;
}

export interface Peluang {
  id: string;
  title: string;
  org: string;
  type: "Kerja" | "Freelance" | "Komisi" | "Open Call" | "Kolaborasi berbayar";
  fee: string;
  deadline: string;
  location: string;
  crafts: Craft[];
  stages: ("Lihat Lebih Dalam" | "Challenge" | "Trial" | "Kerja Bareng")[];
  challenge: string;
  description: string;
  applicants: number;
  blindReview: boolean;
}

/** Feed polimorfik (plan/15 §9): union diskriminan. */
export type FeedItem =
  | { kind: "karya"; karya: Karya }
  | { kind: "tunas"; karya: Karya }
  | { kind: "jejak"; karya: Karya }
  | { kind: "catatan"; author: string; body: string; ruang: string; when: string; id: string }
  | { kind: "crew"; crew: Crew }
  | { kind: "jam"; jam: Jam }
  | { kind: "belajar"; request: LearnRequest }
  | { kind: "peluang"; peluang: Peluang }
  | { kind: "sesi"; sesi: Sesi }
  | { kind: "rak"; id: string; title: string; curator: string; karya: Karya[]; followers: number }
  | { kind: "persilangan"; a: Karya; b: Karya; alasan: string[]; score: number }
  | { kind: "penutup" };
