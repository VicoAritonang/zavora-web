-- 002 · @handle ala Meta, multi-galaksi komunitas, halaman tautan (link-in-bio).
-- Semua perubahan bersifat "expand" (tabel baru, kolom dengan default), jadi
-- Worker versi lama tetap jalan selama rilis bertahap.

-- ════════════════════════════════════════════════════════════════════
-- @HANDLE
--
-- users.id (uuid) adalah identitas permanen; semua relasi memakainya.
-- handle hanyalah alias yang boleh diganti, seperti username Instagram
-- dan @handle YouTube:
--   • maksimal 2 kali ganti per 14 hari (handle_changes),
--   • handle lama ditahan 14 hari untuk pemiliknya: hanya dia yang bisa
--     mengambilnya kembali, dan tautan lama dialihkan ke handle baru,
--   • setelah masa tahan, handle lama dilepas dan boleh dipakai orang lain.
-- ════════════════════════════════════════════════════════════════════

-- Tidak boleh ada titik berurutan (aturan Instagram). NOT VALID: hanya untuk
-- tulisan baru, baris lama tidak diperiksa ulang.
do $$ begin
  alter table users add constraint users_handle_dots check (handle::text !~ '\.\.') not valid;
exception when duplicate_object then null; end $$;

create table if not exists handle_history (
  handle      citext primary key,
  user_id     uuid not null references users(id) on delete cascade,
  changed_at  timestamptz not null default now(),
  hold_until  timestamptz not null
);
create index if not exists handle_history_user on handle_history (user_id, changed_at desc);
create index if not exists handle_history_hold on handle_history (hold_until);

create table if not exists handle_changes (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references users(id) on delete cascade,
  old_handle  citext not null,
  new_handle  citext not null,
  created_at  timestamptz not null default now()
);
create index if not exists handle_changes_user on handle_changes (user_id, created_at desc);

-- Nama yang tidak boleh dipakai siapa pun (rute, merek, peran resmi).
-- Daftar utamanya ada di src/lib/core/handle.ts; tabel ini untuk tambahan
-- dari tim tanpa rilis kode.
create table if not exists reserved_handles (
  handle      citext primary key,
  reason      text not null default ''
);

/**
 * Ganti handle secara atomik. Mengembalikan handle lama.
 * Galat (SQLSTATE P0001) membawa kode di MESSAGE: taken | held | reserved |
 * invalid | limit | same. Validasi bentuk juga dijalankan di aplikasi.
 */
create or replace function change_handle(p_user uuid, p_new citext, p_hold_days int default 14, p_limit int default 2)
returns citext language plpgsql as $$
declare
  old citext;
  recent int;
begin
  select handle into old from users where id = p_user for update;
  if old is null then raise exception 'invalid'; end if;
  if old = p_new then raise exception 'same'; end if;
  if p_new::text !~ '^[a-z0-9][a-z0-9._]{1,28}[a-z0-9]$' or p_new::text ~ '\.\.' then raise exception 'invalid'; end if;
  if exists (select 1 from reserved_handles where handle = p_new) then raise exception 'reserved'; end if;
  if exists (select 1 from users where handle = p_new and id <> p_user) then raise exception 'taken'; end if;
  if exists (select 1 from handle_history where handle = p_new and user_id <> p_user and hold_until > now()) then raise exception 'held'; end if;

  select count(*) into recent from handle_changes where user_id = p_user and created_at > now() - make_interval(days => p_hold_days);
  if recent >= p_limit then raise exception 'limit'; end if;

  -- Handle lama ditahan untuk pemiliknya; handle baru (bila miliknya dulu) tidak lagi ditahan.
  insert into handle_history (handle, user_id, changed_at, hold_until)
    values (old, p_user, now(), now() + make_interval(days => p_hold_days))
    on conflict (handle) do update set user_id = excluded.user_id, changed_at = excluded.changed_at, hold_until = excluded.hold_until;
  delete from handle_history where handle = p_new;
  update users set handle = p_new where id = p_user;
  insert into handle_changes (user_id, old_handle, new_handle) values (p_user, old, p_new);
  return old;
end $$;

-- ════════════════════════════════════════════════════════════════════
-- GALAKSI
--
-- Galaksi = tema yang dikurasi tim kreatif. Planet = komunitas (Ruang) yang
-- mendirikan planet di galaksi itu. Asteroid = anggota Ruang yang memilih
-- tampil, beserta karyanya.
--
-- Setiap galaksi dibaca dan dicache sendiri-sendiri (tag galaksi:<slug>,
-- planet:<id>), jadi perubahan atau lonjakan di satu galaksi tidak
-- menyentuh galaksi lain. Asteroid dimuat per planet, saat planet didekati.
-- ════════════════════════════════════════════════════════════════════

