# Rencana optimasi `apps/web` untuk arsitektur Cloudflare + AWS

Dokumen ini menjelaskan perubahan kode di `apps/web` supaya sesuai dengan backend baru. Arsitektur, kontrak, dan runbook ada di [`deployment/`](../../../deployment/README.md):
- **Target 3 bulan:** 1.000 MAU dan 500 pengguna konkuren.
- **Ukuran keberhasilan:** biaya tetap di kisaran [02-kapasitas-biaya](../../../deployment/02-kapasitas-biaya.md), dan kenaikan tingkat skala cukup satu hari.

Setiap item memuat temuan (dengan lokasi kode), perubahan, file yang disentuh, perkiraan kerja, dan kriteria selesai.

## Ringkasan

| ID | Item | Fase | Kerja | Butuh `aws-backend` |
|---|---|---|---|---|
| P0-1 | Unggah langsung ke S3 + webhook | P0 | 4 hari | ya |
| P0-2 | Runner migrasi bernomor | P0 | 0,5 hari | – |
| P0-3 | Rate limit global | P0 | 1 hari | – |
| P0-4 | Turnstile + adaptor OTP | P0 | 1,5 hari | – |
| P0-5 | Penyaji media: satu operasi R2 + cache edge | P0 | 0,5 hari | – |
| P0-6 | Pratinjau tautan (Open Graph) untuk karya dan profil | P0 | 1 hari | – |
| P0-7 | Worker staging | P0 | 0,5 hari | – |
| P1-1 | Studio Hours: polling → WebSocket Hibernation | P1 | 2 hari | – |
| P1-2 | Antrean job + bangunkan pekerja | P1 | 1 hari | ya (pekerja) |
| P1-3 | Pencarian Meilisearch dengan fallback | P1 | 1,5 hari | ya (Meilisearch) |
| P1-4 | Putar HLS (musik dan video) | P1 | 1,5 hari | ya |
| P1-5 | Gambar responsif (`srcset`) | P1 | 0,5 hari | ya |
| P1-6 | Observabilitas + healthcheck | P1 | 1 hari | – |
| P1-7 | Perbarui dokumen perlindungan dan teknis | P1 | 0,5 hari | – |
| P2-1 | Katalog seed keluar dari bundel server | P2 | 4–6 hari | – |
| P2-2 | Siap read replica | P2 | 0,5 hari | – |
| P2-3 | Skor feed dihitung di latar | P2 | 1,5 hari | ya (pekerja) |
| P2-4 | Ukur dan setel tag cache | P2 | 0,5 hari | – |
| P2-5 | Fitur yang masih localStorage ke database | P2 | 2 hari | – |

**P0** harus selesai sebelum go-live (±9 hari kerja). **P1** dikerjakan di bulan pertama, dan **P2** di bulan 2–3.

### Status per 25 November 2026

Ukuran Worker hasil build OpenNext (Linux, Docker): **2,42 MB gzip**. Diuji di stack lokal `deployment/local` (Postgres 17 + proxy Neon, MinIO sebagai S3/R2, Lambda RIE, pekerja, Meilisearch): `e2e-pipeline.mjs` 32/32, `e2e-composer.mjs` lulus, 111 unit test, suite Playwright.

