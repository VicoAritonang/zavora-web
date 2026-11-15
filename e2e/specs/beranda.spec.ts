import { expect, test } from "../fixtures";

test.describe("beranda (pengguna login, mock session)", () => {
  test.beforeEach(async ({ page, loginAs }) => {
    await loginAs();
    await page.goto("/beranda");
  });

  test("kartu prioritas menyapa pengguna dengan nama dari mock data", async ({ page }) => {
    await expect(page.getByText("Selamat datang, Uji Coba.")).toBeVisible();
  });

  test("feed polimorfik menampilkan berbagai wajah format", async ({ page }) => {
    const feed = page.locator("main");
    await expect(feed.getByText("Pendatang baru").first()).toBeVisible();
    await expect(feed.getByRole("button", { name: /^Putar / }).first()).toBeVisible(); // Gelombang
    await expect(feed.getByText("Lanjut baca").first()).toBeVisible(); // Halaman
    await expect(feed.getByText("Ikut Trend").first()).toBeVisible(); // Poster Trend
  });

  test("tombol di kartu bertuliskan Komentar dan menuju obrolan", async ({ page }) => {
    const link = page.locator("article").first().getByRole("link", { name: /^Komentar/ });
    await expect(link).toHaveAttribute("href", /#komentar$/);
  });

  test("feed punya akhir", async ({ page }) => {
    await expect(page.getByText("Kamu sudah lihat semua yang baru.")).toBeAttached();
  });

  test("apresiasi bersifat toggle dan tersimpan", async ({ page }) => {
    const btn = page.locator("article").first().getByRole("button", { name: /Apresiasi|Diapresiasi/ });
    await expect(btn).toHaveAttribute("aria-pressed", "false");
    await btn.click();
    await expect(btn).toHaveAttribute("aria-pressed", "true");
    await page.reload();
    await expect(page.locator("article").first().getByRole("button", { name: "Diapresiasi" })).toBeVisible();
  });

  test("simpan ke Rak dan bagikan menyalin tautan", async ({ page }) => {
    const card = page.locator("article").first();
    await card.getByRole("button", { name: "Simpan ke Rak" }).click();
    await expect(card.getByRole("button", { name: "Tersimpan di Rak" })).toHaveAttribute("aria-pressed", "true");
    await card.getByRole("button", { name: "Bagikan" }).click();
    await expect(page.getByText("Tautan disalin ✓")).toBeVisible();
    expect(await page.evaluate(() => navigator.clipboard.readText())).toMatch(/\/k\//);
  });

  test("tab Mengikuti dan Ruangku mengganti isi feed", async ({ page }) => {
    await page.getByRole("tab", { name: "Ruangku" }).click();
    await expect(page.getByRole("tab", { name: "Ruangku" })).toHaveAttribute("aria-selected", "true");
    await expect(page.locator("main").getByText("di Ruang Ilustrasi Karakter").first()).toBeVisible();
    await page.getByRole("tab", { name: "Mengikuti" }).click();
    await expect(page.getByText("Kamu sudah lihat semua yang baru.")).toBeAttached();
  });
});

test("checklist Langkah Pertama membaca progres dari sesi", async ({ page, loginAs }) => {
  // mock: sudah posting karya, ikut Jam #47, dan bergabung ke satu Ruang → 3 dari 5
  await loginAs({ firstSteps: { karya: true }, jams: ["jam-47-hujan"] });
  await page.goto("/beranda");
  await expect(page.getByRole("progressbar", { name: "Progres langkah pertama" })).toHaveAttribute("aria-valuenow", "60");
});
