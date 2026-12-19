import { expect, test } from "../fixtures";

const ROUTES: [string, RegExp][] = [
  ["/", /Berkarya/],
  ["/beranda", /Untukmu/],
  ["/jelajah", /Karya kreator Indonesia/],
  ["/k/k-gadis-payung", /Gadis Payung/],
  ["/@raka", /Raka Pratama/],
  ["/ruang", /Ruang kecil/],
  ["/ruang/lofi-jogja", /Lo-fi Jogja/],
  ["/jam", /Apa yang bisa kamu buat/],
  ["/jam/jam-47-hujan", /Hujan/],
  ["/crew", /lebih besar/],
  ["/crew/ep-senja", /EP Senja/],
  ["/crew/buka", /Kibarkan panjimu/],
  ["/crew/markas", /Markas Ketua/],
  ["/belajar", /jadi lebih baik/],
  ["/peluang", /isi kursi yang kosong/],
  ["/peluang/frontend-umkm", /Frontend Engineer/],
  ["/buat", /Bagikan yang kamu buat/],
  ["/kenalan", /Kenalan dulu/],
  ["/studio-hours", /Studio Hours/],
  ["/piagam-ai", /Piagam AI/],
  ["/tentang", /Kedalaman mengalahkan keluasan/],
];

test.describe("semua halaman utama terbuka tanpa error", () => {
  for (const [path, heading] of ROUTES) {
    test(path, async ({ page }) => {
      const res = await page.goto(path);
      expect(res?.status()).toBeLessThan(400);
      await expect(page.locator("body")).toContainText(heading);
      await expect(page).toHaveTitle(/Zavora/);
    });
  }

  test("profil memakai URL brand /@handle", async ({ page }) => {
    await page.goto("/@dita");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Dita Anjani");
  });

  test("halaman tidak dikenal menampilkan 404 yang ramah", async ({ page }) => {
    const res = await page.goto("/k/tidak-ada");
    expect(res?.status()).toBe(404);
    await expect(page.getByText("Dua bentuk ini belum bertemu di sini.")).toBeVisible();
  });
});

test.describe("navigasi shell", () => {
  test("sidebar membawa ke halaman yang tepat dan menandai halaman aktif", async ({ page }) => {
    await page.goto("/beranda");
    const nav = page.getByRole("navigation", { name: "Navigasi utama" });
    await nav.getByRole("link", { name: "Trends" }).click();
    await expect(page).toHaveURL(/\/jam$/);
    await expect(nav.getByRole("link", { name: "Trends" })).toHaveAttribute("aria-current", "page");
  });

  test("sesi tersimpan: membuka / langsung dibawa ke /beranda, logo tetap membuka landing", async ({ page, loginAs }) => {
    await loginAs();
    await page.goto("/");
    await expect(page).toHaveURL(/\/beranda$/);
    await page.getByRole("navigation", { name: "Navigasi utama" }).getByRole("link", { name: "Zavora, halaman utama" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText("Berkarya.", { exact: true })).toBeVisible();
  });

  test("tamu yang membuka / tetap melihat landing", async ({ page }) => {
    await page.goto("/");
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByText("Sentuh tutsnya")).toHaveCount(0);
  });

  test("sidebar menempel di tepi kiri pada layar lebar", async ({ page }) => {
    await page.setViewportSize({ width: 1920, height: 1000 });
    await page.goto("/beranda");
    const box = await page.getByRole("navigation", { name: "Navigasi utama" }).boundingBox();
    expect(box?.x).toBe(0);
    await page.mouse.wheel(0, 1500);
    expect((await page.getByRole("navigation", { name: "Navigasi utama" }).boundingBox())?.y).toBe(0);
  });

  test("tautan lompat ke konten tersedia untuk keyboard", async ({ page }) => {
    await page.goto("/beranda");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Lompat ke konten" })).toBeFocused();
  });
});

test.describe("mobile @mobile", () => {
  test("bottom tab bar tampil dan berfungsi @mobile", async ({ page }) => {
    await page.goto("/beranda");
    const bar = page.getByRole("navigation", { name: "Navigasi bawah" });
    await expect(bar).toBeVisible();
    await bar.getByRole("link", { name: "Ruang" }).click();
    await expect(page).toHaveURL(/\/ruang$/);
  });

  test("landing tidak punya scroll horizontal @mobile", async ({ page }) => {
    await page.goto("/");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });

  test("detail karya terbaca di layar HP @mobile", async ({ page }) => {
    await page.goto("/k/k-gadis-payung");
    await expect(page.getByRole("heading", { name: "Gadis Payung" })).toBeVisible();
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});

test.describe("tur halaman (tombol ?)", () => {
  test("menyorot fitur aslinya satu per satu, panah/Esc berfungsi, tanpa video penjelas", async ({ page }) => {
    await page.goto("/jam");
    await expect(page.getByText("dalam 30 detik")).toHaveCount(0);
    await page.getByRole("button", { name: "Tur: Trends" }).click();
    const kartu = page.getByRole("dialog", { name: "Satu tema tiap bulan" });
    await expect(kartu).toBeVisible();
    await expect(kartu).toContainText("1/7");
    await page.keyboard.press("ArrowRight");
    await expect(page.getByRole("dialog", { name: "Suasana trend" })).toBeVisible();
    await page.getByRole("button", { name: "Kembali" }).click();
    await expect(page.getByRole("dialog", { name: "Satu tema tiap bulan" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog", { name: /Satu tema/ })).toHaveCount(0);
  });

  test("langkah yang fiturnya tidak ada dilewati (pengunjung profil tidak punya alat tata)", async ({ page }) => {
    await page.goto("/@raka");
    await page.getByRole("button", { name: "Tur: Profil" }).click();
    await expect(page.getByRole("dialog", { name: "Tiru tata letak" })).toBeVisible();
  });
});