| ID | Status | Catatan |
|---|---|---|
| P0-1 | ✓ | `upload/init`, `upload/[id]`, `internal/media`, `lib/media/{pipeline,attach}.ts`, `lib/aws/sigv4.ts` (tanpa SDK AWS). Jalur lama tetap untuk mode lokal. Batas video jalur lama tetap 95 MB (hanya dipakai tanpa AWS). |
| P0-2 | ✓ | `pnpm db:migrate`, `db/migrations/001_pipeline_media.sql` |
| P0-3 | ✓ | `lib/ratelimit.ts`: isolate → binding `ratelimits` → hitungan per jam dari tabel |
| P0-4 | ✓ | Turnstile (email + HP), `lib/auth/otp.ts` (off, dev, twilio-verify), `/api/auth/otp` |
| P0-5 | ✓ | Satu `get()` R2, Cache API PoP dengan kunci tanpa tanda tangan, playlist HLS ditulis ulang |
| P0-6 | ✓ | Kartu `og.jpg` dari Lambda, `/api/og/{k,u}/…`, metadata openGraph/twitter. Tanpa `next/og` (tidak menambah WASM ke Worker). |
| P0-7 | ✓ | `env.staging` di `wrangler.jsonc`, `pnpm run cf:deploy:staging` |
| P1-1 | ✓ | WebSocket Hibernation + fallback polling (juga otomatis di next dev/start) |
| P1-2 | ✓ | `lib/jobs.ts` (`after()` → Invoke async Lambda). Pekerja: Lambda `apps/aws-backend/jobs` (dulu proses di EC2) |
| P1-3 | ✓ | `/api/v1/search` + Jelajah (hasil server + unggahan baru) |
| P1-4 | sebagian | Video: HLS (native Safari / hls.js malas). Musik: masih .m4a progresif dengan Range. |
| P1-5 | ✓ | Varian 480/960/1600, `srcset` di `KaryaArt` |
| P1-6 | ✓ | `lib/log.ts` di `handle()`, `/api/health` (+ `?deep=1`), healthcheck pekerja tanpa DB |
| P1-7 | ✓ | PERLINDUNGAN-KONTEN.md, TEKNIS.md |
| P2-2 | ✓ | `dbRead()` + `NEON_DB_URL_READ` |
| P2-3 | sebagian | Tabel `feed_scores` diisi job `trends.recompute`; `/beranda` belum membacanya |
| P2-1, P2-4, P2-5 | belum | |

Temuan saat menguji yang sudah diperbaiki: seed gagal (`media` null), `.env.local` tidak menimpa `.env` di skrip DB, ffmpeg statis tanpa `drawtext`, IAM Lambda tanpa `s3:ListBucket`, jaring pengaman pekerja 5 menit yang membuat Neon tidak pernah tidur.

---

## P0 · Sebelum go-live

### P0-1 · Unggah langsung ke S3 + webhook
**Temuan:**
- `src/app/api/v1/upload/route.ts:37` memanggil `req.formData()`, lalu baris 49 memanggil `file.arrayBuffer()`. Seluruh file ditampung di memori Worker, yang batasnya 128 MB. Padahal batas video sekarang 95 MB, jadi beberapa unggahan bersamaan di satu isolate bisa membuatnya kehabisan memori.
- Turunan gambar dibuat di browser, sehingga tanda air bisa dilewati dengan memanggil API langsung.

**Sementara (sebelum pipeline jadi):** turunkan batas `video` ke 40 MB di route upload.

