# Zavora: catatan teknis

Implementasi front-end Zavora berdasarkan rencana di [`/plan`](../../plan/README.md), mengikuti strategi showcase solo (plan/14): **satu jalur emas yang sungguhan + empat momen wow**, dengan detail Quiet Precision.

## Menjalankan

```bash
pnpm install
pnpm dev                # http://localhost:3000
```

Opsional, untuk Zavai dengan LLM (tanpa kunci, Zavai memakai jalur cepat lokal + fallback pencarian):

```bash
# .env.local
OPENROUTER_API_KEY=...
JEV_MODEL_FAST=openai/gpt-4o-mini
JEV_MODEL_FALLBACK=...
```

## Jalur demo (± 10 menit, plan/14 §5)

1. `/`: Logo Hidup (piksel asli logo, mendekat → bersilangan → mengendap). Geser **Mood Pad**: karya menyusun ulang, lagu paling cocok diputar.
2. `/k/k-gadis-payung`: panel **Titik Silang** dengan alasan, **Lensa** (peta nilai, siluet, flip, komposisi), kritik terstruktur dengan asisten yang menyorot kata kabur.
3. Tekan **Apresiasi** sebagai tamu → soft-gate → pilih cara masuk apa saja → langsung menjadi Zavora Demo, apresiasi terkirim otomatis.
4. `/galaksi`: komunitas sebagai rasi bintang berdasarkan rasa; klik bintang untuk terbang.
5. `/imersif/buku/b-kos-angker`: tarik sudut halaman; mode spread/tunggal/vertikal; komentar per halaman.
6. `/imersif/dunia/rumah-dago`: Zavora Adventure: geser jam ke 16.00, mode Dollhouse/Denah/Tur, pin kritik di dinding.
7. **Ctrl+K** → “aku mau lihat-lihat rumah”, lalu di dalam rumah: “bawa aku ke dapur, jam 5 sore”, lalu “bawa aku ke kolam renang” (Zavai menolak: ruangan tidak ada di manifest).
8. `/buat`: unggah gambar/audio sungguhan, Vektor Rasa dihitung di browser, lalu **Sambutan Pintar** memilih 3 manusia untuk menyapa.
9. `/studio-hours`: buka di dua peramban dan lihat keduanya saling muncul. Tekan **Monitor kedua** untuk tampilan gedung di layar lain.
10. `/k/w-endurance`: karya web dengan pratinjau, main langsung di halaman, atau buka situs aslinya.

`/tentang` merangkum apa yang nyata, apa yang disimulasikan, dan apa yang sengaja belum dibangun.

## Deploy ke Cloudflare Workers (OpenNext)

Konfigurasi sudah ada di repo: `wrangler.jsonc` (worker `avagenc-zavora`, entri `worker/index.ts`, Durable Object `StudioRoom`) dan `open-next.config.ts`. Karena semua halaman diprerender, cache dibaca dari static assets, jadi tidak perlu R2 atau KV.

Pengaturan **Workers Builds** (Settings → Build):

| Kolom | Nilai |
|-------|-------|
| Build command | `pnpm run cf:build` |
| Deploy command | `pnpm run cf:deploy` |
| Root directory | `/` (root repo ini) |

Bawaan Cloudflare (`pnpm run build` + `npx wrangler deploy`) juga jalan. Di Workers Builds (`WORKERS_CI=1`), `pnpm run build` menjalankan `opennextjs-cloudflare build` lewat `scripts/build.mjs`. Lokal, `pnpm build` tetap `next build` biasa. `wrangler deploy` mendeteksi OpenNext lalu mendelegasikan ke `opennextjs-cloudflare deploy`. Langkah deploy itu wajib karena menyalin 85 halaman prerender ke cache static assets. Tanpanya setiap halaman dirender ulang per request dan log penuh error `Failed to set to read-only cache`.

Kalau build gagal dengan `Could not find compiled Open Next config`, berarti langkah build hanya menjalankan `next build` dan `.open-next/` belum dibuat.

