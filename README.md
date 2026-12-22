# Zavora

Platform untuk kreator Indonesia: karya dari banyak medium (gambar, musik, video, buku, 3D, web) hidup dalam satu tempat, disambungkan oleh rasa, bukan oleh genre.

Repo ini adalah versi showcase. Semua fitur di bawah berjalan sungguhan di browser, datanya memakai seed dan media uji.

```bash
pnpm install
pnpm dev     # http://localhost:3000
```

Tanpa kunci API pun aplikasi tetap jalan. Untuk AI penuh, isi `OPENROUTER_API_KEY` (Zavai) dan `OPENAI_API_KEY` (Asisten Kritik) di `.env.local`.

## Stack

| Lapisan | Pilihan | Kenapa cocok untuk Zavora |
|---------|---------|---------------------------|
| Framework | Next.js 16 (App Router), React 19 | Halaman karya dan profil diprerender supaya cepat dibuka, sementara API route menjaga kunci AI tetap di server. |
| Bahasa & validasi | TypeScript, Zod | Karya punya 14 format, jadi tipe yang ketat mencegah salah bentuk data. Zod memvalidasi setiap rencana aksi AI sebelum dijalankan. |
| 3D | Three.js, React Three Fiber, drei | Rumah, galaksi, dan objek ditulis sebagai komponen React. Bundelnya hanya dimuat saat dibutuhkan, dan perangkat tanpa WebGL mendapat padanan 2D. |
| State | Zustand (persist) | Kecil, tersimpan di browser tanpa backend, dan bisa dipanggil dari luar komponen, yang dibutuhkan saat AI atau soft-gate menjalankan aksi. |
| Tampilan | Tailwind CSS 4, Motion | Token desain terpusat menjaga detail tetap konsisten di banyak halaman, dan transisinya halus tanpa menulis animasi manual. |
| Audio | WebAudio | Satu mesin untuk rekaman nyata dan musik prosedural, sekaligus menyediakan data gelombang untuk visual. |
| Hosting | Cloudflare Workers, OpenNext, Durable Objects | Halaman statis dilayani dekat pengguna. Durable Object menyimpan satu state per ruang Studio Hours, yang tidak bisa dilakukan memori Worker biasa. |
| Pengujian | Vitest, Playwright | Unit test untuk algoritma, E2E untuk desktop, mobile, dan 3D. |

## Fitur dan cara kerjanya

**Menemukan karya**

- **Feed Untukmu:** skor dihitung dari kecocokan craft, diskusi yang bermakna, pendatang baru, dan usia karya. Hasilnya disusun ulang supaya format tidak berurutan, dan feed punya akhir.
- **Spektrum Rasa & Titik Silang:** setiap karya punya vektor 12 dimensi. Kemiripan lintas medium dihitung dengan cosine similarity, lengkap dengan alasannya.
- **Mood Pad:** posisi yang digeser menjadi target Rasa, lalu karya tersusun ulang dan lagu paling cocok diputar.
- **Galaksi:** setiap komunitas punya langitnya sendiri. Anggota menyalakan satu bintang sehari, mengirim sinyal bantuan, dan menggambar rasi bergiliran; kegiatan sepekan menyalakan aurora bersama. Bisa diputar ulang dari bintang pertama dan diunduh sebagai poster.

**Menikmati karya**

- **Buku:** halaman bisa ditarik dengan CSS 3D, ada mode spread, tunggal, dan vertikal, serta komentar per halaman.
- **Zavora Adventure:** jelajah model rumah 3D sungguhan dengan mode Jalan, Dollhouse, Denah, dan Tur. Ada tabrakan dinding, posisi matahari nyata (algoritma NOAA), serta ganti lantai dan cat.
- **Karya web:** pratinjau di feed, main langsung di halaman, atau buka situs aslinya.
- **Musik & video:** rekaman nyata diputar lewat WebAudio. Bila gagal dimuat, mesin prosedural mengambil alih.

**Berkarya dan berinteraksi**

