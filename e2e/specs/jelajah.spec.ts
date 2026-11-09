import { expect, test } from "../fixtures";

test.describe("jelajah: filter, pencarian, layout", () => {
  test("chip format menyaring hasil dan tersimpan di URL (bisa dibagikan)", async ({ page }) => {
    await page.goto("/jelajah");
    const bar = page.locator('[data-jev="filter-bar"]');
    await bar.getByRole("button", { name: "Gelombang", exact: true }).click();
    await expect(page).toHaveURL(/format=gelombang/);
    await expect(page.getByText(/^\d+ karya/)).toBeVisible();

    await page.reload();
    await expect(bar.getByRole("button", { name: "Gelombang", exact: true })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText(/^\d+ karya/)).toBeVisible();
  });

  test("format + craft digabung, lalu chip aktif bisa dihapus", async ({ page }) => {
    await page.goto("/jelajah?format=kanvas&craft=desain");
    await expect(page.getByText(/^1 karya/)).toBeVisible();
    await page.locator("main").getByRole("button", { name: /^Desain/ }).filter({ hasText: "Desain" }).last().click();
    await expect(page).not.toHaveURL(/craft=desain/);
  });

  test("pencarian teks mencari judul, kota, dan tag", async ({ page }) => {
    await page.goto("/jelajah");
    await page.getByLabel("Cari karya").fill("semarang");
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/q=semarang/);
    await expect(page.locator("main").getByText("Pantura, 16:42").first()).toBeVisible();
  });

  test("hasil kosong menampilkan empty state dengan arahan", async ({ page }) => {
    await page.goto("/jelajah?q=zzzzzz");
    await expect(page.getByText("Belum ada karya yang cocok")).toBeVisible();
  });

  test("layout Rak Buku hanya berisi karya berhalaman", async ({ page }) => {
    await page.goto("/jelajah?layout=rak-buku");
    await expect(page.getByText("Arahkan ke punggung buku")).toBeVisible();
    await expect(page.locator("main").getByRole("link", { name: /Kos Angker/ }).first()).toBeVisible();
  });

  test("layout Etalase Maket menampilkan rumah dengan tombol Masuk", async ({ page }) => {
    await page.goto("/jelajah?format=dunia&layout=etalase-maket");
    await expect(page.getByText("Rumah Kompak Dago").first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Masuk ▸" })).toHaveAttribute("href", "/imersif/dunia/rumah-dago");
  });

  test("tombol layout memperbarui URL", async ({ page }) => {
    await page.goto("/jelajah");
    await page.getByRole("button", { name: "Lembar kontak" }).click();
    await expect(page).toHaveURL(/layout=contact-sheet/);
    await expect(page.getByText("KODAK 400TX")).toBeVisible();
  });
});
