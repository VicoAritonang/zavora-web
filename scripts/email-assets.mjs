/**
 * Aset gambar email (PNG: Gmail/Outlook tidak menampilkan WebP) → public/brand/email/.
 * Dibuat dari simbol brand + ikon lucide yang sama dengan situs. Jalankan ulang bila brand berubah:
 *   node scripts/email-assets.mjs
 * sharp diambil dari dependensi Next (opsional); tidak perlu dipasang terpisah.
 */
import { createRequire } from "node:module";
import { mkdirSync, readdirSync } from "node:fs";
import { join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const require = createRequire(import.meta.url);
const pnpm = "node_modules/.pnpm";
const pick = (prefix) => join(pnpm, readdirSync(pnpm).find((d) => d.startsWith(prefix)), "node_modules");
const sharp = require(join(process.cwd(), pick("sharp@"), "sharp"));
const lucide = join(pick("lucide-react@"), "lucide-react/dist/esm/icons");
const out = "public/brand/email";
mkdirSync(out, { recursive: true });

// ── Hero: malam ungu, cahaya dari kanan atas (watak "Studio Pagi"), simbol Z bercahaya ──
async function hero(name, w, h, size) {
  const bg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">
  <defs>
    <radialGradient id="a" cx="78%" cy="8%" r="75%"><stop offset="0" stop-color="#3b1f8f"/><stop offset=".55" stop-color="#160f33"/><stop offset="1" stop-color="#08060f"/></radialGradient>
    <radialGradient id="b" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#6b35ff" stop-opacity=".55"/><stop offset="1" stop-color="#6b35ff" stop-opacity="0"/></radialGradient>
    <radialGradient id="c" cx="50%" cy="50%" r="50%"><stop offset="0" stop-color="#c9b8ff" stop-opacity=".35"/><stop offset="1" stop-color="#c9b8ff" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="100%" height="100%" fill="url(#a)"/>
  <ellipse cx="${w * 0.5}" cy="${h * 0.55}" rx="${size * 0.9}" ry="${size * 0.7}" fill="url(#b)"/>
  <ellipse cx="${w * 0.12}" cy="${h * 0.95}" rx="${w * 0.22}" ry="${h * 0.45}" fill="url(#c)"/>
  <ellipse cx="${w * 0.9}" cy="${h * 0.1}" rx="${w * 0.18}" ry="${h * 0.4}" fill="url(#c)"/>
  ${Array.from({ length: 46 }, (_, i) => {
    // bintang tipis, posisi tetap (deterministik) supaya hasil build stabil
    const x = (i * 197.3) % w, y = (i * 83.7 + (i % 7) * 31) % h, r = i % 5 === 0 ? 1.6 : 1;
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r}" fill="#ffffff" fill-opacity="${(0.15 + (i % 4) * 0.1).toFixed(2)}"/>`;
  }).join("")}
</svg>`;
  const mark = await sharp("public/brand/symbol-dark-960.webp").resize(size, size).png().toBuffer();
  await sharp(Buffer.from(bg))
    .composite([{ input: mark, left: Math.round((w - size) / 2), top: Math.round((h - size) / 2) }])
    .png({ compressionLevel: 9, quality: 90, palette: true, colors: 256, dither: 0.6 })
    .toFile(join(out, `${name}.png`));
}

// ── Ikon: stroke lucide, ungu brand, kotak 96px (tampil 32/48px) ──
async function icon(name, color = "#6b35ff", file = name) {
  const { __iconData } = await import(pathToFileURL(resolve(lucide, `${name}.mjs`)).href);
  const els = __iconData.node
    .map(([tag, attrs]) => `<${tag} ${Object.entries(attrs).filter(([k]) => k !== "key").map(([k, v]) => `${k}="${v}"`).join(" ")}/>`)
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="96" height="96" viewBox="0 0 24 24" fill="none" stroke="${color}" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round">${els}</svg>`;
  await sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toFile(join(out, `${file}.png`));
}

await hero("hero", 1120, 400, 300);
await hero("band", 1120, 220, 170);
await sharp("public/brand/symbol-light-960.webp").resize(144, 144).png({ compressionLevel: 9 }).toFile(join(out, "mark.png"));
for (const n of ["user-round-pen", "image-plus", "compass", "heart", "message-circle", "user-plus", "sparkles", "triangle-exclamation-point", "circle-check", "key-round", "shield-check"]) await icon(n);
// Varian warna status untuk email ops.
await icon("triangle-exclamation-point", "#d6455d", "alert-danger");
await icon("circle-check", "#1f9d6b", "check-success");
for (const f of readdirSync(out)) console.log(f);
