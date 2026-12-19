-- 003 · Tata Profil (profil sebagai papan yang disusun sendiri), Tiru tata
-- letak, dan Toko barang langka (dompet koin, nomor seri, edisi terbatas).
-- Semua "expand": tabel dan fungsi baru, tidak mengubah tabel lama.

-- ════════════════════════════════════════════════════════════════════
-- TATA PROFIL
--
-- Satu dokumen JSON per akun: gaya, blok di kisi 12 kolom, tatanan rumah
-- sampai tingkat benda. Divalidasi ketat di Worker (features/tata/schema.ts)
-- sebelum ditulis; di sini hanya pagar ukuran dan versi.
-- ════════════════════════════════════════════════════════════════════

create table if not exists profil_tata (
  user_id      uuid primary key references users(id) on delete cascade,
  doc          jsonb not null check (jsonb_typeof(doc) = 'object' and (doc->>'v') = '1' and pg_column_size(doc) < 98304),
  -- sumber tata letak bila hasil tiru (kredit); null bila disusun sendiri
  tiru_dari    uuid references users(id) on delete set null,
  -- berapa akun yang meniru tata letak ini (dijaga tabel tata_tiru)
  jumlah_tiru  integer not null default 0 check (jumlah_tiru >= 0),
  updated_at   timestamptz not null default now()
);
create index if not exists profil_tata_populer on profil_tata (jumlah_tiru desc, updated_at desc) where jumlah_tiru > 0;

-- Satu akun dihitung sekali per sumber, jadi jumlah tiru tidak bisa digelembungkan dengan meniru berulang.
create table if not exists tata_tiru (
  sumber_id   uuid not null references users(id) on delete cascade,
  peniru_id   uuid not null references users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (sumber_id, peniru_id),
  check (sumber_id <> peniru_id)
);

create or replace function tata_tiru_hitung() returns trigger language plpgsql as $$
begin
  if tg_op = 'INSERT' then
    update profil_tata set jumlah_tiru = jumlah_tiru + 1 where user_id = new.sumber_id;
  elsif tg_op = 'DELETE' then
    update profil_tata set jumlah_tiru = greatest(jumlah_tiru - 1, 0) where user_id = old.sumber_id;
  end if;
  return null;
end $$;

drop trigger if exists tata_tiru_hitung on tata_tiru;
create trigger tata_tiru_hitung after insert or delete on tata_tiru for each row execute function tata_tiru_hitung();

-- ════════════════════════════════════════════════════════════════════
-- TOKO
--
-- Gambar barang ada di kode; tabel ini memegang harga, stok, dan jumlah
-- terjual. Barang terbatas (stok tidak null) tidak pernah ditambah stoknya.
-- Pembelian hanya lewat toko_beli(): satu transaksi, baris barang dikunci,
-- nomor seri = urutan terjual, saldo tidak bisa negatif.
-- ════════════════════════════════════════════════════════════════════

create table if not exists toko_barang (
  id          text primary key check (id ~ '^[a-z]+-[a-z0-9-]{2,40}$'),
  jenis       text not null check (jenis in ('bingkai', 'latar', 'efek', 'benda', 'stiker')),
  kelangkaan  text not null check (kelangkaan in ('biasa', 'langka', 'epik', 'legenda')),
  harga       integer not null check (harga >= 0),
  stok        integer check (stok > 0),
  terjual     integer not null default 0 check (terjual >= 0 and (stok is null or terjual <= stok)),
  aktif       boolean not null default true,
  mulai       timestamptz,
  selesai     timestamptz,
  created_at  timestamptz not null default now()
);

create table if not exists barang_milik (
  user_id     uuid not null references users(id) on delete cascade,
  barang_id   text not null references toko_barang(id),
  serial      integer not null check (serial > 0),
  dipakai     boolean not null default false,
  created_at  timestamptz not null default now(),
  primary key (user_id, barang_id),
  unique (barang_id, serial)
);

create table if not exists dompet (
  user_id     uuid primary key references users(id) on delete cascade,
  saldo       integer not null default 500 check (saldo >= 0),
  updated_at  timestamptz not null default now()
);