- **Buat karya:** gambar atau audio dianalisis di browser untuk mendapat Vektor Rasa, lalu Sambutan Pintar memilih 3 orang untuk menyapa.
- **Komentar & kritik:** kritik punya tiga bagian terstruktur. Asisten hanya menilai kejelasan dan nada, tidak menuliskan kritiknya.
- **Lensa:** alat bantu kritik visual berupa peta nilai, siluet, flip, dan komposisi.
- **Daftar Sesi:** to-do di samping timer Studio Hours. Tiap tugas punya perkiraan jumlah sesi (`~3` saat mengetik), satu tugas aktif menjadi "sedang mengerjakan" yang terlihat orang lain, sesi fokus yang tuntas otomatis menambah titik ke tugas itu, ada perkiraan jam selesai, dan tugas yang belum beres terbawa ke besok.
- **Saku (rail beranda):** dompet kartu berisi semua yang kamu ikuti (Ruang, Crew yang kamu pimpin/ikuti/lamar, Trend, Studio Hours). Satu kartu terbuka, sisanya strip ringkas dengan status hidup; timer yang berjalan (termasuk dari tab lain) ikut tampil. Di layar sempit tampil sebagai deret kartu di atas feed.
- **Studio Hours:** belajar dan berkarya bareng, dua segmen. **Tempat umum** (Perpustakaan, Kafe, Taman, Kereta Malam) bersama orang asing: pomodoro milik tempat dari jam dinding server, tanpa obrolan (cukup mengangguk). **Rumah** bersama teman: meja belajar dan meja kerja, undang teman atau terima yang mengetuk pintu, obrolan, dan timer yang diatur tuan rumah. Tiap tempat punya suasananya sendiri (bingkai halaman, partikel, gaya kartu, suara) dengan peralihan poligon saat berpindah. Monitor kedua dan jendela mengambang mengikuti jendela utama lewat BroadcastChannel.
- **Kristal Fokus & tab yang dibiarkan terbuka:** selama fokus, satu kristal low-poly tumbuh faset demi faset (20 per sesi); sesi tuntas masuk Kebun hari ini dan dihitung hari beruntunnya. Favicon menjadi cincin progres, judul tab menghitung mundur, ada jendela mengambang (Document Picture-in-Picture), notifikasi saat fase berganti, Mode Layar, dan pintasan (Spasi, R, L, M).
- **Komunitas:** Ruang (komunitas kecil), Crew (tim proyek), Jam (tantangan mingguan), Belajar, dan Peluang.
- **Identitas Ruang:** tiap Ruang punya bendera (bentuk, pola, warna, lambang), warna halaman, tekstur latar, huruf judul, gaya sampul, motto, salam penyambut, sebutan anggota & host, lagu tema, dan urutan blok sendiri. Diatur lewat Studio Identitas; bendera ikut tampil di daftar Ruang dan rail.
- **Peluang sebagai Crew:** ketua mengibarkan panji dan membuka kursi di meja bundar (`/crew/buka`). Kreator mengirim kartu kreator (karya di depan, alamat di belakang) yang disegel dalam amplop dan terbang ke meja ketua. Di Markas Ketua (`/crew/markas`) kartu digeser kanan untuk diterima ke kursi, kiri untuk disimpan.
- **Rumah Kreator (profil):** profil berupa rumah dengan empat ruangan yang digeser seperti lobi game: Studio (pemilik terlihat bekerja di meja saat online, mengikuti Studio Hours), Galeri, Rak Prestasi (piala Trend + medali Signal), dan Ruang Tamu (buku tamu, benda yang membuka Spotify/YouTube/Instagram/TikTok). Pemilik menata dinding, lantai, jendela, cahaya, perabot, bingkai, penghuni, dan urutan ruangan.
- **Profil:** poster identitas (nama, bio) dan Kartu Kreator dua sisi dengan segel yang dihitung dari @, lalu kartu tautan ke 20 platform (Spotify, Apple Music, SoundCloud, Bandcamp, YouTube, TikTok, Twitch, Instagram, Facebook, X, Threads, LinkedIn, Behance, Dribbble, Pinterest, GitHub, KaryaKarsa, Saweria, Trakteer, situs sendiri). Cukup tempel alamatnya: nama, foto, dan karya terbaru diambil otomatis menjadi kartu khas tiap platform yang selalu mengisi bloknya dengan pas. Lagu, album, dan video bisa diputar di tempat setelah diklik.
- **Bagikan profil:** kartu Story Instagram 1080×1920 dibuat di browser (segel + kode QR), tombol bagikan bawaan HP, tautan ke WhatsApp/X/Facebook/Threads/Telegram/LinkedIn, dan langkah menaruh tautan di bio Instagram.
- **Tata Profil:** profil adalah papan yang disusun sendiri seperti menata base: 22 jenis blok (Identitas, Kartu Kreator, Proyek, Terbuka untuk, Angka, Alat, Tanya jawab, Waktu, Tautan, Rumah, Karya, Empat Favorit, Pengaruh, Kurasi, Teks, Sedang, Perjalanan, Etalase, Pemutar, Hiasan, Signal, Crew) di kisi 12 kolom. Di Mode Tata blok diseret, diubah ukurannya, dan blok lain terdorong; ada urungkan/ulangi dan simpan otomatis. Gaya bebas: 10 gaya siap pakai, 6 warna, 11 huruf, sudut, gaya kartu, 12 latar, animasi masuk, dan suasana bergerak.
- **Tiru tata letak:** seperti menyalin denah base. Gaya dan susunan ikut, isi pribadi tidak; sumbernya dicantumkan dan jumlah tirunya terlihat. Galeri di `/gaya`.
- **Rumah tingkat benda:** setiap benda di empat ruangan bisa dipindah, diperbesar, diwarnai, diganti variannya, dibalik, dipindah ke depan/belakang perabot, digandakan, dan dihapus (16 benda gratis + 8 benda langka).
- **Toko (`/toko`):** Koin Zavora (500 untuk akun baru), barang langka bernomor seri dan edisi terbatas: bingkai avatar, latar bergerak, efek nama, benda rumah, dan stiker. Pembelian atomik di database (`toko_beli`).
- **Kartu Kreator & Proyek:** kartu dua sisi yang miring mengikuti kursor, dengan segel guilloche khas tiap @; panggung proyek dengan delapan sampul bergerak yang digambar kode. Blok yang belum diisi tidak terlihat oleh pengunjung.
- **Dunia Trend:** begitu ikut sebuah Trend, seluruh aplikasi (kecuali Studio Hours) berganti pemandangan, warna, hiasan, efek, dan peralihan mengikuti temanya. Bisa diatur atau dilepas dari tombol di bilah atas.
- **@handle & halaman tautan:** @ bisa diganti seperti Instagram (identitas akun tetap uuid, @ lama ditahan 14 hari dan dialihkan). Beberapa halaman link-in-bio per akun (`zavora.id/@raka/komisi`); halaman utama tampil sebagai landing di profil.

