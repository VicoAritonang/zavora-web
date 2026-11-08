import { expect, test } from "../fixtures";
import { mockPng } from "../mock-data";

test.describe("composer (/buat)", () => {
  test.beforeEach(async ({ page, loginAs }) => {
    await loginAs();
    await page.goto("/buat");
  });

  test("unggah gambar: format terdeteksi, pratinjau, lalu tayang", async ({ page }) => {
    const tayang = page.getByRole("button", { name: "Tayangkan" });
    await expect(tayang).toBeDisabled();
    await expect(page.getByText("Unggah file dulu")).toBeVisible();

    await page.locator('input[type="file"]').setInputFiles({ name: "hujan-di-braga.png", mimeType: "image/png", buffer: mockPng() });
    await expect(page.getByText("terdeteksi:")).toContainText("Kanvas");
    await expect(page.getByLabel(/Judul/)).toHaveValue("hujan di braga");
    await expect(page.locator("aside img")).toBeVisible(); // pratinjau wajah format

    // label AI wajib dijawab sebelum tayang
    await expect(tayang).toBeDisabled();
    await expect(page.getByText("Jawab label AI")).toBeVisible();
    await page.getByLabel(/Tanpa AI generatif/).check();
    await expect(tayang).toBeEnabled();

    await tayang.click();
    await expect(page.getByRole("heading", { name: "Karyamu sudah tayang." })).toBeVisible({ timeout: 20_000 });
  });

  test("wajah Cetak bisa dipilih untuk gambar", async ({ page }) => {
    await page.locator('input[type="file"]').setInputFiles({ name: "foto.png", mimeType: "image/png", buffer: mockPng() });
    await page.getByRole("button", { name: "Wajah Cetak" }).click();
    await expect(page.getByText("Pratinjau di feed · wajah Cetak")).toBeVisible();
  });

  test("audio terdeteksi sebagai Gelombang", async ({ page }) => {
    await page.locator('input[type="file"]').setInputFiles({ name: "demo.mp3", mimeType: "audio/mpeg", buffer: Buffer.from([0xff, 0xfb, 0x90, 0x00]) });
    await expect(page.getByText("terdeteksi:")).toContainText("Gelombang");
    await expect(page.getByRole("button", { name: "Musik", exact: true })).toHaveAttribute("aria-pressed", "true");
  });

  test("draf tersimpan otomatis", async ({ page }) => {
    await page.getByLabel(/Judul/).fill("Draf uji");
    await expect(page.getByText("Tersimpan ✓")).toBeVisible();
    expect(await page.evaluate(() => JSON.parse(localStorage.getItem("zavora-draft") ?? "{}").title)).toBe("Draf uji");
  });

  test("toggle Minta kritik membuka pilihan fokus", async ({ page }) => {
    const sw = page.getByRole("switch", { name: "Aku mau kritik" });
    await expect(sw).toHaveAttribute("aria-checked", "true");
    await expect(page.getByRole("button", { name: "Komposisi" })).toBeVisible();
    await sw.click();
    await expect(sw).toHaveAttribute("aria-checked", "false");
    await expect(page.getByRole("button", { name: "Komposisi" })).toBeHidden();
  });
});
