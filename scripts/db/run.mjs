/**
 * Menjalankan skrip database TypeScript (yang memakai alias `@/`) tanpa
 * runner tambahan: dibundel esbuild ke .data/, lalu dieksekusi.
 *
 *   node scripts/db/run.mjs seed
 */
import { build } from "esbuild";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";

const name = process.argv[2];
if (!name) throw new Error("Pakai: node scripts/db/run.mjs <nama-skrip>");
// Nilai pertama menang (process.env > .env.local > .env).
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
if (existsSync(".env")) process.loadEnvFile(".env");

const outfile = resolve(".data", `db-${name}.mjs`);
await build({
  entryPoints: [resolve("scripts/db", `${name}.ts`)],
  outfile,
  bundle: true,
  platform: "node",
  format: "esm",
  target: "node20",
  packages: "external",
  tsconfig: "tsconfig.json",
  logLevel: "warning",
});
await import(pathToFileURL(outfile).href);
