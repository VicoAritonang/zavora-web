import "server-only";
import { neon, neonConfig, type NeonQueryFunction } from "@neondatabase/serverless";

/**
 * Koneksi Neon lewat HTTP (satu query = satu fetch, tanpa koneksi TCP yang
 * harus dijaga). Cocok untuk Workers dan serverless: tidak ada pool yang
 * bocor antar-request. Pakai URL "-pooler" dari Neon.
 *
 * Tanpa NEON_DB_URL aplikasi tetap jalan dengan katalog seed (mode showcase),
 * jadi tes dan build lokal tidak bergantung pada database.
 */

// Stack lokal (deployment/local): driver HTTP diarahkan ke proxy Neon di Docker.
const localEndpoint = process.env.NEON_FETCH_ENDPOINT;
if (localEndpoint) neonConfig.fetchEndpoint = () => localEndpoint;

type Sql = NeonQueryFunction<false, false>;
let client: Sql | null = null;
let reader: Sql | null = null;

export function hasDb() {
  return !!process.env.NEON_DB_URL;
}

export function db(): Sql {
  if (client) return client;
  const url = process.env.NEON_DB_URL;
  if (!url) throw new Error("NEON_DB_URL belum diisi");
  client = neon(url);
  return client;
}

/**
 * Untuk bacaan publik bercache (repo.ts). Memakai read replica bila
 * NEON_DB_URL_READ diisi (tingkat skala B), selain itu primary.
 * Data yang baru saja ditulis pengguna sendiri tetap dibaca lewat db().
 */
export function dbRead(): Sql {
  if (reader) return reader;
  const url = process.env.NEON_DB_URL_READ;
  reader = url ? neon(url) : db();
  return reader;
}

/** Jalankan query; bila database tidak tersedia atau gagal, pakai cadangan. */
export async function withDb<T>(run: (sql: Sql) => Promise<T>, fallback: T, opts?: { read?: boolean }): Promise<T> {
  if (!hasDb()) return fallback;
  try {
    return await run(opts?.read ? dbRead() : db());
  } catch (e) {
    console.error("[db]", e instanceof Error ? e.message : e);
    return fallback;
  }
}
