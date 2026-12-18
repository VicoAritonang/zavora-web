# Perlindungan karya di Zavora

Tujuannya: kreator berani mengunggah karyanya. Kami tidak bisa mengendalikan semua hal di perangkat orang lain, jadi strateginya berlapis. Pertama, cegah apa yang bisa dicegah. Kedua, buat pencurian mahal dan bisa dilacak. Ketiga, deteksi dan tindak cepat bila tetap terjadi.

## 1. Kenyataan teknis (hasil riset)

| Pertanyaan | Jawaban jujur |
|---|---|
| Bisakah web memblokir screenshot? | **Tidak.** Browser tidak punya API untuk itu. Satu-satunya pengecualian adalah **video ber-DRM** (EME + Widevine/FairPlay/PlayReady dengan jalur hardware). Banyak alat screenshot OS akan menangkap layar hitam, tapi hasilnya tidak konsisten antar-OS dan alat. Contohnya, alat screenshot bawaan Firefox masih menangkap video Netflix, sementara screenshot macOS menghasilkan area hitam. |
| Di aplikasi native? | Android: `FLAG_SECURE` membuat screenshot dan rekaman menjadi hitam. iOS tidak bisa memblokir screenshot gambar, tapi bisa mendeteksinya (`userDidTakeScreenshotNotification`) dan menyembunyikan konten saat layar direkam (`UIScreen.isCaptured`). FairPlay melindungi video. |
| Gambar dan audio? | Tidak ada DRM praktis untuk gambar di web. Audio ber-DRM bisa dibuat lewat EME, tapi rekaman analog/loopback tetap mungkin. |
| Kesimpulan vendor dan industri | Gabungkan pembatasan akses dengan **tanda air** (terlihat dan forensik) supaya kebocoran bisa dilacak ke sumbernya. |

Karena itu Zavora **tidak menjanjikan "anti-screenshot"**. Yang kami janjikan: file asli tidak pernah disajikan ke siapa pun, setiap tampilan bertanda, salinan bisa dilacak, dan unggahan ulang dihentikan.

## 2. Lapisan yang sudah diterapkan

### Server (tidak bisa dilewati dari browser)

