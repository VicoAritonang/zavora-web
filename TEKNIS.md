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
4. `/galaksi`: setiap komunitas punya langitnya sendiri; nyalakan bintang, isi titik rasi, putar ulang waktunya.
5. `/imersif/buku/b-kos-angker`: tarik sudut halaman; mode spread/tunggal/vertikal; komentar per halaman.
6. `/imersif/dunia/rumah-dago`: Zavora Adventure: geser jam ke 16.00, mode Dollhouse/Denah/Tur, pin kritik di dinding.
7. **Ctrl+K** → “aku mau lihat-lihat rumah”, lalu di dalam rumah: “bawa aku ke dapur, jam 5 sore”, lalu “bawa aku ke kolam renang” (Zavai menolak: ruangan tidak ada di manifest).
8. `/buat`: unggah gambar/audio sungguhan, Vektor Rasa dihitung di browser, lalu **Sambutan Pintar** memilih 3 manusia untuk menyapa.
9. `/studio-hours`: buka di dua peramban dan lihat keduanya saling muncul. Tekan **Monitor kedua** untuk tampilan gedung di layar lain.
10. `/k/w-endurance`: karya web dengan pratinjau, main langsung di halaman, atau buka situs aslinya.

`/tentang` merangkum apa yang nyata, apa yang disimulasikan, dan apa yang sengaja belum dibangun.

## Database (Neon), login, dan cache

### Menyiapkan database

```bash
# .env: NEON_DB_URL (URL "-pooler"), GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, AUTH_SECRET
pnpm db:schema                                             # buat tabel lewat psql (aman diulang)
pnpm db:seed                                               # suntik katalog showcase (aman diulang)
```

Skema ada di `db/schema.sql`. Prinsipnya:
- **Hitungan disimpan di kolom** dan dijaga trigger (`bump_counter`), jadi feed tidak pernah menjalankan `COUNT(*)`.
- **Paginasi keyset** memakai `(published_at, id)`.
- **Spektrum Rasa disimpan sebagai `vector(12)`** (pgvector + indeks HNSW), sehingga Titik Silang bisa dihitung di database (`similarKarya`).
- **`phash bit(64)` dan `sha256`** di `media_assets` dipakai untuk deteksi unggah ulang.

Tanpa `NEON_DB_URL` aplikasi tetap berjalan dengan katalog seed (mode showcase). Setiap query lewat `withDb` dan jatuh ke cadangan bila database gagal.

### Login

| Mode | Kapan | Perilaku |
|---|---|---|
| `live` | `NEON_DB_URL` + `GOOGLE_CLIENT_ID/SECRET` terisi | Masuk lewat **Google OAuth** (authorization code + PKCE, `src/lib/auth/google.ts`) atau **kode 6 digit ke email** (Gmail atau email lain; `api/auth/email`). Sesi tersimpan di cookie httpOnly `zv_session` selama 30 hari dan diperpanjang otomatis. Database hanya menyimpan sha256 dari tokennya. |
| `demo` | kredensial kosong, atau `ZAVORA_AUTH=demo` (selalu di E2E) | Semua cara masuk menjadi akun Zavora Demo, dan state disimpan di localStorage. |

**Google Cloud Console → Credentials → OAuth client → Authorized redirect URIs:**
- `http://localhost:3000/api/auth/google/callback`
- `https://zavora.id/api/auth/google/callback` (domain produksi)

**Email:** isi `RESEND_API_KEY` dan `EMAIL_FROM` (domain terverifikasi di Resend). Tanpa itu, kode login ditulis ke log server. Di luar produksi, kode juga ditampilkan di soft-gate.

Pengguna baru diarahkan ke `/kenalan`. Niat yang tertunda (apresiasi, ikuti, dll.) disimpan di sessionStorage, lalu dijalankan setelah kembali dari Google (`AuthSync`).

### Alur data klien ↔ server

