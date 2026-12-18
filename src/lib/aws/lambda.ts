import { signedFetch } from "./sigv4";

/**
 * Bangunkan Lambda zavora-jobs (pekerjaan latar) secara async: API Invoke
 * dengan `X-Amz-Invocation-Type: Event`. Lambda langsung menjawab 202,
 * menyimpan event, lalu mencoba ulang sendiri bila gagal, jadi Worker tidak
 * pernah menunggu pekerjaan latar.
 *
 * Tanpa SDK AWS (bundel Worker tetap kecil); ditandatangani SigV4 memakai
 * access key `zavora-web-uploader` (izin hanya Invoke zavora-jobs:live).
 * Dipakai route handler (lib/jobs.ts) dan Cron Trigger (worker/index.ts),
 * jadi konfigurasinya diterima sebagai argumen, bukan dibaca dari process.env.
 */

export interface JobsLambdaEnv {
  /** "zavora-jobs:live"; kosong = pekerjaan latar mati (dev biasa) */
  JOBS_LAMBDA_NAME?: string;
  /** hanya stack lokal: Runtime Interface Emulator, tanpa tanda tangan */
  JOBS_LAMBDA_ENDPOINT?: string;
  AWS_REGION?: string;
  AWS_UPLOAD_ACCESS_KEY_ID?: string;
  AWS_UPLOAD_SECRET_ACCESS_KEY?: string;
}

export type JobsEvent = { source: "wake" } | { source: "cron"; at: string };

export const jobsLambdaEnabled = (env: JobsLambdaEnv) => !!env.JOBS_LAMBDA_NAME && (!!env.JOBS_LAMBDA_ENDPOINT || (!!env.AWS_UPLOAD_ACCESS_KEY_ID && !!env.AWS_UPLOAD_SECRET_ACCESS_KEY));

/** URL API Invoke. Nama "fungsi:alias" dipecah menjadi ?Qualifier=. */
export function invokeUrl(env: JobsLambdaEnv) {
  if (env.JOBS_LAMBDA_ENDPOINT) return `${env.JOBS_LAMBDA_ENDPOINT.replace(/\/$/, "")}/2015-03-31/functions/function/invocations`;
  const [fn, qualifier] = (env.JOBS_LAMBDA_NAME ?? "").split(":");
  const region = env.AWS_REGION ?? "ap-southeast-1";
  return `https://lambda.${region}.amazonaws.com/2015-03-31/functions/${encodeURIComponent(fn)}/invocations${qualifier ? `?Qualifier=${encodeURIComponent(qualifier)}` : ""}`;
}

/** Benar bila Lambda menerima event (202). Tidak pernah melempar. */
export async function invokeJobs(env: JobsLambdaEnv, event: JobsEvent, timeoutMs = 3000): Promise<boolean> {
  if (!jobsLambdaEnabled(env)) return false;
  const body = JSON.stringify(event);
  const url = invokeUrl(env);
  const headers = { "content-type": "application/json", "x-amz-invocation-type": "Event" };
  try {
    const res = env.JOBS_LAMBDA_ENDPOINT
      ? await fetch(url, { method: "POST", headers, body, signal: AbortSignal.timeout(timeoutMs) })
      : await signedFetch(
          { accessKeyId: env.AWS_UPLOAD_ACCESS_KEY_ID!, secretAccessKey: env.AWS_UPLOAD_SECRET_ACCESS_KEY!, region: env.AWS_REGION ?? "ap-southeast-1" },
          url,
          { method: "POST", service: "lambda", headers, body, signal: AbortSignal.timeout(timeoutMs) },
        );
    return res.status === 202 || res.ok;
  } catch {
    return false;
  }
}
