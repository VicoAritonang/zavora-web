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

  test("setiap Ruang punya identitas sendiri dan host bisa mengubahnya", async ({ page }) => {
    await page.goto("/ruang/lofi-jogja");
    await expect(page.getByRole("img", { name: "Bendera Lo-fi Jogja" })).toBeVisible();
    await expect(page.getByText("Pelan-pelan saja, yang penting groove.")).toBeVisible();
    await expect(page.getByText(/920 Sedulur Beat/).first()).toBeVisible();

    await page.getByRole("button", { name: "Atur identitas" }).click();
    await page.getByRole("tab", { name: "Suara" }).click();
    const motto = page.locator("label").filter({ hasText: "Motto" }).getByRole("textbox");
    await motto.fill("Kaset tua, telinga baru.");
    await page.locator("label").filter({ hasText: "Sebutan anggota" }).getByRole("textbox").fill("Penjaga Pita");
    await expect(page.getByText("“Kaset tua, telinga baru.”")).toBeVisible();
    await expect(page.getByText(/920 Penjaga Pita/).first()).toBeVisible();
    await page.reload();
    await expect(page.getByText("“Kaset tua, telinga baru.”")).toBeVisible();
  });

  test("bergabung disambut salam khas Ruang", async ({ page }) => {
    await page.goto("/ruang/game-dev-nusantara");
    await page.locator("main header").first().getByRole("button", { name: "Gabung" }).click();
    await expect(page.getByText("Kamu Player ke-1.311 di Game Dev Nusantara.")).toBeVisible();
  });

  test("tab Tentang menampilkan aturan Ruang", async ({ page }) => {
    await page.goto("/ruang/ilustrasi-karakter");
    await page.getByRole("tab", { name: "Tentang" }).click();
    await expect(page.getByText("Kritik karya, bukan orangnya.")).toBeVisible();
  });
});

test.describe("Crew", () => {
  test("mengirim kartu kreator ke kursi kosong, lalu ketua menerimanya", async ({ page, loginAs }) => {
    await loginAs();
    await page.goto("/crew/ep-senja");
    const slot = page.locator('[data-slot="Vokalis"]');
    await slot.getByRole("button", { name: "Kirim kartu" }).click();

    const sheet = page.getByRole("dialog", { name: "Kirim kartu untuk Vokalis" });
    const kirim = sheet.getByRole("button", { name: "Kirim kartu", exact: true });
    await expect(kirim).toBeDisabled();
    await sheet.locator('button[aria-pressed="false"]').first().click();
    await expect(kirim).toBeDisabled(); // pesan masih kosong
    await sheet.getByLabel("Pesan singkat").fill("Aku biasa rekam vokal lembut di kamar, bisa 4 jam/minggu.");
    await sheet.getByRole("button", { name: "Balik kartu: lihat alamat" }).click();
    await kirim.click();

    // amplop disegel lalu terbang ke meja ketua
    await expect(sheet.getByText("Kartumu terkirim.")).toBeVisible({ timeout: 10_000 });
    await sheet.getByRole("button", { name: "Selesai" }).click();
    await expect(slot.getByRole("button", { name: /Terkirim/ })).toBeDisabled();
    await expect(page.locator("aside").getByText(/Kartumu tergeletak di meja Dita|Dita sedang membaca/)).toBeVisible();
    await expect(page.getByText("Kamu duduk di kursi ini")).toBeVisible({ timeout: 25_000 });
  });

  test("slot yang sudah terisi tidak bisa dilamar", async ({ page }) => {
    await page.goto("/crew/ep-senja");
    const filled = page.locator("aside").getByText("diisi").first();
    await expect(filled).toBeVisible();
  });

  test("ketua menerima kartu ke kursi di Markas", async ({ page, loginAs }) => {
    await loginAs();
    await page.goto("/crew/markas");
    await expect(page.getByRole("tab", { name: /Zine Hujan Kota/ })).toBeVisible();
    await expect(page.getByText("6 menunggu")).toBeVisible();
    await page.getByRole("button", { name: "Terima", exact: true }).click();
    await expect(page.getByText(/duduk di kursi Ilustrator sampul/)).toBeVisible();
    await expect(page.getByText("5 menunggu")).toBeVisible();
    await expect(page.getByRole("button", { name: /Ilustrator sampul: diisi/ })).toBeVisible();
  });

  test("mengumpulkan Crew baru lalu kartu berdatangan di Markas", async ({ page, loginAs }) => {
    await loginAs();
    await page.goto("/crew/buka");
    await page.getByPlaceholder("mis. Komik Pendek Pasar Malam").fill("Komik Pasar Malam");
    await page.getByPlaceholder("Apa yang akan kalian rilis, dan kapan?").fill("Komik 12 halaman tentang pasar malam, rilis Januari.");
    await page.getByRole("button", { name: /Kibarkan panji/ }).click();
    await expect(page.getByText("Panji Komik Pasar Malam berkibar.")).toBeVisible();
    await page.getByRole("link", { name: "Ke Markas Ketua" }).click();
    await expect(page.getByRole("tab", { name: /Komik Pasar Malam/ })).toHaveAttribute("aria-selected", "true");
    await expect(page.getByText(/[1-9] menunggu/)).toBeVisible({ timeout: 10_000 });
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

  test("alur kandidat Peluang: Kirim kartu → Challenge → Trial", async ({ page }) => {
    await page.goto("/peluang/junior-illustrator-kedai");
    await page.getByRole("button", { name: "Kirim kartu kreator" }).click();
    const sheet = page.getByRole("dialog", { name: "Kirim kartu untuk Junior Illustrator" });
    await sheet.locator('button[aria-pressed="false"]').first().click();
    await sheet.getByLabel("Pesan singkat").fill("Suka menggambar maskot makanan.");
    await sheet.getByRole("button", { name: "Kirim kartu", exact: true }).click();
    await sheet.getByRole("button", { name: "Selesai" }).click({ timeout: 10_000 });
    const next = page.getByRole("button", { name: "Lanjut ke Trial" });
    await expect(next).toBeDisabled(); // jawaban Challenge wajib
    await page.getByPlaceholder("Jawabanmu + proses berpikirnya…").fill("Maskot dibuat lebih ekspresif; warna disederhanakan jadi 3.");
    await next.click();
    await expect(page.getByRole("button", { name: "Lanjut ke Kerja Bareng" })).toBeVisible();
    await expect(page.getByText("Proyek berbayar kecil 3 hari.")).toBeVisible();
  });
});