- **State pribadi:** store `useSession` adalah cermin optimistis. Aksi langsung tampil, lalu `push()` mengirimnya ke `/api/v1/actions` (apresiasi, rak, ikuti, gabung Ruang, ikut Trend, aku-juga-mau) atau ke `/api/v1/karya/[id]/comments`. Bila server menolak, perubahan dibatalkan dan toast muncul.
- **Katalog:** katalog seed tetap dibundel untuk komponen yang membacanya secara sinkron. Karya dan profil yang hanya ada di database didaftarkan ke `lib/data/registry.ts` oleh halaman server (`RegisterData`), sehingga `getKarya`/`findCreator` ikut menemukannya.

### Cache (pola media sosial: baca ≫ tulis)

| Lapisan | Isi | Invalidasi |
|---|---|---|
| L1 memo per isolate (`lib/db/cache.ts`) | Hasil query 10–15 detik. Request bersamaan berbagi satu promise. | `invalidate()` |
| L2 Next data cache (`unstable_cache`) | Karya, profil, feed terbaru, Titik Silang, dengan tag `karya:id`, `user:handle`, `feed`. Di Cloudflare disimpan di R2, dengan Cache API regional di depannya. | `revalidateTag` setelah tulis. Pakai "max" (stale-while-revalidate), atau `expire: 0` untuk data milik penulisnya sendiri. |
| ISR halaman | `/k/[id]` 300 dtk, `/u/[handle]` 120 dtk, `/beranda` 60 dtk | ikut tag di atas |
| HTTP | Media bertanda tangan `max-age=3600, immutable`. Daftar komentar `s-maxage=30, stale-while-revalidate=300`. Data pribadi `private, no-store`. | URL berganti tiap jam |
| Database | Kolom hitungan, indeks parsial untuk feed, HNSW untuk Rasa | trigger |

URL media bertanda tangan dibuat **setelah** cache dibaca. Cache hanya menyimpan kunci objek, jadi data basi tidak pernah membawa URL yang sudah kedaluwarsa.

### Media

Dua jalur, dipilih otomatis:

- **Produksi (`S3_ORIGINALS_BUCKET` diisi):** `/api/v1/upload/init` memberi presigned POST, browser mengunggah berkas asli langsung ke S3, Lambda `aws-backend/media-processor` membuat turunan (WebP 1600/960/480, kartu OG, video 720p + HLS, AAC 128 kbps + HLS) dengan tanda air dan menulisnya ke R2, lalu memanggil webhook `/api/internal/media`. Karya boleh ditayangkan sebelum media siap (`status='processing'`) dan otomatis `published` saat webhook tiba. Kontrak lengkap: [deployment/03-kontrak-web-aws.md](../deployment/03-kontrak-web-aws.md).
- **Lokal tanpa AWS:** turunan dibuat di browser (`features/composer/process.ts`) dan diunggah ke `/api/v1/upload`.

Semuanya dilayani lewat `/api/media/*` dengan URL bertanda tangan (satu operasi R2, Cache API di PoP). Uji pipeline produksi secara lokal (Docker): [deployment/local](../deployment/local/README.md). Lapisan perlindungan lengkap ada di [docs/PERLINDUNGAN-KONTEN.md](./docs/PERLINDUNGAN-KONTEN.md).

## @handle, halaman tautan, kartu tautan, dan langit komunitas

### @handle (pola Meta/Instagram)

`users.id` (uuid) adalah identitas permanen dan dipakai semua relasi (ikuti, karya, anggota Ruang, planet). `handle` hanyalah alias publik: unik tanpa beda huruf besar/kecil, 3–30 karakter `a-z 0-9 . _`, tidak diawali/diakhiri titik atau garis bawah, tanpa `..`.

| Aturan | Di mana |
|---|---|
| Bentuk & nama terlarang (rute, merek, "admin", "zavora_official", …) | `src/lib/core/handle.ts` (klien + server) dan tabel `reserved_handles` |
| Maks 2× ganti per 14 hari | `handle_changes` |
| @ lama ditahan 14 hari untuk pemiliknya; `/@lama` dialihkan (307) ke @ baru; lalu dilepas | `handle_history`, `purge_expired()` |
| Ganti atomik (cek + update dalam satu transaksi) | fungsi SQL `change_handle()` |