`pnpm-workspace.yaml` mengizinkan build script `esbuild` dan `workerd`. Tanpa izin itu pnpm 12 gagal dengan `ERR_PNPM_IGNORED_BUILDS`.

Opsional, AI: `npx wrangler secret put OPENROUTER_API_KEY` (Zavai) dan `npx wrangler secret put OPENAI_API_KEY` (Asisten Kritik). Tanpa kunci, Zavai memakai jalur cepat lokal dan penanda kalimat kabur tetap berjalan di perangkat. Model bisa diganti lewat `JEV_MODEL_FAST`, `JEV_MODEL_FALLBACK`, dan `OPENAI_MODEL`.

Catatan lokal: Next.js tidak menimpa variabel yang sudah ada di environment. Kalau `OPENAI_API_KEY` juga diset di level sistem, nilai di `.env` diabaikan.

Catatan Windows: `opennextjs-cloudflare build` membutuhkan izin symlink. Jalankan di WSL, atau aktifkan Developer Mode. Build di Cloudflare berjalan di Linux, jadi tidak terdampak.

## Struktur

```
src/
  app/                 rute (App Router): semua rute dinamis memakai generateStaticParams
  components/
    art/               KaryaArt (gambar nyata), Artwork & Comic (generatif)
    brand/             simbol, wordmark, orb cahaya
    feed/              feed polimorfik: 14 wajah format + kartu komunitas
    shell/, ui/        app shell, primitif design system
  features/
    jev/               registry aksi Zod, parser jalur cepat, executor, JevLayer, JevLoader
    dunia/             manifest ZEM, model rumah, simulasi matahari, Adventure
    buku/, galaksi/, three/, landing/, composer/, onboarding/, ...
  lib/
    core/              domain: tipe, Spektrum Rasa, komposisi feed + ritme
    data/              seed showcase + karya uji (karya-real*)
    studio/            protokol ruang Studio Hours (route Next & Durable Object)
    stores/            sesi, intent preservation, UI, pemutar audio
    audio/             mesin musik prosedural WebAudio
worker/                entri Cloudflare: ruang Studio Hours + OpenNext
e2e/                   tes jalur emas, anggaran JS, screenshot (Playwright)
```

## Keputusan arsitektur (ADR singkat)

| # | Keputusan | Alasan |
|---|-----------|--------|
| 001 | Karya memakai media open-license sebagai data uji, generatif hanya bila tidak ada padanan | Kesan produk nyata saat demo; kredit tampil di halaman detail; gambar disajikan lokal (`public/mock`, 480/1280 px); Lensa memakai filter SVG yang sama |
| 002 | Rekaman nyata lewat WebAudio, prosedural sebagai cadangan | Antarmuka sama dengan pemutar HLS produksi (play/seek/stem); bila rekaman gagal dimuat lagu tidak berhenti |
| 003 | `cacheComponents` dimatikan | Data statis + `generateStaticParams` sudah prerender penuh; navigasi berbasis Activity membuat kanvas WebGL & audio tetap hidup di rute tersembunyi |
| 004 | Aturan React Compiler `immutability/refs/purity` dimatikan khusus folder 3D | Mutasi objek Three di `useFrame` idiomatik untuk R3F |
| 005 | Zavai dan Logo 3D sebagai progressive enhancement | Zod + Three.js tidak masuk JS awal; dimuat saat idle atau saat dipanggil, permintaan yang datang lebih awal diantrikan |
| 006 | Schema Zavai dibangun dari manifest saat request | `roomId` adalah `z.enum` ruangan yang ada, jadi model secara struktural tidak bisa mengarang ruangan; aksi menulis selalu draf |
| 007 | Gerak di Dunia memakai `dt` asli dengan sub-step 40 ms | Kecepatan berjalan tidak bergantung frame rate (terukur tetap sampai di 2,5 fps) dan tabrakan tetap akurat |
| 008 | Semua pengalaman 3D punya padanan 2D (`WebGLGate`) | Perangkat tanpa WebGL tidak mengunduh bundel 3D; Galaksi jadi kelompok rasi, rumah jadi denah + catatan arsitek. Dunia juga menurunkan tier kualitas bila FPS < 24 selama 3 detik |
| 009 | Logo selalu dari aset asli | `public/brand` dipotong dari `dark_logo.PNG` & `light_logo.PNG`; ikon mikro memakai path hasil pengukuran bentuk yang sama, bukan elips |
| 011 | Rumah 3D dari file glTF nyata | "3D Floor Plan of Home" oleh Rapid 3D (CC BY 4.0, kredit tampil di viewer); tabrakan dan ruangan di manifest diukur dari denah model |
| 010 | Ruang Studio Hours per Durable Object | Memori isolate tidak dibagi di Workers; `worker/index.ts` menjawab `/api/studio/room`, `next dev`/`next start` memakai route dengan logika yang sama |

