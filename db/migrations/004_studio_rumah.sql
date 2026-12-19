-- 004 · Studio Hours: Rumah (belajar bareng teman).
-- Tempat umum (perpustakaan, kafe, taman, kereta) tidak butuh tabel: jadwalnya
-- jam dinding dan kehadirannya hidup di Durable Object. Rumah butuh: siapa
-- pemiliknya, siapa yang diundang, siapa yang mengetuk pintu.
-- Obrolan dan timer rumah disimpan di storage Durable Object per rumah
-- (worker/index.ts), bukan di sini, supaya tiap pesan tidak menulis ke Neon.
-- Semua "expand": tabel baru, tidak mengubah tabel lama.

create table if not exists studio_rumah (
  kode        text primary key check (kode ~ '^[a-z0-9]{10}$'),
  pemilik_id  uuid not null unique references users(id) on delete cascade,
  nama        text not null check (char_length(nama) between 1 and 40),
  -- terkunci: tamu yang belum diundang mengetuk dulu; terbuka: siapa pun yang punya tautan langsung masuk
  kunci       boolean not null default true,
  dibuat      timestamptz not null default now(),
  diubah      timestamptz not null default now()
);

create table if not exists studio_rumah_anggota (
  kode     text not null references studio_rumah(kode) on delete cascade,
  user_id  uuid not null references users(id) on delete cascade,
  status   text not null check (status in ('diundang', 'mengetuk', 'anggota', 'ditolak')),
  oleh     uuid references users(id) on delete set null,
  dibuat   timestamptz not null default now(),
  diubah   timestamptz not null default now(),
  primary key (kode, user_id)
);
-- "undangan untukku" dan "rumah yang pernah kumasuki"
create index if not exists studio_rumah_anggota_user on studio_rumah_anggota (user_id, status, diubah desc);
-- batas undangan per jam per pengundang
create index if not exists studio_rumah_anggota_oleh on studio_rumah_anggota (oleh, dibuat desc);
