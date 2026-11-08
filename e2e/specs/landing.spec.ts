import { expect, test } from "../fixtures";

test.describe("landing (visitor tanpa login)", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("chip 'Aku suka' menyaring showcase dan meneruskan ke Jelajah", async ({ page }) => {
    const musik = page.getByRole("group", { name: "Pilih craft yang kamu suka" }).getByRole("button", { name: "Musik" });
    await musik.click();
    await expect(musik).toHaveAttribute("aria-pressed", "true");
    const showcase = page.locator('[data-jev="landing-karya"]');
    await expect(showcase).toContainText("Disaring untuk Musik");
    await expect(showcase).toContainText("Angkot Terakhir");
    await page.getByRole("link", { name: "Mulai menjelajah" }).click();
    await expect(page).toHaveURL(/\/jelajah\?craft=musik/);
  });

  test("memilih chip yang sama lagi menghapus saringan", async ({ page }) => {
    const chip = page.getByRole("group", { name: "Pilih craft yang kamu suka" }).getByRole("button", { name: "Foto" });
    await chip.click();
    await chip.click();
    await expect(chip).toHaveAttribute("aria-pressed", "false");
    await expect(page.locator('[data-jev="landing-karya"]')).toContainText("Pilih craft di atas");
  });

  test("grid Signal membuka detail saat disentuh (reveal on demand)", async ({ page }) => {
    const card = page.getByRole("button", { name: /Identitas/ });
    await expect(card).toHaveAttribute("aria-expanded", "false");
    await card.click();
    await expect(card).toHaveAttribute("aria-expanded", "true");
    await expect(page.getByText("Tanpa angka followers di header.")).toBeVisible();
  });

  test("slider Jejak bisa digeser dengan keyboard", async ({ page }) => {
    const slider = page.getByLabel("Geser untuk melihat tahap proses");
    await slider.focus();
    await slider.press("Home");
    await expect(slider).toHaveValue("2");
  });

  test("Gabung di kartu Ruang membuka soft-gate, bukan halaman login", async ({ page }) => {
    await page.locator('[data-jev="landing-ruang"]').getByRole("button", { name: "Gabung" }).first().click();
    const gate = page.getByRole("dialog", { name: "Gabung ke Zavora" });
    await expect(gate).toBeVisible();
    await expect(gate).toContainText("Kamu akan bergabung ke Ruang Ilustrasi Karakter.");
    await page.keyboard.press("Escape");
    await expect(gate).toBeHidden();
    await expect(page).toHaveURL(/\/$/);
  });

  test("penutup Dark Zavora tampil dengan CTA", async ({ page }) => {
    await expect(page.getByText("Kamu nggak harus terkenal dulu untuk dihargai di sini.")).toBeVisible();
    await expect(page.getByRole("button", { name: "Gabung gratis" })).toBeVisible();
  });
});