| Lapisan | Di mana | Efek |
|---|---|---|
| **File asli disimpan privat, tidak pernah disajikan** | S3 `orig/` + Lambda `media-processor` | Browser mengunggah berkas asli langsung ke bucket S3 privat (presigned POST, satu kunci, ukuran dan jenis dikunci policy). Asli disimpan sebagai bukti kepemilikan (Glacier IR setelah 30 hari) dan tidak punya jalur baca publik. Yang disajikan hanya turunan dari R2. Mode lokal tanpa AWS: turunan dibuat di browser seperti sebelumnya. |
| **Tanda air dibuat di server** | `aws-backend/media-processor` | Lambda membuat ulang semua turunan (WebP 1600/960/480 px, kartu OG, poster, video 720p, audio 128 kbps) dan menanam tanda air `© @handle · zavora`. Memanggil API langsung tidak bisa melewati tanda air. Video: tanda air tertanam di setiap bingkai saat encode. |
| **Isi berkas diperiksa** | Lambda (`sniff.mjs`) | Magic bytes harus cocok dengan jenis yang dijanjikan. `.exe` berganti nama `.jpg` ditolak (`mime-mismatch`) dan dihapus. Durasi video maks 10 menit. |
| **EXIF/GPS dihapus** | sama | Encode ulang lewat canvas membuang metadata lokasi. |
| **Tanda air tertanam** (opsional, default aktif) | sama | “© @handle · zavora” ditanam di piksel turunan tampilan, jadi tetap ada walau gambarnya diunduh. |
| **URL bertanda tangan berumur pendek** | `lib/media/sign.ts`, `api/media/[...key]` | HMAC per kunci, berlaku 1–2 jam. Tautan yang disebar keluar mati sendiri. DB menyimpan kunci, bukan URL. |
| **Anti-hotlink** | `api/media` | `Cross-Origin-Resource-Policy: same-site` membuat browser menolak menampilkan media kita di situs lain. Request `Sec-Fetch-Site: cross-site` ditolak. |
| **Hanya turunan yang bisa dilayani** | `api/media` | Hanya kunci `pub/…`. Prefiks lain tidak pernah dijawab. |
| **Audio/video sebagai stream** | `api/media` (Range) | Diputar per potongan, tidak ada tautan unduh. `controlsList="nodownload"`, PiP dimatikan. |
| **Bukti karya** | `media_assets.sha256` | Sidik SHA-256 berkas asli (dihitung di server) dan waktu unggah tersimpan sebagai bukti kepemilikan saat sengketa. |
| **Unggah ulang terdeteksi di server** | webhook `api/internal/media` | sha256 identik atau dHash ≤ 6 bit dari karya orang lain: komposer menampilkan dialog "ini karyaku". Bila tetap tayang tanpa pernyataan itu, laporan moderasi dibuat otomatis. |
| **Streaming bersegmen** | `api/media` (playlist `.m3u8`) | Video dan musik hasil Lambda punya HLS. Playlist ditulis ulang saat disajikan sehingga setiap segmen bertanda tangan sendiri; pemutar video tidak memuat tautan berkas utuh. |
| **Deteksi unggah ulang** | `api/v1/karya` + `media_assets.phash` | dHash 64-bit dihitung di perangkat. Unggahan yang identik (sha256) atau sangat mirip (jarak Hamming ≤ 6) dengan karya orang lain ditahan, lalu pengunggah diminta konfirmasi dan karyanya masuk tinjauan. |
| **Laporan pelanggaran** | `api/v1/reports`, tabel `reports` | Alasan: repost, plagiat, AI tanpa label, spam. Masuk antrean moderasi. |
| **Tolak pelatihan AI** | `app/robots.ts`, header di `next.config.ts`, `public/_headers`, `/.well-known/tdmrep.json` | Crawler AI (GPTBot, ClaudeBot, CCBot, Google-Extended, Applebot-Extended, Bytespider, Meta-ExternalAgent, PerplexityBot, dll.) ditolak di robots.txt. `X-Robots-Tag: noai, noimageai`. `tdm-reservation: 1` (reservasi TDM, EU DSM Pasal 4). |
| **Anti-pembingkaian** | `next.config.ts` | `frame-ancestors 'self'`: halaman Zavora tidak bisa dibingkai situs lain. |

### Browser (efek jera, bisa dilewati orang yang niat)

| Lapisan | Di mana | Efek |
|---|---|---|
| **Tanda air penonton** | `ViewerMark` di tampilan penuh | Pola tipis “dilihat @penonton · karya @kreator”. Screenshot yang bocor menunjukkan siapa pengambilnya. Ini penangkal paling efektif untuk screenshot. |
| Klik kanan, seret, tahan lama dimatikan pada media | `ContentShield`, CSS `[data-protect-zone]` | Menutup jalur “Simpan gambar sebagai…” yang paling umum. |
| Pintasan screenshot terdeteksi | `ContentShield` | PrintScreen, ⌘⇧3/4/5, dan Win+Shift+S mengaburkan media sesaat. Ctrl/⌘+P dan mode cetak menyembunyikan media. Isi clipboard setelah PrintScreen diganti. |
| Kehilangan fokus | `ContentShield` | Saat alat potong layar atau aplikasi lain aktif, media dikaburkan sampai fokus kembali. |
| Salin teks karya tulisan | `[data-protect-text]` | Dibatasi 400 karakter dan otomatis diberi atribusi + tautan. |

## 3. Per jenis karya

