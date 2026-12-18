import "server-only";
import { after } from "next/server";
import { invokeJobs, jobsLambdaEnabled, type JobsLambdaEnv } from "@/lib/aws/lambda";
import { db, hasDb } from "@/lib/db/client";

/**
 * Antrean job (kontrak §4): INSERT ke tabel `jobs`, lalu bangunkan Lambda
 * zavora-jobs secara async setelah respons terkirim. Gagal membangunkan tidak
 * apa-apa: job tetap di tabel dan dikuras oleh tick Cron berikutnya (tiap jam).
 * Tanpa JOBS_LAMBDA_NAME (pnpm dev biasa) tidak ada yang diantrekan.
 */

export interface JobSpec {
  type: "search.index" | "search.delete" | "notify.fanout" | "media.reprocess" | "search.reindex";
  payload: Record<string, unknown>;
  dedupeKey?: string;
}

const env = () => process.env as JobsLambdaEnv;

export const jobsEnabled = () => hasDb() && jobsLambdaEnabled(env());

export async function enqueue(jobs: JobSpec[]) {
  if (!jobsEnabled() || !jobs.length) return;
  await db().query(
    `insert into jobs (type, payload, dedupe_key)
     select t, p, d from unnest($1::text[], $2::jsonb[], $3::text[]) as x(t, p, d)
     on conflict (dedupe_key) do update set run_at = least(jobs.run_at, excluded.run_at), done_at = null, attempts = 0, payload = excluded.payload`,
    [jobs.map((j) => j.type), jobs.map((j) => JSON.stringify({ v: 1, ...j.payload })), jobs.map((j) => j.dedupeKey ?? null)],
  );
  after(wake);
}

/** Satu percobaan ulang singkat; sisanya jaring pengaman Cron. */
export async function wake() {
  if (!(await invokeJobs(env(), { source: "wake" }))) await invokeJobs(env(), { source: "wake" });
}

/** Job standar saat karya mulai tayang. */
export const publishedJobs = (karyaId: string): JobSpec[] => [
  { type: "search.index", payload: { entity: "karya", id: karyaId }, dedupeKey: `search.index:karya:${karyaId}` },
  { type: "notify.fanout", payload: { karyaId }, dedupeKey: `notify.fanout:${karyaId}` },
];
