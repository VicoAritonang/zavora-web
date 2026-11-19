import { expect, test } from "../fixtures";

test.describe("Rumah Kreator", () => {
  test("pengunjung berpindah ruangan seperti lobi: dok, panah, dan keyboard", async ({ page }) => {
    await page.goto("/@raka");
    const rumah = page.getByRole("region", { name: /Ruangan di rumah Raka/ });
    await expect(rumah).toBeVisible();
    const dock = page.getByRole("tablist", { name: "Ruangan" });
    await expect(dock.getByRole("tab", { name: /Studio/ })).toHaveAttribute("aria-selected", "true");

    await rumah.focus();
    await page.keyboard.press("ArrowRight");
    await expect(dock.getByRole("tab", { name: /Galeri/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByRole("link", { name: /^Bingkai 1:/ })).toBeVisible();

    await page.getByRole("button", { name: "Ruangan berikutnya" }).click();
    await expect(dock.getByRole("tab", { name: /Prestasi/ })).toHaveAttribute("aria-selected", "true");
    await page.getByRole("button", { name: /^Api Berkarya:/ }).click();
    await expect(page.getByRole("status").filter({ hasText: "Api Berkarya" })).toBeVisible();
  });

  test("pemilik menata rumah dan tatanannya bertahan setelah dimuat ulang", async ({ page, loginAs }) => {
    await loginAs();
    await page.goto("/@zavora.demo");
    await page.getByRole("button", { name: "Dekorasi" }).click();
    await page.getByRole("tab", { name: "Penghuni" }).click();
    await page.getByRole("button", { name: "Santai di sofa" }).click();
    const dock = page.getByRole("tablist", { name: "Ruangan" });
    await expect(dock.getByRole("tab", { name: /Ruang Tamu/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText("Kamu santai di ruang tamu")).toBeVisible();

    await page.getByRole("tab", { name: "Tata ruang" }).click();
    await page.getByRole("button", { name: "Sembunyikan" }).first().click();
    await expect(dock.getByRole("tab")).toHaveCount(3);

    await page.reload();
    await expect(page.getByText("Kamu santai di ruang tamu")).toBeVisible();
    await expect(page.getByRole("tablist", { name: "Ruangan" }).getByRole("tab")).toHaveCount(3);
  });

  test("tamu meninggalkan catatan di buku tamu", async ({ page, loginAs }) => {
    await loginAs();
    await page.goto("/@dita");
    await page.getByRole("tablist", { name: "Ruangan" }).getByRole("tab", { name: /Ruang Tamu/ }).click();
    await page.getByRole("button", { name: "Tulis di buku tamu" }).click();
    const sheet = page.getByRole("dialog", { name: "Buku tamu" });
    await sheet.getByLabel("Isi catatan").fill("Lampu tumblr-nya juara!");
    await sheet.getByRole("button", { name: "Tempel catatan" }).click();
    await expect(sheet.getByText("Lampu tumblr-nya juara!")).toBeVisible();
  });
});
