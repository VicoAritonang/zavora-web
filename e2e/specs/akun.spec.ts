import { expect, test } from "../fixtures";

test.describe("soft-gate: semua cara masuk menjadi akun demo", () => {
  for (const cara of ["Lanjut dengan Google", "Lanjut dengan Apple", "Email", "Nomor HP"]) {
    test(`${cara} langsung masuk sebagai Zavora Demo dan niatnya dijalankan`, async ({ page }) => {
      await page.goto("/k/k-gadis-payung");
      await page.getByRole("button", { name: "Apresiasi", exact: true }).first().click();
      const gate = page.getByRole("dialog", { name: "Gabung ke Zavora" });
      await expect(gate).toContainText("Apresiasimu untuk Raka akan tersampaikan.");
      await gate.getByRole("button", { name: cara }).click();

      await expect(page).toHaveURL(/\/k\/k-gadis-payung/);
      await expect(page.getByText("Masuk sebagai Zavora Demo", { exact: true })).toBeVisible();
      await expect(page.getByRole("button", { name: /Diapresiasi/ })).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Navigasi utama" })).toContainText("Zavora Demo");
    });
  }

  test("komentar akun demo tersimpan setelah muat ulang", async ({ page, loginAs }) => {
    await loginAs();
    await page.goto("/k/k-pagi-lembang");
    await page.getByLabel("Tulis komentar").fill("Kabutnya halus sekali.");
    await page.getByRole("button", { name: "Kirim", exact: true }).click();
    await expect(page.getByText("Kabutnya halus sekali.")).toBeVisible();
    await page.reload();
    await expect(page.getByText("Kabutnya halus sekali.")).toBeVisible();
  });

  test("tombol Kembali di onboarding mempertahankan pilihan", async ({ page }) => {
    await page.goto("/kenalan");
    await page.getByRole("button", { name: /Dua-duanya/ }).click();
    await page.getByRole("button", { name: "Lanjut" }).click();
    await page.getByRole("button", { name: "Kembali" }).click();
    await expect(page.getByRole("button", { name: /Dua-duanya/ })).toHaveAttribute("aria-pressed", "true");
  });

  test("menutup soft-gate tidak menjalankan niat", async ({ page }) => {
    await page.goto("/k/k-gadis-payung");
    await page.getByRole("button", { name: "Apresiasi", exact: true }).first().click();
    await page.getByRole("button", { name: "Tutup" }).click();
    await expect(page.getByRole("dialog")).toBeHidden();
    await expect(page.getByRole("button", { name: "Apresiasi", exact: true }).first()).toBeVisible();
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("zavora-session") ?? "{}").state?.appreciated ?? []);
    expect(stored).toEqual([]);
  });

  test("focus trap: Tab tetap di dalam soft-gate", async ({ page }) => {
    await page.goto("/beranda");
    await page.getByRole("banner").getByRole("button", { name: "Gabung" }).click();
    const gate = page.getByRole("dialog", { name: "Gabung ke Zavora" });
    for (let i = 0; i < 10; i++) await page.keyboard.press("Tab");
    expect(await gate.evaluate((el) => el.contains(document.activeElement))).toBe(true);
  });
});
