/**
 * Isi tur tiap halaman. `target` adalah pemilih CSS (biasanya `[data-tur=…]`)
 * ke fitur aslinya; null = langkah pembuka di tengah layar. Langkah yang
 * targetnya tidak ada di layar dilewati otomatis, jadi satu tur bisa dipakai
 * untuk tamu dan pengguna yang sudah masuk.
 */

export interface Langkah {
  target: string | null;
  judul: string;
  isi: string;
}

export interface Tur {
  judul: string;
  langkah: Langkah[];
}

const t = (id: string) => `[data-tur="${id}"]`;

export const TUR = {
  "studio-umum": {
    judul: "Studio Hours",
    langkah: [
      { target: null, judul: "Belajar bareng, diam-diam", isi: "Tur singkat Studio Hours. Pakai tombol Lanjut atau panah kanan di papan ketik." },
      { target: t("segmen"), judul: "Dua segmen", isi: "Tempat umum untuk belajar bareng orang asing. Rumah untuk belajar bareng teman yang kamu undang, lengkap dengan obrolan." },
      { target: t("pilih-tempat"), judul: "Pilih tempat", isi: "Perpustakaan, kafe, taman, atau kereta malam. Tiap tempat punya suasana, suara, dan jadwal pomodoronya sendiri." },
      { target: t("waktu"), judul: "Timer milik tempat", isi: "Tidak ada tombol mulai di sini. Jadwalnya mengikuti jam server, sama untuk semua orang di tempat ini. Cukup duduk dan tulis apa yang sedang kamu kerjakan." },
      { target: t("adegan"), judul: "Siapa yang sedang di sini", isi: "Avatar bertitik hijau tersambung langsung. Klik mereka untuk mengangguk, tanpa kata." },
      { target: t("jadwal"), judul: "Jadwal tiga jam ke depan", isi: "Blok fokus dan istirahat tempat ini. Garis putih adalah sekarang." },
      { target: t("kabar"), judul: "Tanpa obrolan", isi: "Tempat umum sengaja hening. Anggukan untukmu dan siapa yang baru datang muncul di sini." },
      { target: t("daftar-sesi"), judul: "Daftar sesi", isi: "Tulis tugas dengan perkiraan sesi, misalnya ~3. Setiap sesi fokus yang tuntas menambah satu titik ke tugas yang sedang dikerjakan." },
      { target: t("kristal"), judul: "Kristal Fokus", isi: "Setiap sesi tuntas menumbuhkan satu kristal di kebun harianmu." },
      { target: t("alat-tab"), judul: "Untuk tab yang terbuka seharian", isi: "Suara latar, Mode Layar, timer mengambang, monitor kedua, dan kabar saat fase berganti." },
    ],
  },
  "studio-rumah": {
    judul: "Rumah",
    langkah: [
      { target: t("segmen"), judul: "Segmen Rumah", isi: "Rumah untuk belajar bareng teman. Tempat umum tetap ada untuk belajar bareng orang asing." },
      { target: t("rumahmu"), judul: "Rumahmu", isi: "Satu rumah per akun, berisi meja belajar dan meja kerja. Bangun lalu salin tautannya untuk teman." },
      { target: t("rumah-teman"), judul: "Rumah teman", isi: "Undangan dan rumah yang pernah kamu masuki ada di sini. Punya tautan rumah teman? Tempel di bawah untuk mengetuk pintunya." },
    ],
  },
  rumah: {
    judul: "Di dalam rumah",
    langkah: [
      { target: t("meja"), judul: "Meja belajar atau meja kerja", isi: "Pindah meja kapan saja. Suasana halaman ikut berganti, dan temanmu melihatmu pindah." },
      { target: t("adegan"), judul: "Satu ruangan bersama", isi: "Yang fokus duduk di mejanya, yang istirahat pindah ke sofa." },
      { target: t("waktu"), judul: "Timer bersama", isi: "Diatur tuan rumah, atau semua penghuni bila tuan rumah membebaskannya. Semua orang di rumah melihat angka yang sama." },
      { target: t("obrolan"), judul: "Obrolan rumah", isi: "Obrolan tersimpan untuk rumah ini. Tuan rumah bisa menguncinya selama fase fokus." },
      { target: t("penghuni"), judul: "Penghuni dan pintu", isi: "Yang mengetuk pintu muncul di sini untuk diterima atau ditolak. Undang teman dari tombol di bawahnya." },
      { target: t("setelan"), judul: "Setelan rumah", isi: "Kunci pintu, hening saat fokus, dan siapa yang boleh mengatur timer." },
    ],
  },
  trends: {
    judul: "Trends",
    langkah: [
      { target: t("bulan"), judul: "Satu tema tiap bulan", isi: "Pilih bulan untuk melihat temanya, yang sedang berjalan, yang segera dibuka, atau pemenang bulan lalu." },
      { target: t("panggung"), judul: "Suasana trend", isi: "Setiap tema punya suasana, efek, dan pialanya sendiri." },
      { target: t("tampilan"), judul: "Ubah tampilan", isi: "Pilih nuansa warna dan intensitas efek sesukamu. Hanya mengubah tampilan di layarmu." },
      { target: t("ikut"), judul: "Ikut dan kirim entri", isi: "Semua craft boleh, solo atau bareng Crew. Begitu ikut, seluruh Zavora berganti suasana mengikuti temanya." },
      { target: "[data-dunia-tombol]", judul: "Suasana di mana-mana", isi: "Ganti nuansa dan ramainya efek, pindah ke Trend lain, atau kembali ke Zavora biasa. Studio Hours tetap dengan suasananya sendiri." },
      { target: t("klasemen"), judul: "Memimpin sekarang", isi: "Klasemen hidup selama trend berjalan." },
      { target: t("cara-menang"), judul: "Cara menang", isi: "55% suka dari sesama kreator, 45% daya tarik: simpan, bagikan, dan kunjungan. Tanpa juri rahasia." },
      { target: t("lemari"), judul: "Lemari Piala", isi: "Piala tiap bulan berbeda. Peserta mendapat lencana walau tidak menang." },
    ],
  },
  jelajah: {
    judul: "Jelajah",
    langkah: [
      { target: t("cari"), judul: "Cari dengan kalimat biasa", isi: "Judul, kota, tag, atau suasana seperti “sore hujan di Bandung”." },
      { target: t("mood"), judul: "Mood Pad", isi: "Geser titik rasa, dan karya disusun ulang menurut rasanya. Tekan “Apa ini?” di panel rasa untuk melihat cara membacanya." },
      { target: t("saring"), judul: "Saring format dan craft", isi: "Gabungkan beberapa format dan craft sekaligus. Filter aktif muncul sebagai chip yang bisa dilepas." },
      { target: t("susunan"), judul: "Cara memajang", isi: "Aliran, dinding galeri, rak buku, etalase, contact sheet, daftar putar, atau banding dua karya." },
      { target: t("hasil"), judul: "Buka tanpa login", isi: "Lagu bisa diputar, game bisa dimainkan, buku bisa dibaca langsung." },
      { target: t("ke-galaksi"), judul: "Jelajah Galaksi", isi: "Setiap komunitas punya langit yang dinyalakan anggotanya sendiri." },
    ],
  },
  "ruang-daftar": {
    judul: "Ruang",
    langkah: [
      { target: t("ruang-pertama"), judul: "Ruang kecil per craft dan kota", isi: "Setiap Ruang punya host, bendera, dan salamnya sendiri. Lebih dekat daripada satu obrolan raksasa." },
      { target: t("gabung"), judul: "Gabung", isi: "Host menyapamu di thread Sambutan, dan karya pertamamu dijamin dibalas manusia dalam 24 jam." },
    ],
  },
  ruang: {
    judul: "Di dalam Ruang",
    langkah: [
      { target: t("ruang-sampul"), judul: "Identitas Ruang", isi: "Bendera, sebutan host dan anggota, serta warnanya ditata oleh Ruang itu sendiri." },
      { target: t("gabung"), judul: "Gabung", isi: "Setelah bergabung, Ruang muncul di Saku dan feed Ruangku." },
      { target: t("atur-identitas"), judul: "Atur identitas", isi: "Host bisa mengganti bendera, huruf, latar, dan sebutan." },
      { target: t("langit"), judul: "Langit komunitas", isi: "Nyalakan satu bintang sehari, minta bantuan, atau lanjutkan rasi yang digambar bergiliran." },
      { target: t("ringkasan"), judul: "Yang kamu lewatkan", isi: "Ringkasan mingguan dari obrolan, disetujui host dan menautkan ke balasan aslinya." },
      { target: t("bagian"), judul: "Obrolan, karya, event, tentang", isi: "Semua isi Ruang dalam empat bagian." },
    ],
  },
  crew: {
    judul: "Crew",
    langkah: [
      { target: t("crew-aksi"), judul: "Kumpulkan crew", isi: "Buka kursi untuk peran yang kamu butuhkan, kelola lamaran di Markas Ketua, atau minta Zavai menyusun draf crew." },
      { target: t("crew-pertama"), judul: "Kartu crew", isi: "Tujuan, tenggat, dan craft yang terlibat. Batang di bawah menunjukkan kursi yang terisi dan yang masih kosong." },
    ],
  },
  peluang: {
    judul: "Peluang",
    langkah: [
      { target: t("peluang-aksi"), judul: "Dua arah", isi: "Kumpulkan crew sendiri, atau kirim kartu kreator ke kursi yang kosong." },
      { target: t("meja-ketua"), judul: "Meja ketua", isi: "Kartu kreator: karya sebagai bukti, alamat di baliknya. Ketua membalik kartunya, lalu menerimanya ke meja." },
      { target: t("crew-terbuka"), judul: "Crew yang mengumpulkan tim", isi: "Pilih kursi yang cocok dengan craft-mu." },
      { target: t("studio-brand"), judul: "Studio dan brand", isi: "Lowongan tim dari studio dan brand, dengan kursi Ramah Pemula." },
    ],
  },
  belajar: {
    judul: "Belajar",
    langkah: [
      { target: t("minta-belajar"), judul: "Minta belajar", isi: "Tulis yang ingin kamu pelajari secara publik. Yang lain menandai “aku juga mau”." },
      { target: t("sesi"), judul: "Sesi dengan mentor", isi: "Mentor membuka sesi saat banyak yang menunggu." },
      { target: t("jalur"), judul: "Jalur belajar", isi: "Beberapa minggu, dengan karya komunitas sebagai contoh." },
    ],
  },
  langit: {
    judul: "Langit komunitas",
    langkah: [
      { target: null, judul: "Langit yang dinyalakan bersama", isi: "Setiap cahaya di sini adalah kabar seseorang di komunitas ini. Geser untuk berkeliling, cubit atau gulir untuk mendekat." },
      { target: t("langit-nyala"), judul: "Satu bintang per hari", isi: "Tulis satu kalimat tentang hari ini, atau minta bantuan. Bintangmu menyala di tempat yang kamu pilih." },
      { target: t("langit-rasi"), judul: "Rasi estafet", isi: "Satu gambar yang dikerjakan bergiliran. Isi satu titik, lalu tunggu orang lain menjawabnya." },
      { target: t("langit-cahaya"), judul: "Cahaya pekan ini", isi: "Semua bintang, sinar, dan titik rasi dihitung bersama. Saat targetnya tercapai, aurora menyala untuk semua orang." },
      { target: t("langit-waktu"), judul: "Putar ulang waktu", isi: "Lihat langit ini tumbuh sejak bintang pertamanya." },
      { target: t("langit-daftar"), judul: "Baca sebagai daftar", isi: "Isi yang sama dalam bentuk teks, lengkap dengan semua tombolnya." },
    ],
  },
  galaksi: {
    judul: "Galaksi",
    langkah: [
      { target: t("galaksi-pertama"), judul: "Satu komunitas, satu langit", isi: "Letak dan warna bintang di kartu ini sama dengan langit aslinya. Ruang yang kamu ikuti tampil paling depan." },
      { target: t("galaksi-suasana"), judul: "Suasana", isi: "Setiap langit punya suasana yang dipilih host-nya. Saring untuk mencari yang sehati." },
      { target: t("galaksi-sinyal"), judul: "Sinyal bantuan", isi: "Orang yang sedang butuh bantuan di semua komunitas. Tawarkan bantuanmu dari sini." },
      { target: t("ke-ruang"), judul: "Cari komunitas", isi: "Bergabung dengan Ruang untuk ikut menyalakan langitnya." },
    ],
  },
  profil: {
    judul: "Profil",
    langkah: [
      { target: t("profil-alat"), judul: "Tata profilmu", isi: "Susun blok, ganti gaya, belanja barang langka di Toko, atau lihat Galeri Gaya." },
      { target: t("tiru"), judul: "Tiru tata letak", isi: "Pakai susunan dan gaya profil ini untuk profilmu. Isinya kamu isi sendiri, dan pemiliknya mendapat kredit." },
      { target: t("papan"), judul: "Papan profil", isi: "Setiap blok disusun pemiliknya sendiri: karya pilihan, kurasi, tautan, rumah, dan lainnya." },
      { target: '[data-jenis="tautan"]', judul: "Tautan", isi: "Spotify, Instagram, YouTube, dan halaman tautan lain milik kreator ini." },
      { target: '[data-jenis="kartunama"]', judul: "Kartu Kreator", isi: "Pola di kartu ini dihitung dari @ pemiliknya, jadi tidak ada dua yang sama. Klik untuk melihat sisi belakangnya." },
      { target: '[data-jenis="proyek"]', judul: "Proyek", isi: "Hal yang dibangun kreator ini, beserta perannya. Pilih judul untuk berpindah." },
      { target: '[data-jenis="rumah"]', judul: "Rumah kreator", isi: "Ruangan-ruangan yang ditata pemiliknya sampai tingkat benda." },
    ],
  },
} satisfies Record<string, Tur>;

export type TurId = keyof typeof TUR;
