import { expect, test } from "../fixtures";

test("mode malam diterapkan sebelum paint dan bertahan setelah reload", async ({ page }) => {
  await page.goto("/beranda");
  await page.getByRole("button", { name: "Mode malam" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.getByRole("button", { name: "Mode terang" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("Studio Hours: timer fokus berjalan dan sesi bisa diakhiri dengan tenang", async ({ page }) => {
  await page.goto("/studio-hours");
  const timer = page.getByRole("timer");
  await expect(timer).toContainText("25:00");
  await page.getByLabel("Sedang mengerjakan").fill("line art bab 2");
  await page.getByRole("button", { name: "Mulai" }).click();
  await expect(timer).toContainText(/24:5\d/, { timeout: 5_000 });
  await page.getByRole("button", { name: "Jeda" }).click();
  await page.getByRole("button", { name: "Selesai" }).click();
  await expect(page.getByText("Sesi bagus.")).toBeVisible();
  await expect(page.getByText("“line art bab 2”")).toBeVisible();
});

test("reduced motion: halaman tetap bisa dipakai", async ({ browser }) => {
  const ctx = await browser.newContext({ reducedMotion: "reduce" });
  const page = await ctx.newPage();
  await page.goto("/");
  await expect(page.getByText("Berkarya.", { exact: true })).toBeVisible();
  await ctx.close();
});
