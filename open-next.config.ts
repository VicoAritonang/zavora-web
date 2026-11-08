import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

/**
 * Semua halaman diprerender (SSG via generateStaticParams) dan tidak ada
 * revalidasi, jadi cache dibaca langsung dari Workers static assets.
 * Tidak perlu R2/KV. Ganti ke r2IncrementalCache bila nanti memakai ISR.
 *
 * `buildCommand` memanggil Next langsung, bukan `pnpm build`, karena di
 * Workers Builds `pnpm build` justru menjalankan OpenNext (scripts/build.mjs).
 */
const config = {
  ...defineCloudflareConfig({
    incrementalCache: staticAssetsIncrementalCache,
  }),
  buildCommand: "pnpm exec next build",
};

export default config;
