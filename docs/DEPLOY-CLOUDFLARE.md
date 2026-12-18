# Deploy Cloudflare (Worker `zavora-web`)

Satu Worker saja, dibangun dan di-deploy oleh **Workers Builds** setiap kali ada push. Tidak ada GitHub Actions, Pages, atau server lain di sisi Cloudflare.

```
git push origin main
  └─ Workers Builds: pnpm install → pnpm run build → npx wrangler deploy
       ├─ (bila MIGRATE_DB_URL diisi) migrasi db/migrations yang belum diterapkan
       ├─ opennextjs-cloudflare build → .open-next/
       └─ deploy: kode, vars wrangler.jsonc, Cron Trigger, Durable Object, R2 binding
push ke branch lain → preview URL (versi tidak dipromosikan ke produksi)
```

Yang ikut ter-update otomatis saat push: kode, `vars` di `wrangler.jsonc`, jadwal cron (`0 * * * *`), binding R2/Durable Object/rate limit, dan migrasi database (§3). Yang **tidak** ikut dan diisi sekali di dashboard atau lewat `wrangler`: secrets (§4), build variables (§2), R2 bucket, dan custom domain.

## 1. Pengaturan Workers Builds (sekali)
Workers & Pages → `zavora-web` → Settings → **Build**.

| Kolom | Nilai |
|---|---|
| Git repository | `VicoAritonang/zavora-web` |
| Production branch | `main` |
| Root directory | `/` |
| Build command | `pnpm run build` (lewat `scripts/build.mjs`: migrasi + OpenNext) |
| Deploy command | `npx wrangler deploy` |
| Non-production branch builds | aktif, deploy command `npx wrangler versions upload` (preview URL) |

`pnpm run build` sengaja dipilih, **bukan** `pnpm run cf:build`. Hanya `scripts/build.mjs` yang menjalankan migrasi otomatis. Hasil build-nya tetap OpenNext (`WORKERS_CI=1`).

Preview memakai secrets, R2, dan **database produksi** yang sama. Karena itu migrasi tidak pernah dijalankan dari branch selain `main`.

## 2. Build variables (dashboard, bukan secret Worker)
Settings → Build → **Variables and secrets**. Nilai ini hanya dibaca saat build.

| Nama | Wajib | Nilai |
|---|---|---|
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY` | bila Turnstile dipakai | site key Turnstile (publik, ditanam ke bundel) |
| `MIGRATE_DB_URL` | disarankan | URL Neon role **owner** (`neondb_owner`), host **tanpa** `-pooler`. Simpan sebagai *secret*. Kosong = migrasi manual (§3). |

## 3. Migrasi database
- **Otomatis:** dengan `MIGRATE_DB_URL` terisi, setiap build `main` menjalankan `node scripts/db/migrate.mjs` sebelum OpenNext. Migrasi yang sudah ada di `schema_migrations` dilewati, dan checksum-nya diperiksa. Build gagal bila migrasi gagal (di-rollback per file), jadi Worker lama tetap melayani.
- **Manual:** dari laptop, `MIGRATE_DB_URL=<url owner> pnpm db:migrate`. Cek dulu dengan `pnpm db:migrate --status`.
- **Push berikutnya butuh migrasi `002_handle_galaksi_tautan`** (@handle, galaksi, halaman tautan). Isi `MIGRATE_DB_URL` sebelum push, atau jalankan migrasinya manual lebih dulu. Tanpa itu, halaman profil, galaksi, dan tautan galat di produksi.
- Aturan: migrasi hanya boleh **expand** (tabel atau kolom baru dengan default). Penghapusan kolom dilakukan di rilis berikutnya. Dengan begitu, Worker versi lama dan rollback tetap jalan.

## 4. Secrets Worker (sekali, bertahan di setiap deploy)
`npx wrangler secret put <NAMA>` dari folder ini, atau dashboard → Settings → Variables and Secrets → *Secret*. Deploy dari push tidak menghapus secrets.

**Tahap 1, situs jalan tanpa AWS:**

| Secret | Isi |
|---|---|
| `NEON_DB_URL` | URL Neon `-pooler`, role `zavora_app` |
| `AUTH_SECRET` | `openssl rand -base64 48` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | OAuth client (redirect `https://zavora.id/api/auth/google/callback`) |
| `RESEND_API_KEY` | email masuk; kosong = kode hanya di log |
| `TURNSTILE_SECRET_KEY` | opsional, pasangan site key di §2 |
| `OPENROUTER_API_KEY`, `OPENAI_API_KEY` | opsional (Zavai, Asisten Kritik) |