**Perubahan:**
1. Migrasi `001_pipeline_media.sql`: tabel `uploads` dan `jobs`, serta kolom `media_assets.upload_id`. Ikuti [kontrak §4](../../../deployment/03-kontrak-web-aws.md#4-antrean-job-tabel-di-neon).
2. `src/lib/media/s3-presign.ts` (baru): presigned POST SigV4 memakai `crypto.subtle` (HMAC-SHA256), tanpa SDK AWS, supaya bundel Worker tetap kecil.
3. `src/app/api/v1/upload/init/route.ts` (baru): validasi jenis, MIME, dan ukuran → `uploads(status='pending')` → presigned POST.
4. `src/app/api/internal/media/route.ts` (baru): verifikasi `x-zavora-signature` (`safeEqual`, toleransi 300 dtk, mendukung `_NEXT`), simpan `media_assets`, ubah status, dan `invalidate([tag.user(handle)])`.
5. `src/app/api/v1/upload/[id]/route.ts` (baru): GET status untuk komposer (polling 2 dtk, berhenti setelah `ready`).
6. `src/features/composer/process.ts`:
   - `uploadBlob` mengirim form ke S3 (XHR tetap dipakai, jadi progres tetap jalan).
   - Pratinjau, palet, Rasa, dan dHash tetap dihitung di browser untuk peringatan duplikat awal.
   - Pembuatan WebP di browser hanya dipakai di mode lokal.
7. `src/features/composer/Composer.tsx`:
   - `UploadBar` mendapat tahap baru: *Mengunggah → Memproses → Siap ✓*.
   - **Tayang boleh langsung**: karya disimpan dengan `status='processing'`, lalu otomatis `published` saat webhook `ready` tiba.
   - Deteksi duplikat (`DupDialog`) dipicu dari hasil webhook (sha256 + pHash dari server).
8. `src/app/api/v1/karya/route.ts`: terima `assetId` sebagai pengganti daftar kunci media.
9. Mode lokal tanpa AWS (`S3_ORIGINALS_BUCKET` kosong): jalur lama (`/api/v1/upload` → folder temp) dipertahankan, supaya `pnpm dev` dan E2E tetap jalan tanpa akun AWS.

**Selesai bila:**
- Video 300 MB dari HP terunggah sampai `ready`.
- Memori Worker tidak pernah menampung isi file.
- Gambar `ready` dalam < 30 dtk, dan video 5 menit dalam < 5 menit.
- Webhook palsu atau kedaluwarsa ditolak dengan `401`.
- E2E komposer tetap lulus di mode lokal.

### P0-2 · Runner migrasi bernomor
**Temuan:** `db/schema.sql` aman diulang, tapi tidak mencatat versi. Perubahan skema setelah go-live butuh jejak.

**Perubahan:**
- Buat `db/migrations/NNN_*.sql`, tabel `schema_migrations(id, applied_at, checksum)`, dan `scripts/db/migrate.ts` (dijalankan lewat `scripts/db/run.mjs`), dengan skrip `pnpm db:migrate`. `schema.sql` tetap menjadi baseline.
- Setiap file berjalan dalam satu transaksi, kecuali file yang ditandai `-- no-transaction` (untuk `create index concurrently`).

**Selesai bila:** `pnpm db:migrate` idempoten, menolak file lama yang isinya berubah (checksum), dan tercatat di runbook Neon.

### P0-3 · Rate limit global
**Temuan:** `src/lib/ai/guard.ts` menyimpan hitungan di `Map` per isolate. Di Workers, setiap isolate dan setiap PoP punya hitungan sendiri, jadi batas di 8 route (`upload`, `karya`, `comments`, `actions`, `reports`, `auth/email`, `ai/kritik`, `jev`) bisa dilampaui dengan mudah.

**Perubahan:**
- **Batas per menit** (aksi, komentar, OTP per IP): binding Rate Limiting Workers di `wrangler.jsonc`. Bila binding tidak tersedia di plan, pakai Durable Object penghitung per kunci.
- **Batas per jam** (unggah, tayang, laporan, kode email): hitung dari data yang memang sudah ada, misalnya `select count(*) from uploads where owner_id = $1 and created_at > now() - interval '1 hour'`. Query ini memakai indeks, tidak butuh penyimpanan tambahan, dan pasti global.
- `guard.ts` tetap menjadi lapisan pertama yang murah (mencegah lonjakan di satu isolate).

**Selesai bila:** uji paralel dari 3 lokasi tidak bisa melewati batas, dan jawaban `429` tetap memakai pesan yang sama seperti sekarang.

### P0-4 · Turnstile + adaptor OTP
**Perubahan:**
- `src/components/global/SoftGate.tsx` (langkah email/OTP): widget Turnstile dimuat malas (lazy) hanya saat langkah itu dibuka.
- `src/app/api/auth/email/route.ts`: verifikasi token Turnstile sebelum kode dikirim.
- `src/lib/auth/otp/` (baru): antarmuka `OtpProvider` ([kontrak §6](../../../deployment/03-kontrak-web-aws.md#6-otp-pihak-ketiga-di-worker)), registri adaptor menurut `OTP_PROVIDER`, dan adaptor `off`.
- `src/app/api/auth/otp/route.ts` (baru): `send` / `verify`. Hasil verifikasi diteruskan ke `upsertUser` dengan `provider='phone'`.
- Tombol "Nomor HP" di soft-gate mode live muncul hanya bila `providers.otp` aktif (lewat `/api/auth/me`).

**Selesai bila:** permintaan tanpa token Turnstile ditolak, batas 3 kirim/jam/nomor berlaku, dan login Google + email tidak berubah.

### P0-5 · Penyaji media: satu operasi R2 + cache edge
**Temuan:** `src/lib/media/storage.ts:62-66` memanggil `bucket.head()` lalu `bucket.get()` untuk setiap permintaan, sehingga ada **2 operasi Class B** dan dua kali perjalanan ke R2. Respons juga tidak disimpan di cache PoP, karena Worker berjalan di depan cache.

**Perubahan:**
- Pakai `get()` saja. Objek R2 sudah membawa `size`, `range`, dan `httpMetadata`.
- `src/app/api/media/[...key]/route.ts`: untuk GET tanpa `Range`, simpan respons di Cache API dengan kunci **tanpa tanda tangan** (`https://media.cache/{key}`), setelah tanda tangan diverifikasi. Tampilan berikutnya di PoP yang sama tidak membaca R2.
- Playlist HLS (`.m3u8`) ditulis ulang saat disajikan, sehingga setiap segmen mendapat tanda tangan sendiri (persiapan P1-4).

**Selesai bila:** operasi Class B per tampilan turun minimal 50%, dan `smoke.mjs` tetap lulus (403/404 tidak berubah).

### P0-6 · Pratinjau tautan (Open Graph)
**Temuan:** `generateMetadata` di `src/app/k/[id]/page.tsx:25` hanya mengisi `title` dan `description`, tanpa `openGraph.images`. URL media sendiri bertanda tangan, berumur pendek, dan menolak permintaan lintas situs, sehingga WhatsApp, X, dan Telegram tidak bisa mengambil gambar. Akibatnya, tautan karya yang dibagikan tampil tanpa gambar. Untuk komunitas kreator, ini menghambat pertumbuhan.

**Perubahan:**
- `src/app/k/[id]/opengraph-image.tsx` dan `src/app/u/[handle]/opengraph-image.tsx`: kartu 1200×630 berisi sampul kecil bertanda air (`thumb`, maks. 480 px), judul, dan `@handle`.
- Disajikan publik dengan cache panjang. Crawler AI tetap ditolak oleh AI Crawl Control dan `robots.txt`.

**Selesai bila:** validator pratinjau tautan (Facebook Sharing Debugger, X Card Validator) menampilkan gambar, dan resolusi gambar OG tidak melebihi sampul.

### P0-7 · Worker staging
**Perubahan:** tambahkan `env.staging` di `wrangler.jsonc` (nama worker, bucket R2 staging, binding DO yang sama) dan skrip `cf:deploy:staging`. Langkahnya ada di [runbook Cloudflare §10](../../../deployment/runbook/cloudflare.md#10-staging-disarankan-sebelum-go-live).

**Selesai bila:** `staging.zavora.id` jalan dengan Neon branch `staging`, dan uji beban bisa dijalankan tanpa menyentuh produksi.

---

## P1 · Bulan pertama

### P1-1 · Studio Hours: polling → WebSocket Hibernation
**Temuan:** `BEAT_MS = 4000` (`src/lib/studio/protocol.ts:71`). Setiap orang di Studio mengirim **15 request/menit**, dan masing-masing dihitung sekali sebagai request Worker dan sekali sebagai request DO. Contohnya, 100 orang selama 1 jam menghasilkan 90 ribu request, hampir setara seluruh kuota harian plan Free. DO juga aktif terus, sehingga biaya *duration* berjalan.

**Perubahan:**
- `worker/index.ts` (`StudioRoom`): `this.ctx.acceptWebSocket()`, `setWebSocketAutoResponse` untuk ping/pong (tidak membangunkan DO dan tidak ditagih), dan broadcast perubahan saja (masuk, keluar, ganti status, lambaian, obrolan).
- `src/features/studio/useStudioRoom.ts`: koneksi WebSocket dengan reconnect bertahap. Polling tetap menjadi cadangan, sekaligus jalur di `next dev` (`src/app/api/studio/room/route.ts`).
- `RoomState` di `protocol.ts` tetap menjadi satu-satunya logika ruang, dipakai oleh kedua jalur.

**Selesai bila:** request DO per orang per jam < 60 (dari 900), tes `protocol.test.ts` dan E2E Studio lulus, dan skenario k6 diganti `k6/ws`.

### P1-2 · Antrean job + bangunkan pekerja
**Perubahan:**
- `src/lib/jobs.ts` (baru): `enqueue(type, payload, {dedupeKey, runAt})`, lalu `wake()` lewat `ctx.waitUntil` dengan header Access + HMAC (batas waktu 2 dtk, galat diabaikan).
- Dipanggil saat karya tayang (`notify.fanout`, `search.index`), profil berubah (`search.index`), dan karya dihapus (`search.delete`).
- `purge_expired()` juga menghapus job selesai yang berumur lebih dari 7 hari.

**Selesai bila:** job tampil di tabel dalam < 1 dtk setelah aksi, dan EC2 mati tidak menyebabkan galat di aksi pengguna.

### P1-3 · Pencarian Meilisearch dengan fallback
**Temuan:** pencarian di `src/features/jelajah/JelajahView.tsx` hanya menyaring katalog yang dibundel. Unggahan baru tidak ikut. Neon sudah punya indeks `karya_title_trgm` dan `users_name_trgm`.

**Perubahan:**
- `src/app/api/v1/search/route.ts` (baru): Meilisearch (batas waktu 800 ms), dengan fallback `pg_trgm` (`similarity(title, $q) > 0.2`). Hasil di-cache 60 dtk per kueri.
- Jelajah memanggil API dengan debounce 250 ms. Katalog lokal tetap dipakai untuk hasil instan pertama.

**Selesai bila:** karya baru bisa ditemukan dalam < 1 menit setelah tayang, dan pencarian tetap memberi hasil saat EC2 mati.

### P1-4 · Putar HLS (musik dan video)
**Perubahan:** `VideoViewer` di `src/components/feed/stages.tsx` dan pemutar audio di `src/lib/audio` memakai HLS bawaan di Safari, dan `hls.js` yang dimuat malas di browser lain. File `.m4a` dan `.mp4` menjadi cadangan. Pastikan `e2e/bundle-budget.mjs` tetap lulus, karena `hls.js` tidak boleh masuk JS awal.

**Selesai bila:** seek instan di audio 60 menit, tidak ada tautan file utuh di DOM, dan anggaran JS tidak berubah.

### P1-5 · Gambar responsif
**Perubahan:** Lambda membuat lebar 480, 960, dan 1600. `KaryaArt` (`src/components/art/KaryaArt.tsx`) memakai `srcset`/`sizes` untuk `media.src`, dan `hydrate.ts` menandatangani ketiganya.

**Selesai bila:** feed di HP mengunduh varian 480/960, dengan transfer per halaman feed turun ±40%.

### P1-6 · Observabilitas + healthcheck
**Perubahan:**
- `src/lib/log.ts` (baru): log JSON satu baris (`route`, `status`, `ms`, `uid` di-hash, `cf-ray`) dari `handle()` di `src/lib/auth/session.ts`.
- `head_sampling_rate` di `wrangler.jsonc` bila volume log terlalu besar.
- `GET /api/health` (tanpa data pribadi): cek DB `select 1` (batas waktu 1 dtk) dan versi build. Dipakai oleh `smoke.mjs` dan job `ops.healthcheck` di EC2.

**Selesai bila:** galat bisa dilacak dari `cf-ray` ke baris log, dan healthcheck gagal memicu email ke `OPS_ALERT_EMAIL`.

### P1-7 · Perbarui dokumen
- `docs/PERLINDUNGAN-KONTEN.md`: file asli kini disimpan **privat** di S3 (bukan "tidak pernah diunggah"), dan tanda air dibuat di server sehingga tidak bisa dilewati. Perbarui juga tabel per jenis karya (HLS, 128 kbps).
- `TEKNIS.md`: bagian Media dan Deploy merujuk ke `deployment/`.

---

## P2 · Bulan 2–3

### P2-1 · Katalog seed keluar dari bundel server
**Temuan:**
- `src/lib/data/*.data.ts` + `creators.ts` + `karya.ts` + `community.ts` berukuran ±130 KB sumber, dibaca secara sinkron oleh ±74 file. Semuanya ikut ke bundel Worker, padahal batas plan Free 3 MB.
- Konten showcase juga tidak bisa digantikan konten nyata tanpa rilis kode.

**Perubahan bertahap:** halaman server membaca dari `repo.ts`, lalu mengirim data lewat props atau `RegisterData`. Komponen klien membaca dari registry, bukan dari impor katalog. Mulai dari rute dengan trafik terbesar: `/beranda`, `/k`, `/u`, `/jelajah`. Katalog hanya tersisa sebagai cadangan mode tanpa DB.

**Selesai bila:** ukuran Worker (dilaporkan CI) turun, dan menghapus karya showcase dari DB langsung terlihat di situs.

### P2-2 · Siap read replica
`src/lib/db/client.ts`: tambahkan `dbRead()` memakai `NEON_DB_URL_READ`, dengan fallback ke primary. Semua pembaca `cached()` di `repo.ts` memakai `dbRead()`. Playbook skala B tinggal mengisi env.

### P2-3 · Skor feed dihitung di latar
Job `trends.recompute` menulis tabel `feed_scores(karya_id, score, computed_at)`. `/beranda` cukup membaca top-N dengan indeks, tanpa menghitung skor per request.

### P2-4 · Ukur dan setel tag cache
`open-next.config.ts` memakai `doShardedTagCache({ baseShardSize: 12 })`. Ukur porsi request DO dari tag cache di dasbor. Bila dominan dibanding Studio, uji `baseShardSize` lebih kecil di staging. **Ukur dulu, jangan menebak.**

### P2-5 · Fitur yang masih localStorage ke database
Buku tamu, lamaran crew, dan konfigurasi Rumah. Tabelnya (`guestbook_notes`, `crew_applications`, `rumah_configs`) sudah ada di `db/schema.sql`, jadi yang kurang hanya route dan `push()` di store.

---

## Yang sengaja dipertahankan
| Bagian | Alasan |
|---|---|
| Driver HTTP Neon (`@neondatabase/serverless`) | Cocok untuk Workers tanpa pool koneksi. Hyperdrive baru dipertimbangkan di tingkat C. |
| Cache OpenNext (R2 + Cache API regional, tag cache DO, antrean DO) | Sudah memenuhi pola "baca jauh lebih banyak dari tulis". Invalidasi per tag sudah benar. |
| Media disajikan lewat Worker bertanda tangan | Hanya cara ini yang memberi URL kedaluwarsa + anti-hotlink di plan Cloudflare saat ini, tanpa fitur berbayar. |
| Pratinjau, Rasa, palet, dan dHash di browser | Umpan balik instan. Server tetap menjadi sumber kebenaran (sha256/pHash dari Lambda). |
| Mode demo (`ZAVORA_AUTH=demo`) | E2E dan demo tetap berjalan tanpa layanan luar. |