API: `GET /api/v1/handle?h=` (cek + saran + jatah), `POST /api/v1/handle`. UI: `/pengaturan`. Setelah ganti, tag cache handle lama/baru, feed, karya milik akun, dan langit semua Ruang yang ia ikuti ditandai basi. Pengalihan sengaja 307 (bukan 308) karena handle lama bisa menjadi milik orang lain setelah masa tahan.

### Halaman tautan (link-in-bio)

Satu akun boleh punya ≤ 5 halaman (`link_pages`, ≤ 30 item per halaman di `link_items`): tautan http(s), karya sendiri, atau judul bagian. Tepat satu halaman utama (indeks unik parsial).

- `zavora.id/@raka`: profil utama; halaman utama tampil paling atas sebagai landing.
- `zavora.id/@raka/komisi`: halaman mandiri yang ringan (tanpa app shell, tema sendiri) untuk ditaruh di bio Instagram/TikTok/YouTube. Rewrite `/@:handle/:page` → `/u/[handle]/[page]`.

Tautan langsung ke tujuannya (bukan lewat pengalih, jadi bukan open redirect); kunjungan dan klik dihitung lewat `sendBeacon` ke `/api/v1/links/hit`. Hanya `http(s)` yang lolos (`safeLinkUrl`, juga dicek constraint database). Editor: `/pengaturan/tautan`.

### Kartu tautan (migrasi 005)

Kreator cukup menempel alamat profil. `lib/kartu/alamat.ts` mengenali platformnya, `lib/kartu/ambil.ts` mengambil data publiknya di server (nama, foto, angka, karya terbaru), dan `features/profil/kartu/` menggambar kartu khas tiap platform.

| Bagian | Isi |
|---|---|
| Sumber | halaman embed resmi, oEmbed, RSS, API publik, atau `og:` milik platform. Tanpa kunci API. X, Behance, dan KaryaKarsa menutup diri dari pengambilan otomatis, jadi tidak dicoba: kartunya dirancang tetap utuh tanpa data. |
| Keamanan | hanya `https`, host publik, port bawaan; setiap pengalihan diperiksa ulang; ukuran dan waktu dibatasi (`hostPublik`, `ikuti`, `baca`). |
| Simpanan | satu baris per alamat di `kartu_sosial`, gambar disalin ke R2 (`pub/kartu/…`) dan dilayani lewat URL bertanda tangan. Kartu basi disegarkan saat profilnya dibuka. |
| Tata letak | `kartu/susun.ts` membagi blok secara guillotine: berapa pun jumlah kartunya, kotaknya terisi tepat. Kartu memilih bentuk (ikon, baris, kecil, besar) dari ukuran nyatanya. |

API: `POST /api/v1/kartu` (pratinjau di editor, perlu masuk) dan `POST /api/v1/kartu/segar` (hanya menerima handle, tidak pernah alamat dari klien).

### Langit komunitas (`/galaksi`, migrasi 005)

Setiap Ruang punya satu galaksi miliknya: `/galaksi/<slug-ruang>`.

| Konsep | Aturan | Tabel |
|---|---|---|
| Bintang | satu per anggota per hari (WIB): kabar, atau sinyal minta bantuan yang berdenyut tiga hari. Karya yang terbit di Ruang menyala sendiri, kecuali pemiliknya memilih tidak tampil (`ruang_members.galaxy_visible`). | `bintang` |
| Sinar | menyinari bintang orang lain, atau "aku bisa bantu" pada sinyal (tawarannya tampil untuk pengirim di `/galaksi` dan halaman Ruang; baris `notifications` juga dicatat, belum ada daftarnya di UI) | `bintang_sinar` |
| Rasi estafet | satu bentuk dikerjakan bergiliran; titik ke-n menjawab titik sebelumnya, tidak boleh dua kali berturut-turut; satu rasi berjalan per Ruang | `rasi`, `rasi_titik` |
| Cahaya pekan ini | jumlah semua kegiatan, target bersama 15% di atas pekan lalu; auroranya mengikuti kemajuan. Tidak ada peringkat perorangan. | dihitung |
| Tata langit | host memilih nama, suasana, wujud planet, dan ≤ 12 karya sematan di `/ruang/<slug>/planet` | `langit` |

