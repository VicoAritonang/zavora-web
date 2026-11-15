import { expect, test } from "../fixtures";

test.describe("Ruang", () => {
  test.beforeEach(async ({ loginAs }) => {
    await loginAs({ joinedRooms: [] });
  });

  test("gabung ke Ruang lalu memperkenalkan diri di thread Sambutan", async ({ page }) => {
    await page.goto("/ruang/ilustrasi-karakter");
    const header = page.locator("main header").first();
    await header.getByRole("button", { name: "Gabung" }).click();
    await expect(header.getByRole("button", { name: "✓ Bergabung" })).toBeVisible();

    await page.getByRole("button", { name: /Halo, aku baru!/ }).click();
    await page.getByLabel("Perkenalan").fill("Halo, aku sedang belajar menggambar tangan.");
    await page.getByRole("button", { name: "Kenalan" }).click();
    await expect(page.getByText("Halo, aku sedang belajar menggambar tangan.")).toBeVisible();
    await expect(page.getByText("Host sudah diberi tahu.")).toBeVisible();
  });

  test("tab Tentang menampilkan aturan Ruang", async ({ page }) => {
    await page.goto("/ruang/ilustrasi-karakter");
    await page.getByRole("tab", { name: "Tentang" }).click();
    await expect(page.getByText("Kritik karya, bukan orangnya.")).toBeVisible();
  });
});

test.describe("Crew", () => {
  test("melamar slot peran dengan karya sebagai bukti", async ({ page, loginAs }) => {
    await loginAs();
    await page.goto("/crew/ep-senja");
    const slot = page.locator("aside div").filter({ hasText: /^\+Vokalis/ }).first();
    await slot.getByRole("button", { name: "Lamar" }).click();

    const sheet = page.getByRole("dialog", { name: "Lamar Vokalis" });
    const kirim = sheet.getByRole("button", { name: "Kirim lamaran" });
    await expect(kirim).toBeDisabled();
    await sheet.locator('button[aria-pressed="false"]').first().click();
    await expect(kirim).toBeDisabled(); // pesan masih kosong
    await sheet.getByLabel("Pesan singkat").fill("Aku biasa rekam vokal lembut di kamar, bisa 4 jam/minggu.");
    await kirim.click();

    await expect(sheet.getByText("Lamaranmu terkirim.")).toBeVisible();
    await sheet.getByRole("button", { name: "Selesai" }).click();
    await expect(slot.getByRole("button", { name: /Terkirim/ })).toBeDisabled();
  });

  test("slot yang sudah terisi tidak bisa dilamar", async ({ page }) => {
    await page.goto("/crew/ep-senja");
    const filled = page.locator("aside").getByText("diisi").first();
    await expect(filled).toBeVisible();
  });
});

test.describe("Jam, Belajar, Peluang", () => {
  test.beforeEach(async ({ loginAs }) => {
    await loginAs();
  });

  test("ikut Trend dan buka tab Aturan & hadiah", async ({ page }) => {
    await page.goto("/jam/jam-47-hujan");
    await expect(page.getByRole("timer")).toBeVisible();
    await page.getByRole("button", { name: "Ikut Trend" }).click();
    await expect(page.getByRole("button", { name: /Kamu ikut/ })).toBeVisible();
    await expect(page.getByRole("link", { name: "Kirim entri" })).toHaveAttribute("href", "/buat?jam=jam-47-hujan");
    await page.getByRole("tab", { name: "Aturan & hadiah" }).click();
    await expect(page.getByText("Pameran di Galeri Jam + cetak zine")).toBeVisible();
  });

  test("countdown Trend berjalan mundur", async ({ page }) => {
    await page.goto("/jam/jam-47-hujan");
    const timer = page.getByRole("timer");
    const a = await timer.textContent();
    await page.waitForTimeout(2100);
    expect(await timer.textContent()).not.toBe(a);
  });

  test("'Aku juga mau' menambah hitungan", async ({ page }) => {
    await page.goto("/belajar");
    const card = page.locator("article").filter({ hasText: "Menggambar digital dari nol" });
    await expect(card).toContainText("124");
    await card.getByRole("button", { name: "Aku juga mau" }).click();
    await expect(card).toContainText("125");
    await expect(card.getByRole("button", { name: "✓ Aku juga mau" })).toBeVisible();
  });

  test("alur kandidat Peluang: Lihat → Challenge → Trial", async ({ page }) => {
    await page.goto("/peluang/junior-illustrator-kedai");
    await page.getByRole("button", { name: "Lamar dengan karya" }).click();
    const next = page.getByRole("button", { name: "Lanjut ke Trial" });
    await expect(next).toBeDisabled(); // jawaban Challenge wajib
    await page.getByPlaceholder("Jawabanmu + proses berpikirnya…").fill("Maskot dibuat lebih ekspresif; warna disederhanakan jadi 3.");
    await next.click();
    await expect(page.getByRole("button", { name: "Lanjut ke Kerja Bareng" })).toBeVisible();
    await expect(page.getByText("Proyek berbayar kecil 3 hari.")).toBeVisible();
  });
});
