/**
 * Jalur emas (plan/14 §5) diuji end-to-end di Chromium headless.
 * Jalankan: pnpm dev, lalu `node e2e/golden-path.mjs` (BASE untuk URL lain).
 */
import { chromium } from "playwright";

const BASE = process.env.BASE ?? "http://localhost:3100";
const results = [];
const check = (name, ok, detail = "") => results.push({ name, ok, detail });

const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on("pageerror", (e) => errors.push(e.message));

const seen = (text, timeout = 6000) => page.getByText(text).first().waitFor({ state: "visible", timeout }).then(() => true, () => false);

async function jev(text) {
  // tekan ulang sampai bilah Zavai muncul (halaman mungkin belum selesai hidrasi)
  for (let i = 0; i < 20 && !(await page.locator("#jev-input").isVisible()); i++) {
    await page.keyboard.press("Control+k");
    await page.waitForTimeout(400);
  }
  await page.locator("#jev-input").fill(text);
  await page.keyboard.press("Enter");
}

// 1. Zavai menggerakkan web: "aku mau lihat-lihat rumah"
await page.goto(BASE + "/", { waitUntil: "networkidle" });
await jev("aku mau lihat-lihat rumah");
await page.waitForURL(/\/jelajah\?.*layout=etalase-maket/, { timeout: 15000 }).catch(() => {});
check("Zavai: rumah → Jelajah etalase maket", /layout=etalase-maket/.test(page.url()) && /format=dunia/.test(page.url()), page.url());
check("Zavai: subtitle satu baris tampil", await seen("Menampilkan rumah"));

// 2. Zavai di dalam rumah: schema dinamis dari manifest
await page.goto(BASE + "/imersif/dunia/rumah-dago", { waitUntil: "networkidle" });
await page.waitForTimeout(5000); // animasi masuk dari udara
await jev("bawa aku ke dapur, jam 5 sore");
await page.waitForTimeout(14000); // ±13 m lewat pintu depan, void, lalu dapur (renderer software ±3 fps)
const sunText = await page.locator('[data-jev="dunia-setSun"] .tabular').first().textContent();
check("Zavai Dunia: matahari bergerak ke 17.00", sunText?.trim() === "17.00", sunText ?? "");
const kitchenActive = await page.locator('[data-jev="dunia-goToRoom"] button', { hasText: "Dapur & makan" }).getAttribute("class");
check("Zavai Dunia: berjalan sampai dapur", !!kitchenActive?.includes("border-lavender"), kitchenActive ?? "");
await jev("bawa aku ke kolam renang");
check("Zavai Dunia: tidak mengarang ruangan", await seen("Rumah ini tidak punya kolam"));

// 3. Soft-gate menyimpan niat → onboarding → apresiasi terkirim otomatis
await page.goto(BASE + "/k/k-gadis-payung", { waitUntil: "networkidle" });
await page.evaluate(() => localStorage.clear());
await page.reload({ waitUntil: "networkidle" });
await page.getByRole("button", { name: "Apresiasi", exact: true }).first().click();
check("Soft-gate: copy sesuai niat", await seen("Apresiasimu untuk Raka akan tersampaikan."));
await page.getByRole("button", { name: "Lanjut dengan Google" }).click();
await page.waitForURL(/\/kenalan/);
await page.getByRole("button", { name: /Aku berkarya/ }).click();
await page.getByRole("button", { name: "Lanjut" }).click();
await page.getByRole("button", { name: "Ilustrasi" }).first().click();
await page.getByRole("button", { name: "Lanjut" }).click();
await page.getByRole("button", { name: /Pamer & dapat feedback/ }).click();
await page.getByRole("button", { name: "Lanjut" }).click();
await page.locator('button[aria-pressed="false"]').first().click();
await page.getByRole("button", { name: "Selesai, masuk" }).click();
await page.waitForURL(/\/k\/k-gadis-payung/, { timeout: 15000 }).catch(() => {});
check("Onboarding: kembali ke karya asal", page.url().includes("/k/k-gadis-payung"), page.url());
const appreciated = await page.evaluate(() => JSON.parse(localStorage.getItem("zavora-session") ?? "{}").state?.appreciated ?? []);
check("Niat dijalankan: apresiasi tersimpan", appreciated.includes("k-gadis-payung"), JSON.stringify(appreciated));

check("Tanpa error runtime", errors.length === 0, errors.join(" | "));
await browser.close();

for (const r of results) console.log(`${r.ok ? "✓" : "✗"} ${r.name}${r.ok ? "" : `  →  ${r.detail}`}`);
process.exit(results.every((r) => r.ok) ? 0 : 1);