- **Satu aturan, tiga tempat:** `lib/langit/aturan.ts` (murni) dipakai server, pembaruan optimistis, dan mode demo. Batas yang harus tahan balapan (satu bintang sehari, satu pengisi per titik, satu rasi berjalan) juga dijaga kunci unik database.
- **Gambar:** `features/langit/Kanvas3D.tsx` menggambar semua bintang dalam satu `Points` dan semua garis dalam satu mesh; label DOM ditempatkan per frame tanpa render ulang React. Uniform yang berubah harus lewat material sendiri (lihat `features/three/material.ts`).
- **2D:** `features/langit/lukis.ts` melukis letak bintang yang sama untuk kartu `/galaksi`, blok di halaman Ruang, dan poster PNG. Tanpa WebGL, langit tampil sebagai daftar dengan semua tombolnya.
- **Cache:** tag `langit:<slug>` per Ruang dan `langit` untuk daftar. Halaman yang terbuka menanyakan `GET /api/v1/langit/<slug>` tiap 20 detik selama terlihat.
- **Alamat lama** per tema (`/galaksi/solarpunk`) dialihkan ke `/galaksi?tema=solarpunk`. Tabel `galaxies` dan `planets` tetap dibaca sebagai nilai awal langit yang belum ditata.
- **Kejujuran data:** kegiatan contoh (`lib/langit/seed.ts`) hanya tampil di mode demo. Mode live tanpa data menampilkan langit yang masih gelap.

## Gerak poligon dan tur halaman

Gaya Claude Motion (bentuk datar yang berubah wujud) dipakai sebagai animasi di dalam web, bukan sebagai video penjelas. Mesinnya di `src/components/poligon/`:

| Berkas | Isi |
|---|---|
| `geometry.ts` | Bentuk dasar (`ngon`, `star`, `rect`, `wedge`, `radar`, `bar`) dan `resample()`: setiap poligon dibagi menjadi 48 titik berjarak sama dengan titik awal dan arah putaran yang disamakan, jadi bentuk apa pun bisa berubah wujud menjadi bentuk lain tanpa pustaka morphing. |
| `shapes.ts` | Bentuk gabungan: tetes, permata, piala, panji, balon bicara, amplop, "orang" (6 bentuk untuk craft berbeda). |
| `Penjelas.tsx` | Pemutar. Naskah = adegan `{ caption, shapes, labels }`. Bentuk dengan id yang sama di dua adegan berubah wujud, yang baru tumbuh dari pusatnya, yang hilang menyusut. Satu loop rAF menulis atribut `d` langsung (tanpa render ulang React), berhenti di luar layar dan di tab tersembunyi, tidak berputar sendiri untuk reduced motion, dan berhenti di adegan terakhir. `MorphPath` = satu poligon yang berubah wujud saat datanya berganti. |

Palet `--pg-a … --pg-e`, `--pg-ink`, `--pg-soft`, `--pg-line`, `--pg-bg` di `globals.css` ikut terang/gelap. `Penjelas` beradegan hanya untuk arti data karya tertentu (Bentuk Rasa di Jelajah), dibuka dari "Apa ini?", tidak pernah sebagai segmen halaman.

**Tur halaman** (`src/components/tur/`): tombol "?" (`TurTombol`) memuat `TurLayar` hanya saat ditekan. Lapisan gelap SVG dengan lubang `fill-rule: evenodd` di sekitar fitur yang disorot; lubangnya poligon yang di-resample dan di-lerp ke fitur berikutnya, jadi fitur itu tetap bisa diklik. Isi tur ada di `daftar.ts` (pemilih `[data-tur=…]`); langkah yang targetnya tidak tampil (mis. hanya untuk yang sudah masuk) dilewati. Panah kiri/kanan dan Esc berfungsi, warna sorot mengikuti aksen tempatnya. Koordinat di-render lewat `pathOf()` (satu desimal), karena `Math.sin` di server dan browser bisa berbeda di digit terakhir dan memicu hydration mismatch.

