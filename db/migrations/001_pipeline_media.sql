-- 001 · Pipeline media (S3 → Lambda → R2), antrean job, rate limit global, OTP.
-- Kontrak: deployment/03-kontrak-web-aws.md §1–§4. Semua perubahan bersifat
-- "expand" (tabel/kolom baru, kolom null-able), jadi Worker versi lama tetap jalan.

-- ── Unggahan: satu baris per izin unggah (presigned POST) ─────────────
create table if not exists uploads (
  id          text primary key check (id ~ '^a_[a-z2-7]{20}$'),
  user_id     uuid not null references users(id) on delete cascade,
  kind        text not null check (kind in ('image', 'audio', 'video', 'file')),
  mime        text not null,
  bytes       bigint not null check (bytes > 0),
  filename    text not null default '',
  watermark   boolean not null default true,
  -- pending: menunggu berkas/pemrosesan · ready · rejected (berkas tidak valid) · failed (galat server)
  status      text not null default 'pending' check (status in ('pending', 'ready', 'rejected', 'failed')),
  reason      text,
  -- karya yang memakai unggahan ini (boleh ditayangkan sebelum ready)
  karya_id    text references karya(id) on delete set null,
  -- body webhook terakhir: original, variants, hls, durationMs
  result      jsonb,
  sha256      text,
  phash       bit(64),
  -- karya milik orang lain yang identik/sangat mirip (hasil server)
  dup_of      text references karya(id) on delete set null,
  -- pengguna sudah menyatakan ini karyanya sendiri walau mirip (DupDialog)
  confirmed_original boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
-- rate limit 40/jam/pengguna dihitung dari indeks ini
create index if not exists uploads_user_recent on uploads (user_id, created_at desc);
create index if not exists uploads_karya on uploads (karya_id) where karya_id is not null;
create index if not exists uploads_pending on uploads (created_at) where status = 'pending';
drop trigger if exists uploads_touch on uploads;
create trigger uploads_touch before update on uploads for each row execute function touch_updated_at();

alter table media_assets add column if not exists upload_id text references uploads(id) on delete set null;
create index if not exists media_assets_upload on media_assets (upload_id) where upload_id is not null;

-- Varian baru dari Lambda: md (960 px), poster (video), og (kartu pratinjau tautan), hls (playlist)
alter table media_assets drop constraint if exists media_assets_variant_check;
alter table media_assets add constraint media_assets_variant_check
  check (variant in ('original', 'display', 'md', 'thumb', 'preview', 'poster', 'og', 'audio', 'video', 'hls', 'file'));

-- rate limit karya 20/jam/pengguna
create index if not exists karya_owner_created on karya (owner_id, created_at desc);
-- rate limit laporan 10/jam/pengguna
create index if not exists reports_reporter on reports (reporter_id, created_at desc);

-- ── Antrean job (pengganti SQS): FOR UPDATE SKIP LOCKED ──────────────
create table if not exists jobs (
  id           bigint generated always as identity primary key,
  type         text not null,
  payload      jsonb not null default '{}',
  run_at       timestamptz not null default now(),
  attempts     integer not null default 0,
  max_attempts integer not null default 5,
  locked_at    timestamptz,
  locked_by    text,
  last_error   text,
  dedupe_key   text unique,
  created_at   timestamptz not null default now(),
  done_at      timestamptz
);
create index if not exists jobs_ready on jobs (run_at) where done_at is null;

-- ── Login: OTP pihak ketiga + batas per IP untuk kode email ───────────
alter table accounts drop constraint if exists accounts_provider_check;
alter table accounts add constraint accounts_provider_check check (provider in ('google', 'email', 'phone'));

alter table email_codes add column if not exists ip text;
create index if not exists email_codes_ip on email_codes (ip, created_at) where ip is not null;

create table if not exists otp_requests (
  id          text primary key,
  channel     text not null check (channel in ('sms', 'whatsapp', 'email')),
  address     text not null,
  ip          text,
  provider    text not null,
  -- hanya adaptor "dev": hash kode (penyedia sungguhan menyimpan kodenya sendiri)
  code_hash   text,
  attempts    smallint not null default 0,
  verified_at timestamptz,
  expires_at  timestamptz not null,
  created_at  timestamptz not null default now()
);
create index if not exists otp_requests_address on otp_requests (address, created_at desc);
create index if not exists otp_requests_ip on otp_requests (ip, created_at desc) where ip is not null;

-- ── Skor feed dihitung di latar (job trends.recompute, rencana P2-3) ──
create table if not exists feed_scores (
  karya_id     text primary key references karya(id) on delete cascade,
  score        real not null,
  computed_at  timestamptz not null default now()
);
create index if not exists feed_scores_top on feed_scores (score desc);

-- ── Pembersihan harian ────────────────────────────────────────────────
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
$$;
