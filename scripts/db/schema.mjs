/**
 * Buat tabel di Neon dari db/schema.sql memakai psql, dengan NEON_DB_URL dari .env.
 * Jalan sama di PowerShell, cmd, dan bash (tanpa ekspansi $VAR).
 *
 *   pnpm db:schema
 */
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";

// Nilai pertama menang (process.env > .env.local > .env).
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
if (existsSync(".env")) process.loadEnvFile(".env");
const url = process.env.NEON_DB_URL;
if (!url) throw new Error("NEON_DB_URL belum diisi di .env");

const candidates = ["psql", ...["18", "17", "16"].map((v) => `C:\\Program Files\\PostgreSQL\\${v}\\bin\\psql.exe`)];
const psql = candidates.find((c) => spawnSync(c, ["--version"]).status === 0);
if (!psql) throw new Error("psql tidak ditemukan. Pasang PostgreSQL client atau tambahkan psql ke PATH.");

const r = spawnSync(psql, [url, "-v", "ON_ERROR_STOP=1", "-q", "-f", "db/schema.sql"], { stdio: "inherit" });
if (r.status === 0) console.log("Skema siap. Lanjut: pnpm db:seed");
process.exit(r.status ?? 1);
