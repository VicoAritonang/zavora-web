import { expect, test } from "../fixtures";

test.beforeEach(async ({ loginAs }) => {
  await loginAs();
});

test("ikut Trend mengubah seluruh aplikasi kecuali Studio Hours, dan bertahan setelah muat ulang", async ({ page }) => {
  const html = page.locator("html");
  await page.goto("/jam/jam-47-hujan");
  await expect(html).not.toHaveAttribute("data-trend", /.+/);
  await page.getByRole("button", { name: "Ikut Trend" }).click();
  await expect(html).toHaveAttribute("data-trend", "hujan");

  for (const p of ["/beranda", "/@raka", "/toko"]) {
    await page.goto(p);
    await expect(html, p).toHaveAttribute("data-trend", "hujan");
  }
  // skrip di <head> memasang temanya sebelum React berjalan
  await page.goto("/beranda", { waitUntil: "commit" });
  await expect(page.locator("#dunia-css")).toBeAttached();

  await page.goto("/studio-hours");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(html).not.toHaveAttribute("data-trend", /.+/);
  await page.goto("/jelajah");
  await expect(html).toHaveAttribute("data-trend", "hujan");
  // hiasan yang berayun tidak boleh memunculkan penggulung mendatar
  for (let i = 0; i < 8; i++) {
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
    await page.waitForTimeout(400);
  }
});

test("suasana bisa dilepas dari bilah atas tanpa berhenti mengikuti Trend", async ({ page }) => {
  await page.goto("/jam/jam-47-hujan");
  await page.getByRole("button", { name: "Ikut Trend" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-trend", "hujan");
  await page.getByRole("button", { name: "Suasana Trend Hujan" }).click();
  const lepas = page.getByRole("button", { name: "Kembali ke Zavora biasa" });
  await expect(lepas).toBeVisible();
  // panel harus berada di atas bola Zavai, jadi tidak ada bagian tombolnya yang tertutup
  const lapis = (el: Element) => { let z = 0; for (let n: Element | null = el; n; n = n.parentElement) z = Math.max(z, Number(getComputedStyle(n).zIndex) || 0); return z; };
  expect(await lepas.evaluate(lapis)).toBeGreaterThan(await page.getByRole("button", { name: /^Buka Zavai/ }).evaluate(lapis));
  await lepas.click();
  await expect(page.locator("html")).not.toHaveAttribute("data-trend", /.+/);
  await page.reload();
  await expect(page.getByRole("button", { name: /Kamu ikut/ })).toBeVisible();
  await expect(page.locator("html")).not.toHaveAttribute("data-trend", /.+/);
});

test("Kartu Kreator bisa dibalik dengan keyboard", async ({ page }) => {
  await page.goto("/@dita");
  const kartu = page.getByRole("button", { name: /Kartu Kreator Dita/ });
  await kartu.scrollIntoViewIfNeeded();
  await expect(kartu).toHaveAttribute("aria-pressed", "false");
  await kartu.focus();
  await page.keyboard.press("Enter");
  await expect(kartu).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByText("Field recording")).toBeVisible();
});
