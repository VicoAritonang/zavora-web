import { expect, hydrated, test } from "../fixtures";

/** @handle, halaman tautan (link-in-bio), dan langit komunitas (mode demo, tanpa database). */

test.describe("@handle", () => {
  test("cek ketersediaan langsung saat mengetik, dengan saran", async ({ page, loginAs }) => {
    await loginAs();
    await page.goto("/pengaturan");
    await hydrated(page);
    const input = page.getByLabel("Nama pengguna");
    await input.fill("raka");
    await expect(page.getByText("Sudah dipakai orang lain.")).toBeVisible();
    await expect(page.getByRole("button", { name: "@raka.id" })).toBeVisible();
    await input.fill("admin");
    await expect(page.getByText("Nama ini dipakai Zavora dan tidak tersedia.")).toBeVisible();
    await input.fill("raka..dua");
    await expect(page.getByText("Tidak boleh ada dua titik berurutan.")).toBeVisible();
    await input.fill("kreator.baru");
    await expect(page.getByText("@kreator.baru tersedia.")).toBeVisible();
  });
});

test.describe("halaman tautan", () => {
  test("halaman utama tampil sebagai landing di profil, halaman lain punya alamat sendiri", async ({ page }) => {
    await page.goto("/@raka");
    const links = page.getByRole("region", { name: "Tautan Raka Pratama" });
    await expect(links.getByRole("link", { name: /Daftar harga komisi/ })).toBeVisible();
    await links.getByRole("link", { name: "Komisi Raka" }).click();
    await expect(page).toHaveURL(/\/@raka\/komisi$/);
    await expect(page.getByRole("heading", { name: "Komisi Raka" })).toBeVisible();
    await expect(page.getByRole("link", { name: /Tanya dulu lewat WhatsApp/ })).toHaveAttribute("href", "https://wa.me/6281200000000");
  });

  test("halaman yang tidak ada → 404", async ({ page }) => {
    const res = await page.goto("/@raka/tidak-ada");
    expect(res?.status()).toBe(404);
  });

  test("akun demo menyusun halaman tautan dan langsung tampil di profilnya", async ({ page, loginAs }) => {
    await loginAs();
    await page.goto("/pengaturan/tautan");
    await hydrated(page);
    await page.getByRole("button", { name: "Buat halaman pertama" }).click();
    await page.getByRole("button", { name: "Tautan", exact: true }).click();
    await page.getByLabel("Label").last().fill("Portofolio");
    await page.getByLabel("Alamat tautan").last().fill("javascript:alert(1)");
    await page.getByRole("button", { name: "Simpan halaman" }).click();
    await expect(page.getByText("Tautan harus berupa alamat http(s) yang valid")).toBeVisible();
    await page.getByLabel("Alamat tautan").last().fill("behance.net/zavorademo");
    await page.getByRole("button", { name: "Simpan halaman" }).click();
    await expect(page.getByText("Halaman tautan tersimpan")).toBeVisible();

    await page.goto("/@zavora.demo");
    await expect(page.getByRole("link", { name: /Portofolio/ }).first()).toHaveAttribute("href", "https://behance.net/zavorademo");
  });
});

