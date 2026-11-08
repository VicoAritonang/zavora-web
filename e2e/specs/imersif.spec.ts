import { expect, test } from "../fixtures";

test.describe("engine Buku", () => {
  test("membalik sebelum sampul terbuka otomatis tidak melewatkan halaman", async ({ page }) => {
    await page.goto("/imersif/buku/b-kos-angker");
    await page.keyboard.press("ArrowRight"); // sebelum auto-open (1,3 dtk)
    await page.waitForTimeout(2500);
    await expect(page.locator("[data-spread]")).toHaveAttribute("data-spread", "1");
  });

  test.beforeEach(async ({ page }) => {
    await page.goto("/imersif/buku/b-kos-angker");
    await expect(page.locator("[data-spread=\"1\"]")).toBeVisible(); // sampul terbuka otomatis
    await expect(page.getByText("1/24")).toBeVisible();
  });

  test("panah keyboard membalik halaman maju dan mundur", async ({ page }) => {
    await page.keyboard.press("ArrowRight");
    await expect(page.getByText("3/24")).toBeVisible();
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByText("1/24")).toBeVisible();
  });

  test("mode Tunggal dan Vertikal", async ({ page }) => {
    await page.getByRole("button", { name: "Tunggal" }).click();
    await expect(page.getByRole("button", { name: "Tunggal" })).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Vertikal" }).click();
    await expect(page.getByText("Kamu sudah membaca semuanya ✓")).toBeAttached();
  });

  test("lompat lewat daftar semua halaman", async ({ page }) => {
    await page.getByRole("button", { name: "Semua halaman" }).click();
    await expect(page.getByText("Bab 2 · Ibu Kos")).toBeVisible();
    await page.locator("button.aspect-\\[2\\/3\\]").nth(10).click(); // halaman 11
    await expect(page.getByText(/^1[01]\/24$/)).toBeVisible();
  });

  test("komentar berjangkar per halaman", async ({ page }) => {
    await page.getByRole("button", { name: /komentar di halaman ini/ }).click();
    await expect(page.getByText("Komentar berjangkar · hal. 1")).toBeVisible();
  });
});

test.describe("engine Dunia (kontrol manual, tanpa Jev) @3d", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/imersif/dunia/rumah-dago");
    await expect(page.locator("canvas")).toBeVisible({ timeout: 30_000 });
  });

  test("slider matahari mengubah jam", async ({ page }) => {
    await page.getByLabel("Jam matahari").fill("10");
    await expect(page.locator('[data-jev="dunia-setSun"] .tabular').first()).toHaveText("10.00");
    await expect(page.getByText(/elevasi \d+°/)).toBeVisible();
  });

  test("mode Dollhouse dan Denah", async ({ page }) => {
    await page.getByRole("button", { name: "Dollhouse" }).click();
    await expect(page.getByRole("button", { name: "Dollhouse" })).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Denah" }).click();
    await expect(page.getByRole("button", { name: /Kamar utama\s*30,0 m²/ })).toBeVisible();
  });

  test("varian lantai bisa diganti", async ({ page }) => {
    const lantai = page.locator('[data-jev="dunia-setVariant"] select');
    await lantai.selectOption("Kayu jati");
    await expect(lantai).toHaveValue("Kayu jati");
  });

  test("klik ruangan membuat pengunjung berjalan ke sana", async ({ page }) => {
    const chip = page.locator('[data-jev="dunia-goToRoom"]').getByRole("button", { name: "Ruang tamu" });
    await chip.click();
    await expect(chip).toHaveClass(/border-lavender/, { timeout: 30_000 });
  });

  test("pin kritik: mode pasang aktif dan laporan pipeline terbuka", async ({ page }) => {
    await page.getByRole("button", { name: "Pin kritik" }).click();
    await expect(page.getByText("Ketuk dinding atau benda untuk memasang kritik")).toBeVisible();
    await page.getByRole("button", { name: /Pipeline · 86\/100/ }).click();
    await expect(page.getByText("Laporan pipeline import")).toBeVisible();
  });
});