**Tahap 2, setelah AWS siap** (urutan dan asal nilainya: `aws-backend/aws_deploy.md` §8):

| Secret | Menyalakan |
|---|---|
| `AWS_UPLOAD_ACCESS_KEY_ID`, `AWS_UPLOAD_SECRET_ACCESS_KEY` | unggah langsung ke S3 + panggilan Lambda `zavora-jobs` |
| `MEDIA_WEBHOOK_SECRET` | webhook dari Lambda media (nilai sama persis dengan env Lambda) |
| `SEARCH_API_KEY` | pencarian Meilisearch (kunci *search* dari `meili-keys.sh`) |
| `CF_ACCESS_CLIENT_ID`, `CF_ACCESS_CLIENT_SECRET` | service token Access untuk `search-int.zavora.id` |

## 5. Vars di `wrangler.jsonc` (ikut setiap push)

| Var | Produksi | Catatan |
|---|---|---|
| `APP_URL` | `https://zavora.id` | |
| `AWS_REGION` | `ap-southeast-1` | |
| `JOBS_LAMBDA_NAME` | `zavora-jobs:live` | baru aktif setelah secret `AWS_UPLOAD_*` ada |
| `SEARCH_URL` | `https://search-int.zavora.id` | baru aktif setelah `SEARCH_API_KEY` ada; bila EC2 mati, pencarian memakai Postgres |
| `S3_ORIGINALS_BUCKET` | `zavora-originals-185402189486` | baru aktif setelah secret `AWS_UPLOAD_*` ada |
| `OTP_PROVIDER` | `off` | |

Jangan membuat variabel dengan nama yang sama di dashboard. `wrangler deploy` menimpanya dengan isi file ini.

## 6. Sekali sebelum deploy pertama
```bash
npx wrangler r2 bucket create zavora-next-cache --location apac
npx wrangler r2 bucket create zavora-media --location apac
```
Lalu di Settings → Domains & Routes → *Add custom domain* `zavora.id`. Domain ini warisan developer lama: bersihkan dulu record dan konfigurasi lama di zone (`deployment/04-domain-dns.md` §2). Bila apex masih punya record A/CNAME lama, pemasangan custom domain gagal. Cron Trigger tidak perlu dipasang manual karena ikut dari `triggers.crons`. Cek hasilnya di Settings → Triggers.

## 7. Setelah push
1. Workers & Pages → `zavora-web` → **Deployments**: build hijau, versi baru aktif.
2. Log build: baris `Migrasi · <host>` dan `✓ ... migrasi diterapkan` / `✓ sudah terbaru`.
3. `node ../deployment/scripts/smoke.mjs https://zavora.id` (atau buka `/api/health`).
4. Realtime log: `npx wrangler tail zavora-web --format pretty --status error`.

## 8. Rollback
Deployments → pilih versi → **Rollback**, atau `npx wrangler rollback <version-id>`. Database tidak ikut mundur. Karena migrasi hanya expand, versi lama tetap jalan di atas skema baru.

## 9. Staging (opsional)
`env.staging` sudah ada di `wrangler.jsonc` (worker `zavora-web-staging`, R2 dan Durable Object sendiri). Deploy manual dari Linux/WSL: `pnpm exec opennextjs-cloudflare build && pnpm run cf:deploy:staging`. Secrets: `npx wrangler secret put <NAMA> --env staging` dengan Neon branch `staging`.
