# Zavora — showcase web

Implementasi front-end Zavora berdasarkan rencana di [`/plan`](../../plan/README.md), mengikuti strategi showcase solo (plan/14): **satu jalur emas yang sungguhan + empat momen wow**, dengan detail Quiet Precision.

## Menjalankan

```bash
pnpm install
pnpm dev                # http://localhost:3000
```

Opsional, untuk Jev dengan LLM (tanpa kunci, Jev memakai jalur cepat lokal + fallback pencarian):

```bash
# .env.local
OPENROUTER_API_KEY=...
JEV_MODEL_FAST=openai/gpt-4o-mini
JEV_MODEL_FALLBACK=...
```

## Jalur demo (± 10 menit, plan/14 §5)

1. `/` — Logo Hidup (shader GLSL, mendekat → bersilangan → mengendap). Geser **Mood Pad**: karya menyusun ulang, lagu paling cocok diputar.
2. `/k/k-gadis-payung` — panel **Titik Silang** dengan alasan, **Lensa** (peta nilai, siluet, flip, komposisi), kritik terstruktur dengan asisten yang menyorot kata kabur.
3. Tekan **Apresiasi** sebagai tamu → soft-gate → onboarding 4 langkah → kembali ke karya, apresiasi terkirim otomatis.
4. `/galaksi` — komunitas sebagai rasi bintang berdasarkan rasa; klik bintang untuk terbang.
5. `/imersif/buku/b-kos-angker` — tarik sudut halaman; mode spread/tunggal/vertikal; komentar per halaman.
6. `/imersif/dunia/rumah-dago` — Zavora Adventure: geser jam ke 16.00, mode Dollhouse/Denah/Tur, pin kritik di dinding.
7. **Ctrl+K** → “aku mau lihat-lihat rumah”, lalu di dalam rumah: “bawa aku ke dapur, jam 5 sore”, lalu “bawa aku ke kolam renang” (Jev menolak: ruangan tidak ada di manifest).
8. `/buat` — unggah gambar/audio sungguhan: Vektor Rasa dihitung di browser, lalu **Sambutan Pintar** memilih 3 manusia untuk menyapa.

`/tentang` merangkum apa yang nyata, apa yang disimulasikan, dan apa yang sengaja belum dibangun.

## Deploy ke Cloudflare Workers (OpenNext)

Konfigurasi sudah ada di repo: `wrangler.jsonc` (worker `avagenc-zavora`) dan `open-next.config.ts`. Karena semua halaman diprerender, cache dibaca dari static assets, jadi tidak perlu R2 atau KV.

Pengaturan **Workers Builds** (Settings → Build):

| Kolom | Nilai |
|-------|-------|
| Build command | `pnpm run cf:build` |
| Deploy command | `pnpm run cf:deploy` |
| Root directory | `/` (root repo ini) |

Bawaan Cloudflare (`pnpm run build` + `npx wrangler deploy`) juga jalan. Di Workers Builds (`WORKERS_CI=1`), `pnpm run build` menjalankan `opennextjs-cloudflare build` lewat `scripts/build.mjs`. Lokal, `pnpm build` tetap `next build` biasa. `wrangler deploy` mendeteksi OpenNext lalu mendelegasikan ke `opennextjs-cloudflare deploy`. Langkah deploy itu wajib karena menyalin 85 halaman prerender ke cache static assets. Tanpanya setiap halaman dirender ulang per request dan log penuh error `Failed to set to read-only cache`.

Kalau build gagal dengan `Could not find compiled Open Next config`, berarti langkah build hanya menjalankan `next build` dan `.open-next/` belum dibuat.

`pnpm-workspace.yaml` mengizinkan build script `esbuild` dan `workerd`. Tanpa izin itu pnpm 12 gagal dengan `ERR_PNPM_IGNORED_BUILDS`.

Opsional, AI: `npx wrangler secret put OPENROUTER_API_KEY` (Jev) dan `npx wrangler secret put OPENAI_API_KEY` (Asisten Kritik). Tanpa kunci, Jev memakai jalur cepat lokal dan penanda kalimat kabur tetap berjalan di perangkat. Model bisa diganti lewat `JEV_MODEL_FAST`, `JEV_MODEL_FALLBACK`, dan `OPENAI_MODEL`.

Catatan lokal: Next.js tidak menimpa variabel yang sudah ada di environment. Kalau `OPENAI_API_KEY` juga diset di level sistem, nilai di `.env` diabaikan.

Catatan Windows: `opennextjs-cloudflare build` membutuhkan izin symlink. Jalankan di WSL, atau aktifkan Developer Mode. Build di Cloudflare berjalan di Linux, jadi tidak terdampak.

## Struktur

```
src/
  app/                 rute (App Router) — semua rute dinamis memakai generateStaticParams
  components/
    art/               karya generatif SVG (Artwork, Comic) — tanpa gambar stok
    brand/             simbol, wordmark, orb cahaya
    feed/              feed polimorfik: 14 wajah format + kartu komunitas
    shell/, ui/        app shell, primitif design system
  features/
    jev/               registry aksi Zod, parser jalur cepat, executor, JevLayer, JevLoader
    dunia/             manifest ZEM, model rumah, simulasi matahari, Adventure
    buku/, galaksi/, three/, landing/, composer/, onboarding/, ...
  lib/
    core/              domain: tipe, Spektrum Rasa, komposisi feed + ritme
    data/              seed showcase
    stores/            sesi, intent preservation, UI, pemutar audio
    audio/             mesin musik prosedural WebAudio
e2e/                   tes jalur emas, anggaran JS, screenshot (Playwright)
```