**Sistem**

- **Zavai (Ctrl+K):** asisten yang menjalankan aksi, bukan menulis paragraf. Perintah umum ditangani parser lokal, sisanya oleh LLM yang menghasilkan rencana aksi tervalidasi. Daftar ruangan masuk ke schema, jadi AI tidak bisa mengarang ruangan.
- **Akun demo:** semua cara masuk langsung menjadi **Zavora Demo**. Aksi yang tertunda saat masih tamu dijalankan otomatis setelah masuk.
- **Logo Hidup:** piksel asli logo dipisah menjadi dua bentuk dan dianimasikan tanpa WebGL.
- **Tur halaman ("?"):** setiap halaman utama punya tombol "?" yang menyorot fitur aslinya satu per satu langsung di halaman, dengan Lanjut/Kembali. Sorotannya lubang poligon yang berubah wujud dari fitur ke fitur. Tidak ada segmen atau video penjelas di halaman.
- **Gerak poligon** (gaya Claude Motion) dipakai sebagai animasi di web: peralihan tempat Studio Hours, sorotan tur, bentuk rasa yang berubah wujud. Penjelas beradegan hanya dipakai untuk menjelaskan arti data karya tertentu (Bentuk Rasa di Jelajah), dibuka dari "Apa ini?". Lihat [TEKNIS.md](./TEKNIS.md#gerak-poligon-dan-tur-halaman).

## Yang masih simulasi

Login (Google + kode email), unggahan karya, dan interaksi tersimpan di Neon bila `.env` diisi (lihat [TEKNIS.md](./TEKNIS.md#database-neon-login-dan-cache)). Tanpa itu aplikasi berjalan sebagai showcase dengan akun demo. Katalog kreator dan karya contoh masih berupa seed. Model AI berat diganti vektor tersimpan dan analisis sinyal di browser. Pembayaran, DM, dan moderasi penuh belum dibangun. Rinciannya ada di halaman `/tentang`.

## Kredit

Model rumah 3D: ["3D Floor Plan of Home, Apartment, Office, Layout"](https://sketchfab.com/3d-models/3d-floor-plan-of-home-apartment-office-layout-506ed4379b5940a793e652c1b7c0d836) oleh Rapid 3D (CC BY 4.0). Kredit media uji lainnya tampil di halaman detail tiap karya.

Panduan deploy, keputusan arsitektur, dan pengujian ada di [TEKNIS.md](./TEKNIS.md).
