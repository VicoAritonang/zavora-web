import { expect, test } from "../fixtures";

test.describe("soft-gate menyimpan niat → onboarding → niat dijalankan", () => {
  test("apresiasi sebagai tamu terkirim otomatis setelah onboarding", async ({ page }) => {
    await page.goto("/k/k-gadis-payung");
    await page.getByRole("button", { name: "Apresiasi", exact: true }).first().click();

    const gate = page.getByRole("dialog", { name: "Gabung ke Zavora" });
    await expect(gate).toContainText("Apresiasimu untuk Raka akan tersampaikan.");
    await gate.getByRole("button", { name: "Lanjut dengan Google" }).click();

    await expect(page).toHaveURL(/\/kenalan/);
    await expect(page.getByText("Niatmu tersimpan")).toBeVisible();

    const lanjut = page.getByRole("button", { name: "Lanjut" });
    await expect(lanjut).toBeDisabled();
    await page.getByLabel("Nama panggilan (opsional)").fill("Sari");
    await page.getByRole("button", { name: /Aku menikmati karya/ }).click();
    await lanjut.click();

    await expect(page.getByRole("heading", { name: "Karya apa yang kamu suka?" })).toBeVisible();
    await page.getByRole("button", { name: "Ilustrasi" }).first().click();
    await lanjut.click();

    await page.getByRole("button", { name: /Menikmati & mendukung kreator/ }).click();
    await lanjut.click();

    await expect(page.getByRole("heading", { name: "Pilih Ruang pertamamu" })).toBeVisible();
    const selesai = page.getByRole("button", { name: "Selesai, masuk" });
    await expect(selesai).toBeDisabled();
    await page.getByRole("button", { name: /Ilustrasi Karakter/ }).click();
    await selesai.click();

    await expect(page.getByText("Selamat datang, Sari.")).toBeVisible();
    await expect(page.getByText("Apresiasi terkirim ke Raka ✓").first()).toBeVisible();
    await expect(page).toHaveURL(/\/k\/k-gadis-payung/, { timeout: 15_000 });
    await expect(page.getByRole("button", { name: /Diapresiasi/ })).toBeVisible();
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
