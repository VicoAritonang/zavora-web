import { expect, test } from "../fixtures";

/** Project desktop & mobile berjalan tanpa WebGL: semua pengalaman 3D harus punya padanan 2D. */
test.describe("tanpa WebGL: padanan 2D (plan/13 §4–5)", () => {
  test("Galaksi tampil sebagai kelompok rasi", async ({ page }) => {
    await page.goto("/galaksi");
    await expect(page.getByText("Perangkatmu belum mendukung 3D")).toBeVisible();
    await expect(page.getByRole("heading", { name: /Rasi .* karya/ }).first()).toBeVisible();
    await expect(page.locator("canvas")).toHaveCount(0);
  });

  test("Zavora Adventure tampil sebagai denah, ruangan, dan catatan arsitek", async ({ page }) => {
    await page.goto("/imersif/dunia/rumah-dago");
    await expect(page.getByRole("img", { name: "Denah Rumah Tropis Dago" })).toBeVisible();
    await expect(page.getByText("Void tangga").first()).toBeVisible();
    await expect(page.getByText("Teritisan 1,2 m")).toBeVisible();
  });

  test("landing memakai simbol SVG, bukan kanvas", async ({ page }) => {
    await page.goto("/");
    await page.waitForTimeout(2500); // melewati pemuatan idle Logo Hidup
    await expect(page.locator("canvas")).toHaveCount(0);
  });

  test("Galaksi tanpa WebGL tetap bisa dipakai di HP @mobile", async ({ page }) => {
    await page.goto("/galaksi");
    await expect(page.getByText("Perangkatmu belum mendukung 3D")).toBeVisible();
  });
});
