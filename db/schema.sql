-- ════════════════════════════════════════════════════════════════════
-- ZAVORA · skema Postgres (Neon)
--
-- Jalankan sekali:   psql "$NEON_DB_URL" -v ON_ERROR_STOP=1 -f db/schema.sql
-- Aman dijalankan ulang: semua objek memakai IF NOT EXISTS / OR REPLACE.
--
-- Prinsip:
--   • Baca murah. Hitungan (apresiasi, pengikut, komentar, …) disimpan di
--     kolom dan dijaga trigger, jadi feed tidak pernah menjalankan COUNT(*).
--   • Paginasi keyset (published_at, id), bukan OFFSET.
--   • Spektrum Rasa disimpan sebagai pgvector(12): "Titik Silang" (karya
--     lintas medium yang rasanya mirip) bisa dihitung di database.
--   • phash (64-bit) per media untuk mendeteksi unggahan ulang karya orang.
--   • Data per pengguna yang tadinya hanya di localStorage punya tabelnya.
-- ════════════════════════════════════════════════════════════════════

set client_min_messages = warning;

create extension if not exists citext;
create extension if not exists pg_trgm;
create extension if not exists vector;

-- ── enum ────────────────────────────────────────────────────────────

do $$ begin
  create type karya_status as enum ('draft', 'processing', 'published', 'removed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type karya_visibility as enum ('public', 'unlisted', 'private');
exception when duplicate_object then null; end $$;

do $$ begin
  create type report_status as enum ('open', 'reviewing', 'actioned', 'dismissed');
exception when duplicate_object then null; end $$;

-- ── util ────────────────────────────────────────────────────────────

create or replace function touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ════════════════════════════════════════════════════════════════════
-- IDENTITAS & AUTH
-- ════════════════════════════════════════════════════════════════════

create table if not exists users (
  id               uuid primary key default gen_random_uuid(),
  handle           citext not null unique check (handle ~ '^[a-z0-9][a-z0-9._]{1,28}[a-z0-9]$'),
  name             text not null check (length(name) between 1 and 80),
  email            citext unique,
  email_verified   boolean not null default false,
  avatar_url       text,
  role             text not null default 'mulai' check (role in ('kreator', 'penikmat', 'keduanya', 'mulai')),
  role_title       text,
  crafts           text[] not null default '{}',
  goals            text[] not null default '{}',
  statuses         text[] not null default '{}',
  tools            text[] not null default '{}',
  city             text,
  bio              text not null default '',
  hue              smallint not null default 262 check (hue between 0 and 360),
  links            jsonb not null default '{}',
  signal           jsonb not null default '{"minggu":0,"kritikBerguna":0,"proyekRilis":0}',
  is_new           boolean not null default true,
  -- preferensi perlindungan bawaan untuk unggahan baru
  protection       jsonb not null default '{"watermark":true,"allowDownload":false,"aiTraining":false}',
  followers_count  integer not null default 0 check (followers_count >= 0),
  following_count  integer not null default 0 check (following_count >= 0),
  karya_count      integer not null default 0 check (karya_count >= 0),
  onboarded_at     timestamptz,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index if not exists users_name_trgm on users using gin (name gin_trgm_ops);
drop trigger if exists users_touch on users;
create trigger users_touch before update on users for each row execute function touch_updated_at();

-- Satu pengguna bisa punya beberapa cara masuk (Google, email).
create table if not exists accounts (
  provider             text not null check (provider in ('google', 'email')),
  provider_account_id  text not null,
  user_id              uuid not null references users(id) on delete cascade,
  created_at           timestamptz not null default now(),
  primary key (provider, provider_account_id)
);
create index if not exists accounts_user on accounts (user_id);

-- Token sesi tidak pernah disimpan mentah: id = sha256(token).
create table if not exists sessions (
  id            text primary key,
  user_id       uuid not null references users(id) on delete cascade,
  expires_at    timestamptz not null,
  last_seen_at  timestamptz not null default now(),
  user_agent    text,
  created_at    timestamptz not null default now()
);
create index if not exists sessions_user on sessions (user_id);
create index if not exists sessions_expiry on sessions (expires_at);

-- Kode masuk lewat email (6 digit, disimpan sebagai hash, 10 menit).
create table if not exists email_codes (
  email       citext primary key,
  code_hash   text not null,
  attempts    smallint not null default 0,
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now()
);

-- ════════════════════════════════════════════════════════════════════
-- KARYA
-- ════════════════════════════════════════════════════════════════════

create table if not exists karya (
  id                  text primary key,
  slug                text not null,
  owner_id            uuid not null references users(id) on delete cascade,
  title               text not null check (length(title) between 1 and 140),
  format              text not null,
  craft               text not null,
  sub                 text not null default '',
  description         text not null default '',
  tools               text[] not null default '{}',
  tags                text[] not null default '{}',
  rasa                vector(12),
  palette             text[] not null default '{}',
  art                 jsonb not null default '{}',
  -- metadata per format: audio, text, code, game, photo, model, book, dunia, video, caseStudy, kriya, site
  meta                jsonb not null default '{}',
  -- aset yang ditampilkan: { img, small, video, credit, src: {thumb, display}, alt }
  media               jsonb not null default '{}',
  jejak               jsonb,
  ruang_slug          text,
  jam_slug            text,
  wants_critique      boolean not null default false,
  critique_focus      text[] not null default '{}',
  ai_label            text not null default 'none' check (ai_label in ('none', 'assisted')),
  is_first            boolean not null default false,
  status              karya_status not null default 'published',
  visibility          karya_visibility not null default 'public',
  -- { watermark, allowDownload, aiTraining }
  protection          jsonb not null default '{"watermark":true,"allowDownload":false,"aiTraining":false}',
  appreciation_count  integer not null default 0 check (appreciation_count >= 0),
  comment_count       integer not null default 0 check (comment_count >= 0),
  critique_count      integer not null default 0 check (critique_count >= 0),
  save_count          integer not null default 0 check (save_count >= 0),
  view_count          bigint  not null default 0,
  published_at        timestamptz not null default now(),
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);
-- feed & profil: keyset (published_at desc, id)
create index if not exists karya_feed on karya (published_at desc, id) where status = 'published' and visibility = 'public';
create index if not exists karya_owner on karya (owner_id, published_at desc);
create index if not exists karya_craft on karya (craft, published_at desc) where status = 'published';
create index if not exists karya_ruang on karya (ruang_slug, published_at desc) where ruang_slug is not null;
create index if not exists karya_jam on karya (jam_slug) where jam_slug is not null;
create index if not exists karya_tags on karya using gin (tags);
create index if not exists karya_title_trgm on karya using gin (title gin_trgm_ops);
-- Titik Silang: tetangga terdekat Rasa (cosine)
create index if not exists karya_rasa on karya using hnsw (rasa vector_cosine_ops);
drop trigger if exists karya_touch on karya;
create trigger karya_touch before update on karya for each row execute function touch_updated_at();

create table if not exists karya_credits (
  karya_id  text not null references karya(id) on delete cascade,
  user_id   uuid not null references users(id) on delete cascade,
  role      text not null,
  primary key (karya_id, user_id)
);
create index if not exists karya_credits_user on karya_credits (user_id);

-- File di object storage (R2). Original tidak pernah dilayani publik;
-- yang dilayani adalah turunan (display ≤1600px bertanda air, thumb 480px).
create table if not exists media_assets (
  id           text primary key,
  owner_id     uuid not null references users(id) on delete cascade,
  karya_id     text references karya(id) on delete cascade,
  variant      text not null check (variant in ('original', 'display', 'thumb', 'preview', 'audio', 'video', 'file')),
  storage_key  text not null unique,
  mime         text not null,
  bytes        bigint not null check (bytes >= 0),
  width        integer,
  height       integer,
  duration_ms  integer,
  sha256       text,
  -- perceptual hash 64-bit (dHash) untuk deteksi unggahan ulang
  phash        bit(64),
  created_at   timestamptz not null default now()
);
create index if not exists media_assets_karya on media_assets (karya_id);
create index if not exists media_assets_sha on media_assets (sha256) where sha256 is not null;
create index if not exists media_assets_phash on media_assets (phash) where phash is not null;

-- ════════════════════════════════════════════════════════════════════
-- INTERAKSI
-- ════════════════════════════════════════════════════════════════════

create table if not exists appreciations (
  user_id     uuid not null references users(id) on delete cascade,
  karya_id    text not null references karya(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, karya_id)
);
create index if not exists appreciations_karya on appreciations (karya_id, created_at desc);

create table if not exists saves (
  user_id     uuid not null references users(id) on delete cascade,
  karya_id    text not null references karya(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (user_id, karya_id)
);
create index if not exists saves_karya on saves (karya_id);

create table if not exists follows (
  follower_id  uuid not null references users(id) on delete cascade,
  followee_id  uuid not null references users(id) on delete cascade,
  created_at   timestamptz not null default now(),
  primary key (follower_id, followee_id),
  check (follower_id <> followee_id)
);
create index if not exists follows_followee on follows (followee_id, created_at desc);

create table if not exists comments (
  id          bigint generated always as identity primary key,
  karya_id    text not null references karya(id) on delete cascade,
  author_id   uuid not null references users(id) on delete cascade,
  parent_id   bigint references comments(id) on delete cascade,
  body        text not null check (length(body) between 1 and 4000),
  at_ms       integer,
  created_at  timestamptz not null default now(),
  deleted_at  timestamptz
);
create index if not exists comments_karya on comments (karya_id, created_at);
create index if not exists comments_author on comments (author_id, created_at desc);

create table if not exists critiques (
  id          bigint generated always as identity primary key,
  karya_id    text not null references karya(id) on delete cascade,
  author_id   uuid not null references users(id) on delete cascade,
  worked      text not null,
  improve     text not null,
  suggestion  text not null,
  useful      boolean not null default false,
  anchor      jsonb,
  created_at  timestamptz not null default now()
);
create index if not exists critiques_karya on critiques (karya_id, created_at);

-- ════════════════════════════════════════════════════════════════════
-- KOMUNITAS
-- ════════════════════════════════════════════════════════════════════

create table if not exists ruang (
  slug               text primary key,
  name               text not null,
  description        text not null default '',
  crafts             text[] not null default '{}',
  city               text,
  hue                smallint not null default 262,
  rules              text[] not null default '{}',
  -- Identitas Ruang (bendera, warna, huruf, motto, …)
  identity           jsonb not null default '{}',
  members_count      integer not null default 0 check (members_count >= 0),
  active_this_week   integer not null default 0,
  created_at         timestamptz not null default now()
);

create table if not exists ruang_members (
  ruang_slug  text not null references ruang(slug) on delete cascade,
  user_id     uuid not null references users(id) on delete cascade,
  role        text not null default 'anggota' check (role in ('anggota', 'host')),
  joined_at   timestamptz not null default now(),
  primary key (ruang_slug, user_id)
);
create index if not exists ruang_members_user on ruang_members (user_id);

create table if not exists threads (
  id              text primary key,
  ruang_slug      text not null references ruang(slug) on delete cascade,
  type            text not null,
  title           text not null,
  author_id       uuid not null references users(id) on delete cascade,
  excerpt         text not null default '',
  replies_count   integer not null default 0,
  pinned          boolean not null default false,
  last_active_at  timestamptz not null default now(),
  created_at      timestamptz not null default now()
);
create index if not exists threads_ruang on threads (ruang_slug, pinned desc, last_active_at desc);

create table if not exists crews (
  slug             text primary key,
  title            text not null,
  goal             text not null default '',
  owner_id         uuid not null references users(id) on delete cascade,
  status           text not null default 'Merekrut' check (status in ('Merekrut', 'Berjalan', 'Rilis')),
  nature           text not null default 'Hobi' check (nature in ('Hobi', 'Portfolio', 'Berbayar', 'Jam')),
  deadline         text not null default '',
  crafts           text[] not null default '{}',
  log              jsonb not null default '[]',
  followers_count  integer not null default 0,
  created_at       timestamptz not null default now()
);
create index if not exists crews_owner on crews (owner_id);

create table if not exists crew_roles (
  id                 text not null,
  crew_slug          text not null references crews(slug) on delete cascade,
  title              text not null,
  crafts             text[] not null default '{}',
  skills             text[] not null default '{}',
  commitment         text not null default '',
  beginner_friendly  boolean not null default false,
  filled_by          uuid references users(id) on delete set null,
  position           smallint not null default 0,
  primary key (crew_slug, id)
);

-- Kartu kreator yang dikirim ke meja ketua.
create table if not exists crew_applications (
  crew_slug   text not null,
  role_id     text not null,
  user_id     uuid not null references users(id) on delete cascade,
  pitch       text not null default '',
  kanal       text not null default '',
  jam         text not null default '',
  karya_ids   text[] not null default '{}',
  decision    text check (decision in ('terima', 'simpan')),
  created_at  timestamptz not null default now(),
  primary key (crew_slug, role_id, user_id),
  foreign key (crew_slug, role_id) references crew_roles(crew_slug, id) on delete cascade
);
create index if not exists crew_applications_user on crew_applications (user_id);

create table if not exists jams (
  slug            text primary key,
  number          integer not null,
  theme           text not null,
  month           smallint not null check (month between 0 and 11),
  year            smallint not null,
  vibe            text not null,
  brief           text not null default '',
  status          text not null check (status in ('segera', 'berlangsung', 'voting', 'selesai')),
  ends_at         timestamptz,
  entries_count   integer not null default 0,
  crafts_count    integer not null default 0,
  sponsor         text,
  prize           text
);

create table if not exists jam_participants (
  jam_slug    text not null references jams(slug) on delete cascade,
  user_id     uuid not null references users(id) on delete cascade,
  joined_at   timestamptz not null default now(),
  primary key (jam_slug, user_id)
);

create table if not exists learn_requests (
  id             text primary key,
  title          text not null,
  author_id      uuid not null references users(id) on delete cascade,
  level          text not null,
  format         text not null,
  craft          text not null,
  me_too_count   integer not null default 0,
  answers_count  integer not null default 0,
  created_at     timestamptz not null default now()
);

create table if not exists learn_me_too (
  request_id  text not null references learn_requests(id) on delete cascade,
  user_id     uuid not null references users(id) on delete cascade,
  created_at  timestamptz not null default now(),
  primary key (request_id, user_id)
);

create table if not exists sesi (
  id          text primary key,
  title       text not null,
  mentor_id   uuid not null references users(id) on delete cascade,
  starts_at   timestamptz,
  label       jsonb not null default '{}',
  seats       integer not null,
  taken       integer not null default 0,
  price       text not null
);

create table if not exists peluang (
  id                text primary key,
  title             text not null,
  org               text not null,
  type              text not null,
  fee               text not null,
  deadline          text not null,
  location          text not null,
  crafts            text[] not null default '{}',
  stages            text[] not null default '{}',
  challenge         text not null default '',
  description       text not null default '',
  applicants_count  integer not null default 0,
  blind_review      boolean not null default false,
  created_at        timestamptz not null default now()
);

-- ════════════════════════════════════════════════════════════════════
-- RUMAH KREATOR, NOTIFIKASI, MODERASI
-- ════════════════════════════════════════════════════════════════════

create table if not exists rumah_configs (
  user_id     uuid primary key references users(id) on delete cascade,
  config      jsonb not null default '{}',
  updated_at  timestamptz not null default now()
);

create table if not exists guestbook_notes (
  id          bigint generated always as identity primary key,
  host_id     uuid not null references users(id) on delete cascade,
  author_id   uuid not null references users(id) on delete cascade,
  body        text not null check (length(body) between 1 and 280),
  tone        smallint not null default 0,
  created_at  timestamptz not null default now()
);
create index if not exists guestbook_host on guestbook_notes (host_id, created_at desc);

create table if not exists notifications (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references users(id) on delete cascade,
  kind        text not null,
  actor_id    uuid references users(id) on delete cascade,
  karya_id    text references karya(id) on delete cascade,
  payload     jsonb not null default '{}',
  read_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists notifications_inbox on notifications (user_id, created_at desc);
create index if not exists notifications_unread on notifications (user_id) where read_at is null;

-- Laporan pelanggaran (repost, pencurian karya, takedown).
create table if not exists reports (
  id           bigint generated always as identity primary key,
  reporter_id  uuid references users(id) on delete set null,
  karya_id     text references karya(id) on delete cascade,
  reason       text not null check (reason in ('repost', 'plagiat', 'ai-tanpa-label', 'spam', 'lainnya')),
  original_url text,
  details      text not null default '',
  status       report_status not null default 'open',
  created_at   timestamptz not null default now(),
  resolved_at  timestamptz
);
create index if not exists reports_open on reports (status, created_at) where status in ('open', 'reviewing');

-- ════════════════════════════════════════════════════════════════════
-- TRIGGER PENGHITUNG
-- Satu fungsi generik: naik saat INSERT, turun saat DELETE.
-- ════════════════════════════════════════════════════════════════════

create or replace function bump_counter() returns trigger language plpgsql as $$
declare
  tbl   text := tg_argv[0];
  col   text := tg_argv[1];
  key   text := tg_argv[2];
  fk    text := tg_argv[3];
  delta int  := case when tg_op = 'INSERT' then 1 else -1 end;
  val   text;
begin
  if tg_op = 'INSERT' then
    execute format('select ($1).%I::text', fk) into val using new;
  else
    execute format('select ($1).%I::text', fk) into val using old;
  end if;
  execute format('update %I set %I = greatest(0, %I + $1) where %I::text = $2', tbl, col, col, key)
    using delta, val;
  return null;
end $$;

drop trigger if exists appreciations_count on appreciations;
create trigger appreciations_count after insert or delete on appreciations
  for each row execute function bump_counter('karya', 'appreciation_count', 'id', 'karya_id');

drop trigger if exists saves_count on saves;
create trigger saves_count after insert or delete on saves
  for each row execute function bump_counter('karya', 'save_count', 'id', 'karya_id');

drop trigger if exists comments_count on comments;
create trigger comments_count after insert or delete on comments
  for each row execute function bump_counter('karya', 'comment_count', 'id', 'karya_id');

drop trigger if exists critiques_count on critiques;
create trigger critiques_count after insert or delete on critiques
  for each row execute function bump_counter('karya', 'critique_count', 'id', 'karya_id');

drop trigger if exists follows_followers on follows;
create trigger follows_followers after insert or delete on follows
  for each row execute function bump_counter('users', 'followers_count', 'id', 'followee_id');

drop trigger if exists follows_following on follows;
create trigger follows_following after insert or delete on follows
  for each row execute function bump_counter('users', 'following_count', 'id', 'follower_id');

drop trigger if exists karya_owner_count on karya;
create trigger karya_owner_count after insert or delete on karya
  for each row execute function bump_counter('users', 'karya_count', 'id', 'owner_id');

drop trigger if exists ruang_members_count on ruang_members;
create trigger ruang_members_count after insert or delete on ruang_members
  for each row execute function bump_counter('ruang', 'members_count', 'slug', 'ruang_slug');

drop trigger if exists jam_participants_count on jam_participants;
create trigger jam_participants_count after insert or delete on jam_participants
  for each row execute function bump_counter('jams', 'entries_count', 'slug', 'jam_slug');

drop trigger if exists learn_me_too_count on learn_me_too;
create trigger learn_me_too_count after insert or delete on learn_me_too
  for each row execute function bump_counter('learn_requests', 'me_too_count', 'id', 'request_id');

-- ════════════════════════════════════════════════════════════════════
-- PEMBERSIHAN (panggil berkala, mis. dari Cron Trigger Worker)
-- ════════════════════════════════════════════════════════════════════

create or replace function purge_expired() returns void language sql as $$
  delete from sessions where expires_at < now();
  delete from email_codes where expires_at < now() - interval '1 day';
$$;
