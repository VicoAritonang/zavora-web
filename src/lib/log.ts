/**
 * Log JSON satu baris untuk Workers Observability (dicari per field).
 * `ray` = header cf-ray, jadi laporan pengguna ("error ray 8f3a…") bisa
 * dilacak ke baris log. Yang dicatat: tulis (non-GET), galat, dan > 500 ms;
 * GET cepat yang sukses tidak, supaya volume log tetap kecil.
 */

export function logRequest(req: Request | undefined, status: number, ms: number, extra: Record<string, unknown> = {}) {
  if (!req) return;
  const method = req.method;
  if (method === "GET" && status < 400 && ms < 500) return;
  let route = "";
  try {
    route = new URL(req.url).pathname;
  } catch {}
  const line = { at: "api", method, route, status, ms, ray: req.headers.get("cf-ray") ?? undefined, ...extra };
  if (status >= 500) console.error(JSON.stringify(line));
  else console.log(JSON.stringify(line));
}
