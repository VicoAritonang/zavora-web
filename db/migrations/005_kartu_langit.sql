-- 005 · Kartu tautan profil + Langit komunitas (Galaksi versi baru).
-- Semua "expand": tabel baru, tidak mengubah tabel lama. galaxies, planets, dan
-- planet_showcase tetap ada (dibaca untuk nilai awal), jadi versi aplikasi
-- sebelumnya masih jalan selama deploy.

-- ── Kartu tautan profil ─────────────────────────────────────────────
-- Data publik satu akun/karya di platform lain (nama, angka, item), hasil
-- mengambil URL yang ditempel kreator. Satu baris per URL, dipakai bersama:
-- dua kreator yang menautkan album yang sama tidak mengambilnya dua kali.
-- `data` hanya memuat kunci gambar di R2 (pub/kartu/…), bukan URL CDN asing.
create table if not exists kartu_sosial (
  kunci       text primary key check (kunci ~ '^[0-9a-f]{32}$'),
  platform    text not null,
  url         text not null check (char_length(url) <= 500),
  data        jsonb,
  -- menunggu | ok | ditolak (platform menutup diri) | tidak-ada | gagal
  status      text not null default 'menunggu' check (status in ('menunggu', 'ok', 'ditolak', 'tidak-ada', 'gagal')),
  diambil     timestamptz,
  dicoba      timestamptz not null default now()
);

-- ── Langit komunitas ────────────────────────────────────────────────
-- Setiap Ruang punya satu langit. Baris hanya ada bila host sudah menatanya;
-- tanpa baris, langit memakai nilai bawaan dari planet lama atau dari Ruang.
create table if not exists langit (
  ruang_slug  text primary key references ruang(slug) on delete cascade,
  nama        text not null check (char_length(nama) between 1 and 40),
  kalimat     text not null default '' check (char_length(kalimat) <= 140),
  -- suasana langit: id tema (features/galaksi/themes)
  tema        text not null,
  look        jsonb not null,
  -- karya yang disematkan host; tampil sebagai bintang emas
  sematan     text[] not null default '{}' check (cardinality(sematan) <= 12),
  diubah      timestamptz not null default now()
);

-- Satu anggota, satu bintang per hari (tanggal WIB). Aturan itu ada di
-- database, bukan hanya di aplikasi: dua tab yang menekan bersamaan tetap
-- menghasilkan satu bintang.
create table if not exists bintang (
  id          text primary key check (id ~ '^b_[a-z2-7]{12}$'),
  ruang_slug  text not null references ruang(slug) on delete cascade,
  user_id     uuid not null references users(id) on delete cascade,
  hari        date not null default ((now() at time zone 'Asia/Jakarta')::date),
  jenis       text not null check (jenis in ('kabar', 'karya', 'sinyal')),
  kalimat     text not null default '' check (char_length(kalimat) <= 140),
  karya_id    text references karya(id) on delete set null,
  -- koordinat langit −1000..1000 (pusat = planet komunitas)
  x           smallint not null check (x between -1000 and 1000),
  y           smallint not null check (y between -1000 and 1000),
  warna       smallint not null check (warna between 0 and 11),
  sinar       int not null default 0,
  -- sinyal yang sudah terjawab berhenti berdenyut
  terjawab    timestamptz,
  dibuat      timestamptz not null default now(),
  unique (ruang_slug, user_id, hari)
);
create index if not exists bintang_ruang on bintang (ruang_slug, dibuat desc);
create index if not exists bintang_user on bintang (user_id, dibuat desc);

-- Menyinari bintang orang lain (tanpa kata) atau menjawab sinyalnya.
create table if not exists bintang_sinar (
  bintang_id  text not null references bintang(id) on delete cascade,
  user_id     uuid not null references users(id) on delete cascade,
  bantu       boolean not null default false,
  dibuat      timestamptz not null default now(),
  primary key (bintang_id, user_id)
);

create or replace function bintang_hitung_sinar() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    update bintang set sinar = sinar + 1 where id = new.bintang_id;
  elsif tg_op = 'DELETE' then
    update bintang set sinar = greatest(sinar - 1, 0) where id = old.bintang_id;
  end if;
  return null;
end $$;
drop trigger if exists bintang_sinar_hitung on bintang_sinar;
create trigger bintang_sinar_hitung after insert or delete on bintang_sinar for each row execute function bintang_hitung_sinar();

-- Rasi estafet: satu bentuk, banyak tangan. Titik ke-n menjawab titik ke-(n−1).
create table if not exists rasi (
  id          text primary key check (id ~ '^r_[a-z2-7]{12}$'),
  ruang_slug  text not null references ruang(slug) on delete cascade,
  pembuka     uuid references users(id) on delete set null,
  bentuk      text not null,
  judul       text not null check (char_length(judul) between 1 and 60),
  ajakan      text not null default '' check (char_length(ajakan) <= 200),
  jumlah      smallint not null check (jumlah between 3 and 16),
  dibuat      timestamptz not null default now(),
  selesai     timestamptz
);
create index if not exists rasi_ruang on rasi (ruang_slug, dibuat desc);
-- satu Ruang mengerjakan satu rasi dalam satu waktu
create unique index if not exists rasi_berjalan on rasi (ruang_slug) where selesai is null;

create table if not exists rasi_titik (
  rasi_id     text not null references rasi(id) on delete cascade,
  -- kunci utama mencegah dua orang mengisi titik yang sama
  urut        smallint not null check (urut >= 0),
  user_id     uuid not null references users(id) on delete cascade,
  kalimat     text not null default '' check (char_length(kalimat) <= 140),
  karya_id    text references karya(id) on delete set null,
  dibuat      timestamptz not null default now(),
  primary key (rasi_id, urut)
);