test.describe("langit komunitas", () => {
  test("daftar langit bisa disaring menurut suasana, alamat tema lama dialihkan", async ({ page }) => {
    await page.goto("/galaksi/solarpunk");
    await expect(page).toHaveURL(/\/galaksi\?tema=solarpunk$/);
    await page.getByRole("button", { name: "Kamar Hangat" }).click();
    await expect(page).toHaveURL(/tema=kamar-hangat$/);
    await expect(page.getByRole("link", { name: /Kaset Senja/ })).toBeVisible();
    await expect(page.getByRole("link", { name: /Neon Simpang Lima/ })).toHaveCount(0);
    await page.getByRole("link", { name: /Kaset Senja/ }).click();
    await expect(page).toHaveURL(/\/galaksi\/lofi-jogja$/);
    await expect(page.getByRole("heading", { name: "Kaset Senja" })).toBeVisible();
  });

  test("tamu diarahkan masuk sebelum menyalakan bintang", async ({ page }) => {
    await page.goto("/galaksi/lofi-jogja");
    await hydrated(page);
    await page.getByRole("button", { name: /Nyalakan bintang/ }).click();
    await expect(page.getByText("Nyalakan bintang pertamamu di Lo-fi Jogja.")).toBeVisible();
  });

  test("satu bintang sehari: nyala, tetap ada setelah dimuat ulang, bisa dipadamkan", async ({ page, loginAs }) => {
    await loginAs();
    await page.goto("/ruang/dev-lokal");
    await page.getByRole("link", { name: "Nyalakan bintang" }).click();
    await page.getByLabel(/Satu kalimat tentang hari ini/).fill("Bug tiga hari akhirnya ketemu.");
    await page.getByRole("button", { name: "Nyalakan", exact: true }).click();
    await expect(page.getByText("Bintangmu menyala")).toBeVisible();
    await page.reload();
    await hydrated(page);
    await page.getByRole("button", { name: "Bintangmu hari ini" }).click();
    const kartu = page.getByRole("region", { name: "Bintang", exact: true });
    await expect(kartu.getByText("Bug tiga hari akhirnya ketemu.")).toBeVisible();
    await expect(kartu.getByRole("button", { name: "Sinari" })).toHaveCount(0);
    await kartu.getByRole("button", { name: "Padamkan bintang" }).click();
    await kartu.getByRole("button", { name: /Tekan sekali lagi/ }).click();
    await expect(page.getByRole("button", { name: /Nyalakan bintang/ })).toBeVisible();
  });

  test("rasi estafet: isi satu titik, lalu tunggu giliran", async ({ page, loginAs }) => {
    await loginAs();
    await page.goto("/galaksi/lofi-jogja");
    await hydrated(page);
    await page.getByRole("button", { name: /Lanjutkan/ }).click();
    const panel = page.getByRole("region", { name: "Rasi estafet" });
    await panel.getByLabel(/Titik ke-6/).fill("Lalu semua lampu menyala lagi.");
    await panel.getByRole("button", { name: "Isi titik ini" }).click();
    await expect(panel.getByText("Lalu semua lampu menyala lagi.")).toBeVisible();
    await expect(panel.getByText(/Titik terakhir milikmu/)).toBeVisible();
  });

  test("sinyal bantuan: tawaran tercatat sekali", async ({ page, loginAs }) => {
    await loginAs();
    await page.goto("/galaksi");
    await page.locator('[data-tur="galaksi-sinyal"] a').first().click();
    const panel = page.getByRole("region", { name: "Sinyal" });
    await panel.getByRole("button", { name: "Aku bisa bantu" }).click();
    await expect(panel.getByText("Menawarkan bantuan")).toBeVisible();
    await expect(panel.getByRole("button", { name: "Kamu sinari" })).toBeVisible();
    await expect(panel.getByRole("button", { name: "Aku bisa bantu" })).toHaveCount(0);
  });

  test("host menata langit: nama dan suasana baru tampil di galaksi", async ({ page, loginAs }) => {
    await loginAs();
    await page.goto("/ruang/dev-lokal/planet");
    await hydrated(page);
    await page.getByLabel("Nama langit").fill("Kode Kawung");
    await page.getByRole("button", { name: /Nusantara Futura/ }).click();
    await page.getByRole("button", { name: "Simpan langit" }).click();
    await expect(page.getByText("Langit tersimpan")).toBeVisible();
    await page.goto("/galaksi?tema=nusantara-futura");
    await expect(page.getByRole("link", { name: /Kode Kawung/ })).toBeVisible();
  });

  test("API: mode demo tidak menulis, masukan salah ditolak", async ({ request }) => {
    expect((await request.get("/api/v1/langit/tidak-ada")).status()).toBe(404);
    expect((await request.post("/api/v1/langit/lofi-jogja", { data: { aksi: "padam", bintang: "'; drop table" } })).status()).toBe(400);
    expect((await request.post("/api/v1/langit/lofi-jogja", { data: { aksi: "rasi-buka", bentuk: "ikan", judul: "Uji", ajakan: "" } })).status()).toBe(409);
  });
});

test.describe("langit komunitas 3D @3d", () => {
  test("kanvas menyala dan planetnya bernama", async ({ page }) => {
    await page.goto("/galaksi/lofi-jogja");
    await expect(page.locator("canvas").first()).toBeVisible({ timeout: 40_000 });
    await page.getByRole("button", { name: "Kaset Senja" }).click({ timeout: 40_000 });
    await expect(page.getByRole("region", { name: "Langit Lo-fi Jogja" })).toBeVisible();
  });
});