## Pengujian (non-AI, mock data)

Suite utama sengaja **tidak menyentuh AI**: Zavai, Titik Silang, dan analisis Rasa tidak diuji di sini. Fixture menggagalkan tes bila ada request ke `/api/jev`, dan server tes dijalankan tanpa `OPENROUTER_API_KEY`.

```bash
pnpm test            # unit (Vitest): ritme feed, navigasi antar-ruangan, matahari, sesi & niat, ruang Studio Hours, tautan kreator
pnpm test:e2e        # E2E (Playwright): build produksi di :3300 lalu 118 tes
pnpm typecheck && pnpm lint
```

| Lapisan | Isi | Mock data |
|---------|-----|-----------|
| Unit (`src/**/*.test.ts`) | aturan ritme feed, feed punya akhir, graf pintu rumah, posisi matahari Bandung, soft-gate & eksekusi niat, format angka | `src/test/mocks.ts` (pabrik karya/feed), storage di memori |
| E2E `desktop` | 19 halaman, landing, soft-gate → akun demo, beranda, detail karya & kritik, audio, Jelajah, Ruang/Crew/Jam/Belajar/Peluang, composer (unggah PNG buatan), Buku, tema, Studio Hours, fallback tanpa WebGL | `e2e/mock-data.ts` (sesi login palsu, PNG valid buatan sendiri) |
| E2E `mobile` | bottom bar, tanpa scroll horizontal, fallback di HP | sama |
| E2E `3d` | engine Dunia (matahari, Dollhouse/Denah, varian, berjalan ke ruangan, pin kritik), Alas 3D | sama |

Project `desktop` & `mobile` berjalan dengan WebGL dimatikan (`--disable-3d-apis`), jadi sekaligus menguji padanan 2D. Project `3d` memakai SwiftShader (WebGL di CPU) dan berjalan sendirian setelah yang lain selesai: proses GPU SwiftShader terbukti bisa macet di bawah beban paralel dan menyeret halaman lain.

Tes yang melibatkan AI ada terpisah: `pnpm test:e2e:ai` (jalur emas dengan Zavai).

### Anggaran JS

```bash
pnpm build && pnpm start -p 3200
BASE=http://localhost:3200 pnpm test:budget
```

Hasil terakhir (Chromium headless, build produksi):

| Halaman | JS awal (terkompresi) | Dimuat saat idle |
|---------|----------------------|------------------|
| `/` | 261 KB | 384 KB (Three.js + Logo Hidup, Zavai) |
| `/beranda` | 254 KB | 247 KB (Zavai + prefetch rute) |

**Celah yang diketahui:** target plan/06 §13 adalah < 170 KB untuk JS awal landing. Baseline React 19 + Next 16 sendiri ±120 KB. Langkah berikut: `LazyMotion` + `m` (≈ −30 KB) dan memindahkan kartu berbasis data ke Server Components (≈ −30 KB).

## Yang disimulasikan

Data seed (bukan unggahan Founding Creators), login di klien yang selalu menjadi akun Zavora Demo (antarmuka store sama dengan Supabase Auth), model AI berat (SigLIP/CLAP diganti vektor tersimpan + analisis sinyal di browser), dan pipeline import 3D (model glTF dikompres manual, ruangannya diukur dari denah). Pembayaran, DM, moderasi penuh, dan i18n sengaja belum dibangun.
