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

test("tali lampu: ditarik atau lewat keyboard mengganti dunia, transisi bersih setelahnya", async ({ page }) => {
  await page.goto("/beranda");
  const html = page.locator("html");
  await expect(html).toHaveAttribute("data-theme", "light");
  const cord = page.getByRole("button", { name: "Mode malam" });
  const box = await cord.boundingBox();
  if (!box) throw new Error("tali lampu tidak terlihat");
  await page.mouse.move(box.x + box.width / 2, box.y + 44);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + 110, { steps: 6 });
  await page.mouse.up();
  await expect(html).toHaveAttribute("data-theme", "dark");
  await expect(html).not.toHaveAttribute("data-vt", /.+/);
  await expect(page.locator("#world-fx")).toHaveCount(0);
  await expect(page.locator('meta[name="theme-color"]').first()).toHaveAttribute("content", "#08060f");

  await page.getByRole("button", { name: "Mode terang" }).focus();
  await page.keyboard.press("Enter");
  await expect(html).toHaveAttribute("data-theme", "light");
});

test.describe("OS gelap", () => {
  test.use({ colorScheme: "dark" });
  test("kunjungan pertama mengikuti setelan OS", async ({ page }) => {
    await page.goto("/beranda");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.getByRole("button", { name: "Mode terang" })).toBeVisible();
  });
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