## Keputusan arsitektur (ADR singkat)

| # | Keputusan | Alasan |
|---|-----------|--------|
| 001 | Karya dirender generatif (SVG deterministik dari seed + palet) | Tidak memakai karya orang tanpa izin (plan/14 §3); identik di server & klien; bisa diproses Lensa lewat filter SVG |
| 002 | Musik prosedural WebAudio | Setiap karya Gelombang benar-benar bisa diputar tanpa file; antarmuka sama dengan pemutar HLS produksi (play/seek/stem) |
| 003 | `cacheComponents` dimatikan | Data statis + `generateStaticParams` sudah prerender penuh; navigasi berbasis Activity membuat kanvas WebGL & audio tetap hidup di rute tersembunyi |
| 004 | Aturan React Compiler `immutability/refs/purity` dimatikan khusus folder 3D | Mutasi objek Three di `useFrame` idiomatik untuk R3F |
| 005 | Jev dan Logo 3D sebagai progressive enhancement | Zod + Three.js tidak masuk JS awal; dimuat saat idle atau saat dipanggil, permintaan yang datang lebih awal diantrikan |
| 006 | Schema Jev dibangun dari manifest saat request | `roomId` adalah `z.enum` ruangan yang ada, jadi model secara struktural tidak bisa mengarang ruangan; aksi menulis selalu draf |
| 007 | Gerak di Dunia memakai `dt` asli dengan sub-step 40 ms | Kecepatan berjalan tidak bergantung frame rate (terukur tetap sampai di 2,5 fps) dan tabrakan tetap akurat |
| 008 | Semua pengalaman 3D punya padanan 2D (`WebGLGate`) | Perangkat tanpa WebGL tidak mengunduh bundel 3D; Galaksi jadi kelompok rasi, rumah jadi denah + catatan arsitek. Dunia juga menurunkan tier kualitas bila FPS < 24 selama 3 detik; Logo Hidup berhenti merender saat tidak terlihat |

## Pengujian (non-AI, mock data)

Suite utama sengaja **tidak menyentuh AI**: Jev, Titik Silang, dan analisis Rasa tidak diuji di sini. Fixture menggagalkan tes bila ada request ke `/api/jev`, dan server tes dijalankan tanpa `OPENROUTER_API_KEY`.

```bash
pnpm test            # unit (Vitest): ritme feed, navigasi antar-ruangan, matahari, sesi & niat — 56 tes
pnpm test:e2e        # E2E (Playwright): build produksi di :3300 lalu 93 tes
pnpm typecheck && pnpm lint
```

| Lapisan | Isi | Mock data |
|---------|-----|-----------|
| Unit (`src/**/*.test.ts`) | aturan ritme feed, feed punya akhir, graf pintu rumah, posisi matahari Bandung, soft-gate & eksekusi niat, format angka | `src/test/mocks.ts` (pabrik karya/feed), storage di memori |
| E2E `desktop` | 19 halaman, landing, soft-gate → onboarding, beranda, detail karya & kritik, audio, Jelajah, Ruang/Crew/Jam/Belajar/Peluang, composer (unggah PNG buatan), Buku, tema, Studio Hours, fallback tanpa WebGL | `e2e/mock-data.ts` (sesi login palsu, PNG valid buatan sendiri) |
| E2E `mobile` | bottom bar, tanpa scroll horizontal, fallback di HP | sama |
| E2E `3d` | engine Dunia (matahari, Dollhouse/Denah, varian, berjalan ke ruangan, pin kritik), Alas 3D | sama |

Project `desktop` & `mobile` berjalan dengan WebGL dimatikan (`--disable-3d-apis`), jadi sekaligus menguji padanan 2D. Project `3d` memakai SwiftShader (WebGL di CPU) dan berjalan sendirian setelah yang lain selesai: proses GPU SwiftShader terbukti bisa macet di bawah beban paralel dan menyeret halaman lain.

Tes yang melibatkan AI ada terpisah: `pnpm test:e2e:ai` (jalur emas dengan Jev).

### Anggaran JS

```bash
pnpm build && pnpm start -p 3200
BASE=http://localhost:3200 pnpm test:budget
```

Hasil terakhir (Chromium headless, build produksi):

| Halaman | JS awal (terkompresi) | Dimuat saat idle |
|---------|----------------------|------------------|
| `/` | 261 KB | 384 KB (Three.js + Logo Hidup, Jev) |
| `/beranda` | 254 KB | 247 KB (Jev + prefetch rute) |

**Celah yang diketahui:** target plan/06 §13 adalah < 170 KB untuk JS awal landing. Baseline React 19 + Next 16 sendiri ±120 KB. Langkah berikut: `LazyMotion` + `m` (≈ −30 KB) dan memindahkan kartu berbasis data ke Server Components (≈ −30 KB).

## Yang disimulasikan

Data seed (bukan unggahan Founding Creators), login di klien (antarmuka store sama dengan Supabase Auth), model AI berat (SigLIP/CLAP diganti vektor tersimpan + analisis sinyal di browser), dan pipeline import 3D (rumah dibangun dari manifest). Pembayaran, DM, moderasi penuh, dan i18n sengaja belum dibangun.
