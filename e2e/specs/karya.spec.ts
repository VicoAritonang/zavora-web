import { expect, test } from "../fixtures";

test.describe("detail karya", () => {
  test.beforeEach(async ({ page, loginAs }) => {
    await loginAs();
    await page.goto("/k/k-gadis-payung");
  });

  test("tab Jejak menampilkan tahap proses dan bisa dipilih", async ({ page }) => {
    await page.getByRole("tab", { name: /Jejak/ }).click();
    const sketsa = page.getByRole("button", { name: /Sketsa.*Thumbnail 6 komposisi/ });
    await sketsa.click();
    await expect(sketsa).toHaveClass(/border-accent/);
  });

  test("Lensa mengganti mode tampilan karya", async ({ page }) => {
    const nilai = page.getByRole("button", { name: "Peta nilai", exact: true });
    await nilai.click();
    await expect(nilai).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator('img[style*="zv-nilai"]').first()).toBeAttached();
    await page.getByRole("button", { name: "Asli", exact: true }).click();
    await expect(nilai).toHaveAttribute("aria-pressed", "false");
  });

  test("kritik terstruktur: tombol aktif hanya bila 3 bagian terisi", async ({ page }) => {
    await page.getByRole("tab", { name: /Kritik/ }).click();
    await expect(page.getByText("Tangan kiri yang memegang gagang payung")).toBeVisible(); // kritik dari mock seed
    const kirim = page.getByRole("button", { name: "Kirim kritik" });
    await expect(kirim).toBeDisabled();

    await page.getByPlaceholder("Apa yang sudah bekerja dengan baik?").fill("Bagus");
    await expect(page.getByText(/“bagus” masih kabur/)).toBeVisible(); // penanda kalimat kabur
    await page.getByPlaceholder("Apa yang sudah bekerja dengan baik?").fill("Cahaya lampu di genangan sangat terbaca.");
    await page.getByPlaceholder(/Bagian mana yang bisa diperbaiki/).fill("Bahu kanan terlalu turun.");
    await expect(kirim).toBeDisabled();
    await page.getByPlaceholder("Satu langkah konkret yang bisa dicoba.").fill("Naikkan bahu 5° dan cek siluet.");
    await expect(kirim).toBeEnabled();
    await kirim.click();
    await expect(page.getByText("Kritikmu terkirim ke Raka")).toBeVisible();
  });

  test("komentar baru tampil di daftar", async ({ page }) => {
    await page.getByLabel("Tulis komentar").fill("Palet hangat-dinginnya rapi sekali.");
    await page.getByRole("button", { name: "Kirim", exact: true }).click();
    await expect(page.getByText("Palet hangat-dinginnya rapi sekali.")).toBeVisible();
    await expect(page.getByLabel("Tulis komentar")).toHaveValue("");
  });

  test("ikuti kreator dan simpan ke Rak dari panel kanan", async ({ page }) => {
    const aside = page.locator("aside").first();
    await aside.getByRole("button", { name: "Ikuti" }).click();
    await expect(aside.getByRole("button", { name: "Diikuti" })).toBeVisible();
    await aside.getByRole("button", { name: "Rak", exact: true }).click();
    await expect(aside.getByRole("button", { name: "Di Rak", exact: true })).toBeVisible();
  });

  test("tidak ada angka apresiasi publik (proof over popularity)", async ({ page }) => {
    await expect(page.getByText("Jumlah apresiasi hanya dilihat kreator.")).toBeVisible();
    await expect(page.locator("aside").first()).not.toContainText("214");
  });
});

test.describe("format lain", () => {
  test("karya 3D menampilkan alas dengan toggle wireframe @3d", async ({ page }) => {
    await page.goto("/k/a-pak-darto");
    const wire = page.getByRole("button", { name: "Wireframe" });
    await wire.click();
    await expect(wire).toHaveAttribute("aria-pressed", "true");
    await expect(page.locator("canvas").first()).toBeVisible();
  });

  test("tulisan bisa diperbesar dan dibaca dalam mode malam", async ({ page }) => {
    await page.goto("/k/t-stasiun-tugu");
    const article = page.locator("article").first();
    const before = await article.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    await page.getByRole("button", { name: "Besarkan huruf" }).click();
    const after = await article.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(after).toBeGreaterThan(before);
    await page.getByRole("button", { name: "Mode baca malam" }).click();
    await expect(page.getByRole("button", { name: "Terang" })).toBeVisible();
  });

  test("game di kartu Cartridge bisa dimainkan dan ditutup", async ({ page }) => {
    await page.goto("/k/g-kos-angker");
    await page.getByRole("button", { name: "Main Kos Angker di browser" }).click();
    await expect(page.getByLabel(/Game Kos Angker/)).toBeVisible();
    await page.keyboard.down("d");
    await page.waitForTimeout(400);
    await page.keyboard.up("d");
    await page.getByRole("button", { name: "Keluar dari game" }).click();
    await expect(page.getByLabel(/Game Kos Angker/)).toBeHidden();
  });
});
