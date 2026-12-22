import { expect, test } from "../fixtures";

/** Project desktop & mobile berjalan tanpa WebGL: semua pengalaman 3D harus punya padanan 2D. */
test.describe("tanpa WebGL: padanan 2D (plan/13 §4–5)", () => {
  test("Langit komunitas tampil sebagai daftar dengan semua tombolnya", async ({ page }) => {
    await page.goto("/galaksi/lofi-jogja");
    await expect(page.getByText("Perangkatmu belum mendukung 3D")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Bintang terbaru" })).toBeVisible();
    await expect(page.getByRole("button", { name: /Nyalakan bintang/ })).toBeVisible();
    await expect(page.locator("canvas")).toHaveCount(0);
  });

  test("Zavora Adventure tampil sebagai denah, ruangan, dan catatan arsitek", async ({ page }) => {
    await page.goto("/imersif/dunia/rumah-dago");
    await expect(page.getByRole("img", { name: "Denah Rumah Kompak Dago" })).toBeVisible();
    await expect(page.getByText("Pulau dapur").first()).toBeVisible();
    await expect(page.getByText("Lemari dinding")).toBeVisible();
  });

  test("landing memakai simbol SVG, bukan kanvas", async ({ page }) => {
    await page.goto("/");
    await page.waitForTimeout(2500); // melewati pemuatan idle
    await expect(page.locator("canvas:not(.world-canvas)")).toHaveCount(0); // kanvas 2D atmosfer bukan 3D
  });

  test("Galaksi tanpa WebGL tetap bisa dipakai di HP @mobile", async ({ page }) => {
    await page.goto("/galaksi/dev-lokal");
    await expect(page.getByText("Perangkatmu belum mendukung 3D")).toBeVisible();
  });
});