| Jenis | Sekarang | Tahap berikut (bila dibutuhkan) |
|---|---|---|
| Gambar, ilustrasi, foto | Turunan 480/960/1600 px bertanda air (server), URL bertanda tangan, tanda air penonton, dHash server | Tanda air **tak terlihat** (frekuensi/DCT) berisi id karya. Tampilkan petak (tile) seperti peta untuk karya resolusi tinggi supaya tidak ada satu file utuh. |
| Musik | Turunan AAC 128 kbps (master tetap privat di S3), HLS bersegmen bertanda tangan + stream Range, sidik SHA-256 | Pemutar audio global masih memakai .m4a progresif; pindahkan ke HLS. HLS terenkripsi AES-128 dengan kunci bertanda tangan. Tanda air audio (inaudible) per sesi. Pratinjau 30 detik untuk rilis berbayar. |
| Video | Sama dengan musik + PiP/unduh dimatikan | **Cloudflare Stream** (signed token + allowlist domain). Untuk konten premium, DRM Widevine/FairPlay lewat penyedia (mis. Mux, VdoCipher). Ini satu-satunya cara memperoleh layar hitam saat screenshot di sebagian besar perangkat. |
| Tulisan dan buku | Atribusi saat menyalin, tanda air penonton | Render halaman berbayar ke canvas. Batasi halaman per sesi. |
| 3D dan web | Pratinjau di Zavora, aset di R2 | Model terkompresi Draco/Meshopt yang hanya dimuat lewat URL bertanda tangan. |

## 4. Langkah operasional sebelum produksi

1. **Cloudflare → AI Crawl Control**: aktifkan blokir crawler AI. robots.txt hanya permintaan, AI Crawl Control yang menegakkannya di jaringan.
2. **Bot Fight Mode** dan aturan **rate limit WAF** untuk `/api/media/*`, misalnya 300 req/menit per IP, untuk menghentikan scraping massal.
3. Isi `AUTH_SECRET` (acak ≥ 32 karakter) sebagai penanda tangan URL media.
4. **Syarat layanan**: kreator tetap memegang hak cipta. Zavora hanya mendapat lisensi untuk menampilkan, dan karya tidak dipakai melatih AI.
5. **Alur takedown** sesuai UU No. 28/2014 tentang Hak Cipta: formulir laporan, tinjauan 2×24 jam, penurunan sementara, dan pemberitahuan ke pengunggah dengan hak keberatan. Simpan log keputusan.
6. Edukasi kreator di halaman bantuan:
   - Opsi **Glaze/Nightshade** sebelum unggah untuk melindungi gaya dari peniruan AI.
   - Unggah resolusi secukupnya.
   - Aktifkan tanda air.

## 5. Rencana berikut (urut dampak)

1. **Content Credentials (C2PA)**: tanda tangan asal-usul di setiap turunan. Penandatanganan dilakukan di server dengan sertifikat tepercaya. Library browser resmi (`@contentauth/c2pa-web`) memperingatkan risiko kunci yang bisa dijangkau JavaScript. Tampilkan lencana “Kredensial konten” di halaman karya.
2. Tanda air tak terlihat per penonton untuk karya berbayar (forensik).
3. Pencarian kemiripan berskala: indeks LSH/BK-tree untuk phash ketika `media_assets` melewati ±100 ribu baris.
4. Pemindaian berkala web publik (reverse image search) untuk karya kreator yang ikut program perlindungan.

### Sumber riset

- [VdoCipher: Screen Capture Blocking](https://www.vdocipher.com/glossary/screen-capture-blocking/)
- [Gumlet: Screen Capture Prevention](https://docs.gumlet.com/docs/screen-capture-prevention)
- [Mozilla Bug 1781122 (perbedaan screenshot DRM antar alat)](https://bugzilla.mozilla.org/show_bug.cgi?id=1781122)
- [Intertrust: Can Screen Capturing Be Prevented?](https://go.intertrust.com/hubfs/assets/I2S/Can-Screen-Capturing-Be-Prevented.pdf)
- [Cloudflare: Control content use for AI training](https://blog.cloudflare.com/control-content-use-for-ai-training/)
- [Cloudflare: Managed robots.txt](https://developers.cloudflare.com/bots/additional-configurations/managed-robots-txt)
- [Cloudflare: AI Audit / AI Crawl Control](https://blog.cloudflare.com/ai-audit-enforcing-robots-txt/)
- [Content Authenticity Initiative: c2pa-web](https://opensource.contentauthenticity.org/docs/c2pa-js/c2pa-web-readme)
