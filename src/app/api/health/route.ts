import { db, hasDb } from "@/lib/db/client";

/**
 * Healthcheck tanpa data pribadi.
 *   GET /api/health          Worker hidup (tanpa DB: dipanggil tiap 10 menit oleh
 *                            pekerja EC2, jadi tidak boleh membangunkan Neon)
 *   GET /api/health?deep=1   ikut `select 1` ke Neon (batas waktu 1 dtk)
 */
export async function GET(req: Request) {
  const deep = new URL(req.url).searchParams.get("deep") === "1";
  const body: Record<string, unknown> = { ok: true, build: process.env.BUILD_ID ?? process.env.WORKERS_CI_COMMIT_SHA?.slice(0, 7) ?? "dev" };
  let status = 200;
  if (deep) {
    const t0 = Date.now();
    if (!hasDb()) body.db = "tidak dipakai";
    else {
      const ok = await Promise.race([db().query("select 1").then(() => true, () => false), new Promise<boolean>((r) => setTimeout(() => r(false), 1000))]);
      body.db = ok ? "ok" : "gagal";
      body.dbMs = Date.now() - t0;
      if (!ok) {
        body.ok = false;
        status = 503;
      }
    }
  }
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}
