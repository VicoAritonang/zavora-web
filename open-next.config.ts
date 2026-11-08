import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import staticAssetsIncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache";

/**
 * Semua halaman diprerender (SSG via generateStaticParams) dan tidak ada
 * revalidasi, jadi cache dibaca langsung dari Workers static assets.
 * Tidak perlu R2/KV. Ganti ke r2IncrementalCache bila nanti memakai ISR.
 */
export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
});
