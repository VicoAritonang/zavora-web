import { defineConfig, devices } from "@playwright/test";

/**
 * E2E non-AI: alur pengguna dengan mock data. Endpoint AI (/api/jev) diblokir
 * oleh fixture, jadi suite ini tidak pernah memanggil model mana pun.
 *
 *   pnpm test:e2e                                  build produksi di :3300 (dinyalakan otomatis)
 *   BASE=http://localhost:3100 pnpm test:e2e       terhadap dev server (1 worker)
 *
 * Default ke build produksi: dev server mengompilasi rute saat diminta, dan
 * beberapa browser headless yang merender WebGL lewat SwiftShader (CPU)
 * membuat navigasi pertama di dev tidak stabil.
 */
const BASE = process.env.BASE ?? "http://localhost:3300";
const isDev = BASE.includes(":3100");

export default defineConfig({
  testDir: "e2e/specs",
  timeout: 90_000,
  expect: { timeout: 15_000 },
  fullyParallel: false,
  workers: isDev ? 1 : process.env.CI ? 2 : 3,
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "e2e/report" }]],
  outputDir: "e2e/.results",
  use: {
    baseURL: BASE,
    locale: "id-ID",
    timezoneId: "Asia/Jakarta",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    permissions: ["clipboard-read", "clipboard-write"],
  },
  projects: [
    {
      name: "desktop",
      grepInvert: /@mobile|@3d/,
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 }, launchOptions: { args: ["--disable-3d-apis"] } },
    },
    { name: "mobile", grep: /@mobile/, use: { ...devices["Pixel 7"], launchOptions: { args: ["--disable-3d-apis"] } } },
    // Project desktop/mobile berjalan TANPA WebGL, sekaligus menguji fallback 2D.
    // Spec 3D memakai SwiftShader (WebGL di CPU). Proses GPU-nya bisa macet di
    // bawah beban paralel dan menyeret halaman lain, jadi dipisah, berjalan
    // setelah project lain selesai, dengan viewport lebih kecil.
    {
      name: "3d",
      grep: /@3d/,
      dependencies: ["desktop", "mobile"],
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1100, height: 700 },
        launchOptions: { args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] },
      },
    },
  ],
  webServer: process.env.BASE
    ? undefined
    : {
        command: "pnpm build && pnpm start -p 3300",
        url: BASE,
        reuseExistingServer: true,
        timeout: 300_000,
        // Suite non-AI tidak pernah memanggil LLM, dan selalu memakai login demo
        // (tanpa Google & Neon) supaya tes tidak bergantung pada layanan luar.
        env: { OPENROUTER_API_KEY: "", OPENAI_API_KEY: "", ZAVORA_AUTH: "demo", NEON_DB_URL: "" },
      },
});