**Kristal Fokus** (`features/studio/kristal-bentuk.ts`, `Kristal.tsx`): 20 faset dari dua cincin titik yang digoyang (benih = tanggal + urutan sesi). Perlengkapan tab (`TabKit.tsx`): favicon kanvas, Document Picture-in-Picture (Chrome/Edge 116+, tombolnya disembunyikan di browser lain), notifikasi hanya dari jendela pemimpin (Web Lock), Mode Layar, dan pintasan.

**Kartu Story & QR** (`features/profil/ShareProfile.tsx`, `lib/core/qr.ts`): kartu digambar di canvas 1080×1920 dengan fungsi seni yang sama dengan SVG profil (`features/profil/art.ts`). Pembuat QR ditulis sendiri (mode byte, tingkat M, versi 1–10) supaya Worker tidak bertambah pustaka; sudah diuji didekode dengan jsQR.

## Tata Profil, Tiru, dan Toko (migrasi 003)

Profil @handle adalah satu dokumen JSON (`features/tata/types.ts`): `tema` (warna, huruf, sudut, kartu, latar, animasi, ambien, bingkai, efek nama), `blok[]` (jenis + `x,y,w,h` di kisi 12 kolom + gaya + isi), dan `rumah` (tatanan rumah, termasuk `elemen[]` per benda). Halaman publik tidak memuat Zod; validasi ada di `features/tata/schema.ts` dan hanya dipakai API.

| Bagian | Berkas |
|---|---|
| Kisi (tabrakan, dorong ke bawah, tempat kosong, urutan baca HP) | `features/tata/grid.ts` (+ tes) |
| Gaya siap pakai, dokumen bawaan dari craft & hue, profil contoh, `tiru()` | `features/tata/presets.ts` |
| Papan (tema → variabel CSS, token situs dipetakan ulang, seret/ubah ukuran) | `features/tata/Kanvas.tsx`, `Blok.tsx`, `Latar.tsx` |
| Mode Tata (dimuat `dynamic(ssr:false)`, tidak ikut bundel server) | `features/tata/Editor.tsx` |
| Simpan otomatis + urungkan/ulangi | `features/tata/store.ts` (demo: localStorage; live: `PUT /api/v1/profil`, debounce 1,2 dtk) |
| Benda rumah (gambar SVG berjangkar dasar-tengah) dan lapisannya | `features/rumah/benda.tsx`, `Elemen.tsx` |
| Katalog toko (gambar di kode, harga/stok di database) | `features/toko/katalog.ts`, `Seni.tsx` |

**Keamanan dokumen.** Semua nilai yang masuk ke CSS berupa enum atau hex `#rrggbb`, teks dibatasi panjangnya dan dirender sebagai teks, URL hanya http(s). Server menolak dokumen yang memakai barang toko yang belum dimiliki (`barangDipakai`). Kredit tiru (`tiru_dari`) dipegang database, bukan dokumen kiriman klien.

**Tabel.** `profil_tata` (dokumen, `tiru_dari`, `jumlah_tiru`), `tata_tiru` (satu baris per pasangan sumber–peniru, jadi jumlah tiru tidak bisa digelembungkan; dijaga trigger), `toko_barang` (harga, stok, terjual), `barang_milik` (nomor seri unik per barang), `dompet` + `dompet_mutasi` (saldo tidak bisa negatif, setiap perubahan tercatat). Pembelian hanya lewat `toko_beli(user, barang)`: baris barang dikunci (`for update`), nomor seri = urutan terjual, edisi terbatas tidak bisa melewati stok. Katalog di kode dan baris INSERT migrasi dijaga sama oleh `features/toko/toko.test.ts`.

**API.** `PUT /api/v1/profil` (dokumen sendiri), `POST /api/v1/profil/tiru` (`{dari}`), `GET /api/v1/toko` (saldo, koleksi, stok), `POST /api/v1/toko/beli` (`{id}`). Bacaan publik (`profilPublik`, `milikPublik`) dicache dengan tag `user:<handle>`.

### Blok kreator