create table if not exists galaxies (
  slug          text primary key check (slug ~ '^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$'),
  name          text not null check (length(name) between 1 and 60),
  tagline       text not null default '',
  description   text not null default '',
  -- id modul tema visual di klien (src/features/galaksi/themes)
  theme         text not null,
  -- bobot Spektrum Rasa, untuk Zavai ("bawa aku ke yang hangat")
  rasa          jsonb not null default '{}',
  status        text not null default 'live' check (status in ('draft', 'live', 'archived')),
  max_planets   smallint not null default 24 check (max_planets between 1 and 64),
  position      smallint not null default 0,
  starts_at     timestamptz,
  ends_at       timestamptz,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index if not exists galaxies_live on galaxies (position) where status = 'live';
drop trigger if exists galaxies_touch on galaxies;
create trigger galaxies_touch before update on galaxies for each row execute function touch_updated_at();

create table if not exists planets (
  id            text primary key check (id ~ '^p_[a-z2-7]{12}$'),
  galaxy_slug   text not null references galaxies(slug) on delete cascade,
  ruang_slug    text not null references ruang(slug) on delete cascade,
  name          text not null check (length(name) between 1 and 40),
  line          text not null default '' check (length(line) <= 200),
  -- { style 0–5, colors [3], atmo, ring: none|debu|pita|listrik }
  look          jsonb not null default '{}',
  status        text not null default 'live' check (status in ('draft', 'live')),
  -- tempat di spiral galaksi, 0 … max_planets-1
  slot          smallint not null check (slot >= 0),
  created_by    uuid references users(id) on delete set null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  unique (galaxy_slug, ruang_slug),
  unique (galaxy_slug, slot)
);
create index if not exists planets_ruang on planets (ruang_slug);
drop trigger if exists planets_touch on planets;
create trigger planets_touch before update on planets for each row execute function touch_updated_at();

-- Karya pilihan yang dipamerkan komunitas di planetnya (maks 12, diatur aplikasi).
create table if not exists planet_showcase (
  planet_id   text not null references planets(id) on delete cascade,
  karya_id    text not null references karya(id) on delete cascade,
  position    smallint not null default 0,
  added_by    uuid references users(id) on delete set null,
  created_at  timestamptz not null default now(),
  primary key (planet_id, karya_id)
);
create index if not exists planet_showcase_karya on planet_showcase (karya_id);

-- Anggota memilih tampil sebagai asteroid atau tidak (per Ruang).
alter table ruang_members add column if not exists galaxy_visible boolean not null default true;
create index if not exists ruang_members_asteroid on ruang_members (ruang_slug, joined_at) where galaxy_visible;

-- ════════════════════════════════════════════════════════════════════
-- HALAMAN TAUTAN (link-in-bio)
--
-- Satu akun boleh punya beberapa halaman (zavora.id/@raka/komisi,
-- /@raka/musik), masing-masing bisa ditaruh di bio platform berbeda.
-- Halaman utama (is_primary) tampil sebagai landing di profil @raka.
-- ════════════════════════════════════════════════════════════════════

create table if not exists link_pages (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references users(id) on delete cascade,
  slug        text not null check (slug ~ '^[a-z0-9][a-z0-9-]{0,30}[a-z0-9]$'),
  title       text not null check (length(title) between 1 and 60),
  bio         text not null default '' check (length(bio) <= 160),
  -- { preset, button, hue }
  theme       jsonb not null default '{}',
  show_social boolean not null default true,
  is_primary  boolean not null default false,
  position    smallint not null default 0,
  views       bigint not null default 0,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (user_id, slug)
);
-- tepat satu halaman utama per akun
create unique index if not exists link_pages_primary on link_pages (user_id) where is_primary;
drop trigger if exists link_pages_touch on link_pages;
create trigger link_pages_touch before update on link_pages for each row execute function touch_updated_at();

create table if not exists link_items (
  id          text primary key check (id ~ '^l_[a-z2-7]{12}$'),
  page_id     uuid not null references link_pages(id) on delete cascade,
  kind        text not null check (kind in ('link', 'karya', 'header')),
  label       text not null check (length(label) between 1 and 80),
  url         text check (url is null or (url ~ '^https?://' and length(url) <= 500)),
  karya_id    text references karya(id) on delete cascade,
  enabled     boolean not null default true,
  position    smallint not null default 0,
  clicks      bigint not null default 0,
  created_at  timestamptz not null default now(),
  check ((kind = 'link' and url is not null) or (kind = 'karya' and karya_id is not null) or kind = 'header')
);
create index if not exists link_items_page on link_items (page_id, position);

-- ════════════════════════════════════════════════════════════════════
-- PEMBERSIHAN: handle lama yang sudah lewat masa tahan dilepas.
-- ════════════════════════════════════════════════════════════════════

create or replace function purge_expired() returns void language sql as $$
  delete from sessions where expires_at < now();
  delete from email_codes where expires_at < now() - interval '1 day';
  delete from otp_requests where expires_at < now() - interval '1 day';
  delete from jobs where done_at is not null and done_at < now() - interval '7 days';
  -- Event S3 yang hilang atau habis dicoba ulang (umur event maks 6 jam): tandai gagal.
  update uploads set status = 'failed', reason = 'timeout'
   where status = 'pending' and created_at < now() - interval '7 hours';
  -- Izin unggah yang tidak pernah dipakai.
  delete from uploads where status <> 'ready' and karya_id is null and created_at < now() - interval '7 days';
  -- Handle lama yang sudah lewat masa tahan dilepas untuk umum.
  delete from handle_history where hold_until < now();
  delete from handle_changes where created_at < now() - interval '90 days';
$$;
