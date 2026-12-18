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
    await page.getByRole("radio", { name: "Tunggal" }).click();
    await expect(page.getByRole("radio", { name: "Tunggal" })).toHaveAttribute("aria-checked", "true");
    await page.getByRole("radio", { name: "Vertikal" }).click();
    await expect(page.getByText("Kamu sudah membaca semuanya ✓")).toBeAttached();
  });

  test("Home dan End melompat ke sampul dan halaman terakhir", async ({ page }) => {
    await page.keyboard.press("End");
    await expect(page.getByText("23/24")).toBeVisible(); // spread terakhir: hal. 23–24
    await expect(page.getByText("Tamat. Terima kasih sudah membaca.")).toBeVisible();
    await page.keyboard.press("Home");
    await expect(page.locator("[data-spread]")).toHaveAttribute("data-spread", "0");
  });

  test("angka mengganti mode dan panah menggerakkan radiogroup", async ({ page }) => {
    await page.keyboard.press("2");
    await expect(page.getByRole("radio", { name: "Tunggal" })).toHaveAttribute("aria-checked", "true");
    await page.getByRole("radio", { name: "Tunggal" }).focus();
    await page.keyboard.press("ArrowLeft");
    await expect(page.getByRole("radio", { name: "Spread" })).toHaveAttribute("aria-checked", "true");
    await expect(page.getByRole("radio", { name: "Spread" })).toBeFocused();
  });

  test("] melompat ke bab berikutnya dan diumumkan ke pembaca layar", async ({ page }) => {
    await page.keyboard.press("]");
    await expect(page.getByRole("status").filter({ hasText: "Bab 2 · Ibu Kos" })).toBeAttached();
  });

  test("dialog semua halaman: fokus masuk, panah bergerak, Esc mengembalikan fokus", async ({ page }) => {
    const trigger = page.getByRole("button", { name: "Semua halaman" });
    await trigger.focus();
    await page.keyboard.press("g");
    const dialog = page.getByRole("dialog", { name: "Semua halaman" });
    await expect(dialog.getByRole("button", { name: "Halaman 1", exact: true })).toBeFocused();
    await page.keyboard.press("ArrowRight");
    await expect(dialog.getByRole("button", { name: "Halaman 2", exact: true })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(dialog).toBeHidden();
    await expect(page.getByText(/^[1-3]\/24$/)).toBeVisible();

    await page.keyboard.press("g");
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
  });

  test("tanda tanya membuka daftar pintasan", async ({ page }) => {
    await page.keyboard.press("?");
    const help = page.getByRole("dialog", { name: "Pintasan keyboard" });
    await expect(help).toContainText("Balik halaman");
    await page.keyboard.press("Escape");
    await expect(help).toBeHidden();
  });

  test("B menandai halaman dan posisi terakhir ditawarkan saat dibuka lagi", async ({ page }) => {
    await page.keyboard.press("b");
    await expect(page.getByRole("button", { name: "Tandai halaman ini" })).toHaveAttribute("aria-pressed", "true");
    await page.keyboard.press("]");
    await expect(page.getByText(/^9\/24$/)).toBeVisible();
    await page.reload();
    await expect(page.getByRole("button", { name: "Lanjut baca" })).toBeVisible();
    await page.getByRole("button", { name: "Lanjut baca" }).click();
    await expect(page.getByText(/^9\/24$/)).toBeVisible();
  });

  test("mengetik komentar tidak memicu pintasan", async ({ page }) => {
    await page.keyboard.press("c");
    const input = page.getByLabel("Komentar", { exact: true });
    await expect(input).toBeFocused();
    await input.pressSequentially("gb");
    await expect(input).toHaveValue("gb");
    await expect(page.getByRole("dialog", { name: "Semua halaman" })).toHaveCount(0);
  });

  test("tautan ?hal= membuka halaman yang dituju", async ({ page }) => {
    await page.goto("/imersif/buku/b-kos-angker?hal=17");
    await expect(page.getByText(/^17\/24$/)).toBeVisible();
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

test.describe("engine Dunia (kontrol manual, tanpa Zavai) @3d", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/imersif/dunia/rumah-dago");
    // Tombol orb Zavai juga memakai canvas; yang diuji adalah adegan rumah.
    await expect(page.locator("canvas").first()).toBeVisible({ timeout: 30_000 });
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
    await expect(page.getByRole("button", { name: /Kamar utama\s*11,5 m²/ })).toBeVisible();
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
