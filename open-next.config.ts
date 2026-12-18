import { defineCloudflareConfig } from "@opennextjs/cloudflare";
import r2IncrementalCache from "@opennextjs/cloudflare/overrides/incremental-cache/r2-incremental-cache";
import { withRegionalCache } from "@opennextjs/cloudflare/overrides/incremental-cache/regional-cache";
import doQueue from "@opennextjs/cloudflare/overrides/queue/do-queue";
import doShardedTagCache from "@opennextjs/cloudflare/overrides/tag-cache/do-sharded-tag-cache";

/**
 * Cache Next di Cloudflare (dibutuhkan sejak data dibaca dari Neon):
 *
 *  incremental cache  R2 (`NEXT_INC_CACHE_R2_BUCKET`) + Cache API regional di
 *                     depan R2: halaman ISR & hasil unstable_cache dibaca dari
 *                     data center terdekat, R2 hanya saat meleset.
 *  tag cache          Durable Object bersharding: `revalidateTag("feed")` setelah
 *                     karya baru tayang berlaku di semua region.
 *  queue              Durable Object: revalidasi latar belakang (stale-while-revalidate).
 *
 * `buildCommand` memanggil Next langsung, bukan `pnpm build`, karena di
 * Workers Builds `pnpm build` justru menjalankan OpenNext (scripts/build.mjs).
 */
const config = {
  ...defineCloudflareConfig({
    incrementalCache: withRegionalCache(r2IncrementalCache, { mode: "long-lived" }),
    tagCache: doShardedTagCache({ baseShardSize: 12, regionalCache: true }),
    queue: doQueue,
    enableCacheInterception: true,
  }),
  buildCommand: "pnpm exec next build",
};

export default config;
