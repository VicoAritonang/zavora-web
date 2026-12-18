/**
 * `pnpm build` lokal tetap `next build` (dipakai Playwright & `pnpm start`).
 * Di Cloudflare Workers Builds (WORKERS_CI=1) langkah build harus
 * menghasilkan `.open-next/`, karena deploy command (`wrangler deploy`
 * mendelegasikan ke `opennextjs-cloudflare deploy`) membutuhkannya.
 * OpenNext sendiri memanggil `next build` lewat `buildCommand` di
 * open-next.config.ts, jadi skrip ini tidak dipanggil ulang secara rekursif.
 *
 * Migrasi otomatis (docs/DEPLOY-CLOUDFLARE.md §3): di Workers Builds, bila build
 * variable MIGRATE_DB_URL diisi dan branch-nya `main`, migrasi yang belum
 * diterapkan dijalankan SEBELUM build. Migrasi selalu "expand", jadi Worker
 * versi lama tetap jalan bila build sesudahnya gagal. Branch lain (preview)
 * tidak pernah memigrasi, karena preview memakai database produksi.
 */
import { execSync } from "node:child_process";

const ci = !!process.env.WORKERS_CI;

if (ci && process.env.MIGRATE_DB_URL) {
  const branch = process.env.WORKERS_CI_BRANCH;
  if (branch === "main") execSync("node scripts/db/migrate.mjs", { stdio: "inherit" });
  else console.log(`Migrasi dilewati: branch ${branch ?? "(tidak diketahui)"} bukan main`);
}

execSync(ci ? "opennextjs-cloudflare build" : "next build", { stdio: "inherit" });