`BlokKreator.tsx` (Kartu Kreator, Proyek, Angka, Alat, Terbuka untuk, Waktu, Tanya jawab); perhitungannya di `kreator.ts` (segel, pembaca angka, jam per zona), sampul proyek di `MotifProyek.tsx`. Dokumen lama dinaikkan saat dibaca oleh `naik.ts` (blok `sidik` menjadi `kartunama`), jadi tidak perlu migrasi database. `blokKosong` + `tutupCelah` menyembunyikan blok kosong dari pengunjung. Nama, bio, kota, dan craft diubah lewat `AkunEditor` (Pengaturan dan panel Identitas).

## Dunia Trend

`features/trends/dunia/`: `pilih.ts` menentukan Trend yang dipakai dan cakupannya per halaman (penuh, efek saja, atau tidak sama sekali di `/studio-hours`); `palet.ts` menurunkan semua token situs dari nuansa Trend di ruang OKLCH dan menaikkan kontrasnya sampai lolos WCAG (diuji `dunia.test.ts` untuk setiap nuansa, terang dan gelap); `pasang.ts` memasang `html[data-trend]` + satu `<style>` dan menyimpannya di perangkat, sehingga skrip di `layout.tsx` bisa memasangnya sebelum halaman digambar; `mesin.ts` efek cuaca di kanvas; `Pemandangan.tsx` latar SVG. Hiasannya di `app/dunia.css`. Seluruhnya dimuat hanya di browser, jadi tidak menambah ukuran Worker. Profil ikut lewat kelas `.tata-ikut` dan bisa dikembalikan dengan "Lihat warna asli".

## Studio Hours: tempat umum dan rumah (migrasi 004)

Dua segmen, dua aturan:

| | Tempat umum (`perpustakaan`, `kafe`, `taman`, `kereta`) | Rumah (`rumah-<kode>`) |
| --- | --- | --- |
| Dengan siapa | orang asing | teman yang diundang atau diterima saat mengetuk |
| Pomodoro | milik tempat, dari jam dinding server (`jadwalTempat`: 50/10, 25/5, 45/15, 100/20); tidak ada tombol mulai/jeda | timer rumah (`RumahTimer`: jangkar + jeda) diatur tuan rumah, atau semua penghuni bila dibebaskan |
| Obrolan | tidak ada, ditolak server (`canChat`); hanya anggukan | ada, disimpan di storage Durable Object (120 terakhir); bisa dikunci selama fokus |
| Masuk | siapa saja | tiket HMAC dari `POST /api/v1/studio/rumah {aksi:"tiket"}` |

- **Protokol** (`src/lib/studio/protocol.ts`) dipakai route Next lokal dan Durable Object. Di rumah, nama/handle/peran selalu dari tiket, bukan dari klien. Tamu berperan `ketuk` tidak menerima isi rumah; tuan rumah melihat mereka di `rumah.pintu` dan mengirim `terima`/`tolak`. Keputusan itu berlaku langsung di DO dan disimpan di Neon lewat API (untuk tiket berikutnya).
- **Tiket** (`src/lib/studio/tiket.ts`): `base64url(json).hmac(AUTH_SECRET)`, berlaku 6 jam, terikat ke satu rumah. Worker memverifikasinya lalu meneruskan identitas ke DO lewat header internal `x-zv-ident` yang selalu ditimpa Worker.
- **Neon** (`db/migrations/004_studio_rumah.sql`): `studio_rumah` (satu per akun, `kunci` = tamu baru mengetuk dulu) dan `studio_rumah_anggota` (`diundang`/`mengetuk`/`anggota`/`ditolak`). Undangan dan ketukan juga menulis `notifications` (`rumah_undangan`, `rumah_ketuk`). Mode demo memakai memori proses (`src/lib/db/studio.ts`).
- **Suasana** (`src/features/studio/suasana/`): tiap tempat dan tiap meja rumah punya warna (`@property` agar gradasi berpindah halus), bingkai halaman SVG (rak buku, kanopi kafe, ranting & rumput, kusen kereta, spiral buku catatan & lampu meja, bezel monitor & papan ketik), partikel kanvas, gaya kartu, dan lambang poligon. Pindah tempat memutar peralihan poligon: lambang lama → tirai penuh layar → lambang baru (semua di-resample ke N titik, `geometry.ts`).
- **Bundel**: halaman Studio Hours dimuat `dynamic(..., { ssr: false })` (`features/studio/Muat.tsx`), jadi kodenya tidak masuk bundel server Worker.

