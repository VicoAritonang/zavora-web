/**
 * Runner migrasi bernomor: db/migrations/NNN_nama.sql, dicatat di schema_migrations.
 * db/schema.sql tetap baseline (pnpm db:schema), file di sini perubahan sesudahnya.
 *
 *   pnpm db:migrate              terapkan yang belum
 *   pnpm db:migrate --status     daftar saja, tanpa menerapkan
 *
 * Aturan:
 *  - Setiap file berjalan dalam satu transaksi, kecuali baris pertamanya
 *    `-- no-transaction` (untuk `create index concurrently`).
 *  - File yang sudah diterapkan tidak boleh diubah: checksum-nya dicek, dan
 *    runner berhenti bila berbeda. Perubahan baru = file baru.
 *  - Koneksi TCP (driver pg), jadi file berisi banyak statement bisa dijalankan.
 *    Pakai URL role owner (neondb_owner), bukan zavora_app.
 */
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import pg from "pg";

// Nilai pertama menang (process.env > .env.local > .env).
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
if (existsSync(".env")) process.loadEnvFile(".env");
const url = process.env.MIGRATE_DB_URL ?? process.env.NEON_DB_URL;
if (!url) throw new Error("NEON_DB_URL (atau MIGRATE_DB_URL) belum diisi");

const dir = resolve("db/migrations");
const files = readdirSync(dir).filter((f) => /^\d{3}_[a-z0-9_]+\.sql$/.test(f)).sort();
const statusOnly = process.argv.includes("--status");

const client = new pg.Client({ connectionString: url });
await client.connect();
const host = new URL(url).hostname;

try {
  await client.query(`create table if not exists schema_migrations (
    id text primary key, checksum text not null, applied_at timestamptz not null default now())`);
  const { rows } = await client.query(`select id, checksum from schema_migrations`);
  const applied = new Map(rows.map((r) => [r.id, r.checksum]));

  console.log(`\nMigrasi · ${host}\n`);
  let pending = 0;
  for (const file of files) {
    const id = file.replace(/\.sql$/, "");
    const text = readFileSync(resolve(dir, file), "utf8");
    const sum = createHash("sha256").update(text.replace(/\r\n/g, "\n")).digest("hex");
    const prev = applied.get(id);
    if (prev) {
      if (prev !== sum) throw new Error(`${file} sudah diterapkan tetapi isinya berubah. Buat file migrasi baru, jangan ubah yang lama.`);
      console.log(`  ✓  ${id}`);
      continue;
    }
    pending++;
    if (statusOnly) {
      console.log(`  ·  ${id} (belum)`);
      continue;
    }
    const tx = !/^--\s*no-transaction/.test(text);
    const t0 = Date.now();
    try {
      if (tx) await client.query("begin");
      await client.query(text);
      await client.query(`insert into schema_migrations (id, checksum) values ($1, $2)`, [id, sum]);
      if (tx) await client.query("commit");
    } catch (e) {
      if (tx) await client.query("rollback").catch(() => {});
      throw new Error(`${file} gagal${tx ? " (di-rollback)" : ""}: ${e.message}`);
    }
    console.log(`  +  ${id}  ${Date.now() - t0} ms`);
  }
  console.log(`\n${statusOnly ? `${pending} belum diterapkan` : pending ? `✓ ${pending} migrasi diterapkan` : "✓ sudah terbaru"}\n`);
} finally {
  await client.end();
}
