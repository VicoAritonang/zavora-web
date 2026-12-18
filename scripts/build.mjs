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
 *
 * Gerbang mutu (CI/CD, docs/DEPLOY-CLOUDFLARE.md §3): di Workers Builds, typecheck
 * dan unit test dijalankan PALING AWAL. Gagal = build berhenti, migrasi tidak jalan,
 * versi yang sedang live tidak tersentuh. Lint & E2E ada di GitHub Actions
 * (.github/workflows/ci.yml). Darurat: build variable SKIP_CHECKS=1.
 */
import { execSync } from "node:child_process";

const ci = !!process.env.WORKERS_CI;

if (ci && process.env.SKIP_CHECKS !== "1") {
  console.log("Gerbang mutu: typegen → typecheck → unit test");
  execSync("next typegen", { stdio: "inherit" });
  execSync("tsc --noEmit", { stdio: "inherit" });
  execSync("vitest run", { stdio: "inherit" });
}

if (ci && process.env.MIGRATE_DB_URL) {
  const branch = process.env.WORKERS_CI_BRANCH;
  if (branch === "main") execSync("node scripts/db/migrate.mjs", { stdio: "inherit" });
  else console.log(`Migrasi dilewati: branch ${branch ?? "(tidak diketahui)"} bukan main`);
}

execSync(ci ? "opennextjs-cloudflare build" : "next build", { stdio: "inherit" });