## Deploy ke Cloudflare Workers (OpenNext)

Konfigurasi sudah ada di repo: `wrangler.jsonc` (worker `zavora-web`, entri `worker/index.ts`) dan `open-next.config.ts`. Sejak data dibaca dari Neon, cache Next perlu bisa ditulis: R2 (`NEXT_INC_CACHE_R2_BUCKET`) dengan cache regional, tag cache di Durable Object (`DOShardedTagCache`), dan antrean revalidasi (`DOQueueHandler`). Media karya disimpan di bucket R2 `MEDIA`. Cron tiap jam membangunkan Lambda `zavora-jobs`, dan pukul 03.00 WIB juga memanggil `purge_expired()`.

**Panduan lengkap (push → otomatis live, secrets, migrasi otomatis): [docs/DEPLOY-CLOUDFLARE.md](./docs/DEPLOY-CLOUDFLARE.md).**

Sekali sebelum deploy pertama:

```bash
npx wrangler r2 bucket create zavora-next-cache
npx wrangler r2 bucket create zavora-media
npx wrangler secret put NEON_DB_URL
npx wrangler secret put GOOGLE_CLIENT_ID
npx wrangler secret put GOOGLE_CLIENT_SECRET
npx wrangler secret put AUTH_SECRET        # acak ≥ 32 karakter
npx wrangler secret put RESEND_API_KEY     # opsional, login email
```

Di dashboard Cloudflare, aktifkan juga **AI Crawl Control** (blokir crawler AI) dan **Bot Fight Mode**.

Pengaturan **Workers Builds** (Settings → Build):

| Kolom | Nilai |
|-------|-------|
| Build command | `pnpm run build` (migrasi otomatis bila `MIGRATE_DB_URL` diisi, lalu OpenNext) |
| Deploy command | `npx wrangler deploy` |
| Root directory | `/` (root repo ini) |

`pnpm run cf:build` + `pnpm run cf:deploy` juga jalan, tetapi tanpa migrasi otomatis. Di Workers Builds (`WORKERS_CI=1`), `pnpm run build` menjalankan `opennextjs-cloudflare build` lewat `scripts/build.mjs`. Lokal, `pnpm build` tetap `next build` biasa. `wrangler deploy` mendeteksi OpenNext lalu mendelegasikan ke `opennextjs-cloudflare deploy`. Langkah deploy itu wajib karena menyalin 85 halaman prerender ke cache static assets. Tanpanya setiap halaman dirender ulang per request dan log penuh error `Failed to set to read-only cache`.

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
| 008 | Semua pengalaman 3D punya padanan 2D (`WebGLGate`) | Perangkat tanpa WebGL tidak mengunduh bundel 3D; langit komunitas jadi daftar, rumah jadi denah + catatan arsitek. Dunia juga menurunkan tier kualitas bila FPS < 24 selama 3 detik |
| 009 | Logo selalu dari aset asli | `public/brand` dipotong dari `dark_logo.PNG` & `light_logo.PNG`; ikon mikro memakai path hasil pengukuran bentuk yang sama, bukan elips |
| 011 | Rumah 3D dari file glTF nyata | "3D Floor Plan of Home" oleh Rapid 3D (CC BY 4.0, kredit tampil di viewer); tabrakan dan ruangan di manifest diukur dari denah model |
| 010 | Ruang Studio Hours per Durable Object | Memori isolate tidak dibagi di Workers; `worker/index.ts` menjawab `/api/studio/room`, `next dev`/`next start` memakai route dengan logika yang sama. Satu DO per tempat umum dan per rumah; rumah butuh tiket bertanda tangan |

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

Data seed (bukan unggahan Founding Creators) tetap dibundel sebagai katalog, dan login demo tetap tersedia saat kredensial kosong. Model AI berat (SigLIP/CLAP diganti vektor tersimpan + analisis sinyal di browser), dan pipeline import 3D (model glTF dikompres manual, ruangannya diukur dari denah). Pembayaran, DM, moderasi penuh, dan i18n sengaja belum dibangun.
