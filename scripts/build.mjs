/**
 * `pnpm build` lokal tetap `next build` (dipakai Playwright & `pnpm start`).
 * Di Cloudflare Workers Builds (WORKERS_CI=1) langkah build harus
 * menghasilkan `.open-next/`, karena deploy command (`wrangler deploy`
 * mendelegasikan ke `opennextjs-cloudflare deploy`) membutuhkannya.
 * OpenNext sendiri memanggil `next build` lewat `buildCommand` di
 * open-next.config.ts, jadi skrip ini tidak dipanggil ulang secara rekursif.
 */
import { execSync } from "node:child_process";

const command = process.env.WORKERS_CI
  ? "opennextjs-cloudflare build"
  : "next build";

execSync(command, { stdio: "inherit" });
