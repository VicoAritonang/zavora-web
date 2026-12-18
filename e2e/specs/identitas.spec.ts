import { expect, hydrated, test } from "../fixtures";

/** @handle, halaman tautan (link-in-bio), multi-galaksi, dan Planet Management (mode demo, tanpa database). */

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

test.describe("multi-galaksi", () => {
  test("daftar galaksi bertema, masing-masing punya halaman sendiri", async ({ page }) => {
    await page.goto("/galaksi");
    await expect(page.getByRole("heading", { name: "Solarpunk" })).toBeVisible();
    await page.getByRole("link", { name: /Solarpunk/ }).click();
    await expect(page).toHaveURL(/\/galaksi\/solarpunk$/);
    // tanpa WebGL: padanan 2D, isinya planet komunitas di galaksi itu saja
    await expect(page.getByRole("heading", { name: /Planet Panel Desa/ })).toBeVisible();
    await expect(page.getByRole("heading", { name: /Planet Kaset Senja/ })).toHaveCount(0);
  });

  test("asteroid dimuat per planet", async ({ request }) => {
    const res = await request.get("/galaksi/kamar-hangat");
    expect(res.ok()).toBe(true);
    const bad = await request.get("/api/v1/galaksi/kamar-hangat/planet/bukan-id");
    expect(bad.status()).toBe(400);
  });

  test("Planet Management: host mendirikan planet di galaksi lain", async ({ page, loginAs }) => {
    await loginAs();
    await page.goto("/ruang/dev-lokal/planet");
    await hydrated(page);
    await page.getByRole("button", { name: "Dirikan planet" }).first().click();
    await page.getByRole("button", { name: /Nusantara Futura/ }).click();
    await page.getByLabel("Nama planet").fill("Kode Kawung");
    await page.getByRole("button", { name: "Dirikan planet" }).last().click();
    await expect(page.getByText("Planet Kode Kawung mengorbit di Nusantara Futura")).toBeVisible();

    await page.goto("/galaksi/nusantara-futura");
    await expect(page.getByRole("heading", { name: /Planet Kode Kawung/ })).toBeVisible();
  });
});