create table if not exists dompet_mutasi (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references users(id) on delete cascade,
  delta       integer not null,
  alasan      text not null check (alasan in ('saldo-awal', 'beli', 'hadiah', 'isi-ulang', 'koreksi')),
  ref         text,
  created_at  timestamptz not null default now()
);
create index if not exists dompet_mutasi_user on dompet_mutasi (user_id, created_at desc);

-- Dompet dibuat saat pertama dibutuhkan, dengan saldo awal yang tercatat di mutasi.
create or replace function dompet_pastikan(p_user uuid) returns void language plpgsql as $$
begin
  insert into dompet (user_id, saldo) values (p_user, 500) on conflict (user_id) do nothing;
  if found then
    insert into dompet_mutasi (user_id, delta, alasan) values (p_user, 500, 'saldo-awal');
  end if;
end $$;

create or replace function toko_beli(p_user uuid, p_barang text) returns table (serial integer, saldo integer) language plpgsql as $$
declare
  b toko_barang;
  s integer;
  sisa integer;
begin
  select * into b from toko_barang where id = p_barang for update;
  if not found then raise exception 'item_tidak_ada' using errcode = 'P0001'; end if;
  if not b.aktif or (b.mulai is not null and now() < b.mulai) or (b.selesai is not null and now() > b.selesai) then
    raise exception 'item_tidak_dijual' using errcode = 'P0001';
  end if;
  if exists (select 1 from barang_milik m where m.user_id = p_user and m.barang_id = p_barang) then
    raise exception 'sudah_punya' using errcode = 'P0001';
  end if;
  if b.stok is not null and b.terjual >= b.stok then raise exception 'habis' using errcode = 'P0001'; end if;
  perform dompet_pastikan(p_user);
  update dompet d set saldo = d.saldo - b.harga, updated_at = now() where d.user_id = p_user and d.saldo >= b.harga returning d.saldo into sisa;
  if not found then raise exception 'saldo_kurang' using errcode = 'P0001'; end if;
  update toko_barang t set terjual = t.terjual + 1 where t.id = p_barang returning t.terjual into s;
  insert into barang_milik (user_id, barang_id, serial) values (p_user, p_barang, s);
  insert into dompet_mutasi (user_id, delta, alasan, ref) values (p_user, -b.harga, 'beli', p_barang);
  return query select s, sisa;
end $$;

-- Katalog awal. Harus sama dengan src/features/toko/katalog.ts (dijaga toko.test.ts).
insert into toko_barang (id, jenis, kelangkaan, harga, stok) values
  ('bingkai-monstera', 'bingkai', 'langka', 120, null),
  ('bingkai-neon', 'bingkai', 'langka', 140, null),
  ('bingkai-kawung', 'bingkai', 'langka', 150, null),
  ('bingkai-mahkota', 'bingkai', 'epik', 280, null),
  ('bingkai-orbit', 'bingkai', 'epik', 320, null),
  ('bingkai-garuda', 'bingkai', 'legenda', 900, 100),
  ('latar-hujan', 'latar', 'langka', 160, null),
  ('latar-bintang', 'latar', 'epik', 260, null),
  ('latar-aurora', 'latar', 'epik', 300, null),
  ('latar-mega', 'latar', 'legenda', 750, 150),
  ('efek-kilau', 'efek', 'langka', 120, null),
  ('efek-neon', 'efek', 'langka', 140, null),
  ('efek-pelangi', 'efek', 'epik', 240, null),
  ('efek-glitch', 'efek', 'epik', 260, null),
  ('benda-lampu-lava', 'benda', 'langka', 160, null),
  ('benda-bola-disko', 'benda', 'langka', 180, null),
  ('benda-piringan-emas', 'benda', 'langka', 200, null),
  ('benda-akuarium', 'benda', 'epik', 300, null),
  ('benda-arkade', 'benda', 'epik', 340, null),
  ('benda-garuda-piksel', 'benda', 'epik', 360, 200),
  ('benda-bonsai-emas', 'benda', 'legenda', 800, 100),
  ('benda-kucing-kosmik', 'benda', 'legenda', 1000, 50),
  ('stiker-zavora', 'stiker', 'biasa', 30, null),
  ('stiker-kucing', 'stiker', 'biasa', 40, null),
  ('stiker-batik', 'stiker', 'langka', 100, null),
  ('stiker-holo', 'stiker', 'epik', 220, null)
on conflict (id) do nothing;
