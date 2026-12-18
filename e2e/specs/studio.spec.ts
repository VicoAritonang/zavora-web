import { expect, test } from "../fixtures";

test.describe("Studio Hours bersama", () => {
  test("dua orang di dua peramban saling melihat dan bisa saling sapa", async ({ browser }) => {
    const a = await browser.newContext();
    const b = await browser.newContext();
    const pa = await a.newPage();
    const pb = await b.newPage();
    await pa.goto("/studio-hours");
    await pa.getByLabel("Sedang mengerjakan").fill("sketsa poster");
    await pb.goto("/studio-hours");

    await expect(pb.getByText("langsung").first()).toBeVisible({ timeout: 15_000 });
    await expect(pb.getByText("sketsa poster").or(pb.getByText("istirahat")).first()).toBeVisible();
    await expect(pa.getByText(/2 tersambung langsung/)).toBeVisible({ timeout: 15_000 });

    await pb.getByRole("button", { name: /^Sapa / }).first().click();
    await expect(pa.getByText(/menyapamu/)).toBeVisible({ timeout: 15_000 });

    await a.close();
    await b.close();
  });

  test("monitor kedua mengikuti timer di layar utama", async ({ context, page }) => {
    await page.goto("/studio-hours");
    const monitor = await context.newPage();
    await monitor.goto("/studio-hours/monitor");
    await expect(monitor.getByRole("timer")).toContainText("25:00");

    await page.getByLabel("Sedang mengerjakan").fill("mixing bab dua");
    await page.getByRole("button", { name: "Mulai" }).click();
    await expect(monitor.getByRole("timer")).toContainText(/24:5\d/, { timeout: 8_000 });
    await expect(monitor.getByText("mixing bab dua")).toBeVisible();
  });

  test("obrolan terkunci selama fokus, terbuka saat tidak fokus", async ({ page }) => {
    await page.goto("/studio-hours");
    await expect(page.getByLabel("Tulis pesan untuk ruang")).toBeVisible();
    await page.getByRole("button", { name: "Mulai" }).click();
    await expect(page.getByText("Obrolan dibuka saat istirahat.")).toBeVisible();
  });

  test("zona: perpustakaan hening, meja diskusi tetap bisa ngobrol saat fokus", async ({ page }) => {
    await page.goto("/studio-hours");
    await page.getByRole("button", { name: "Mulai" }).click();
    const zones = page.getByRole("group", { name: "Pilih zona" });

    await zones.getByRole("button", { name: /Perpustakaan/ }).click();
    await expect(page.getByText("Rak bersama")).toBeVisible();
    await expect(page.getByLabel("Tulis pesan untuk ruang")).toHaveCount(0);

    await page.getByRole("button", { name: /Duduk di meja diskusi: Kritik cepat/ }).click();
    await expect(zones.getByRole("button", { name: /Meja Diskusi/ })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByLabel("Tulis pesan untuk ruang")).toBeVisible();
    await expect(page.getByText("Fokus sudah dimulai.")).toBeVisible();
  });

  test("tautan undangan ?zona=meeting membuka Ruang Meeting", async ({ page }) => {
    await page.goto("/studio-hours?zona=meeting");
    await expect(page.getByText("Papan tempel")).toBeVisible();
    await page.getByLabel("Catatan baru").fill("Rilis teaser Senin");
    await page.getByRole("button", { name: "Tempel" }).click();
    await expect(page.getByText("Rilis teaser Senin")).toBeVisible();
  });

  test("bergabung sesi bersama mengikuti jam dinding", async ({ page }) => {
    await page.goto("/studio-hours");
    await page.getByRole("button", { name: "Gabung sesi bersama" }).click();
    await expect(page.getByRole("button", { name: "Keluar dari sesi bersama" })).toBeVisible();
    await expect(page.getByRole("timer")).toContainText(/\d\d:\d\d/);
    await expect(page.getByText(/bersama$/).first()).toBeVisible();
  });
});

test.describe("karya web dan tautan kreator", () => {
  test("karya web punya pratinjau dan tautan ke situs aslinya", async ({ page }) => {
    await page.goto("/k/w-endurance");
    await expect(page.getByRole("link", { name: "Buka situs" })).toHaveAttribute("href", "https://endurance-racing.vercel.app/");
    await expect(page.getByRole("button", { name: "Main di sini" })).toBeVisible();
    await page.getByRole("button", { name: "Main di sini" }).click();
    await expect(page.locator('iframe[title="Project Endurance"]')).toHaveAttribute("src", "https://endurance-racing.vercel.app/");
  });

  test("profil kreator menautkan Spotify, YouTube, dan Instagram", async ({ page }) => {
    await page.goto("/@dita");
    await expect(page.getByRole("link", { name: "Dita Anjani di Spotify" })).toHaveAttribute("href", /open\.spotify\.com/);
    await expect(page.getByRole("link", { name: "Dita Anjani di YouTube" })).toHaveAttribute("target", "_blank");
    await expect(page.getByRole("link", { name: "Dita Anjani di Instagram" })).toBeVisible();
  });

  test("kreator bisa mengatur tautannya sendiri, isian salah ditolak", async ({ page, loginAs }) => {
    await loginAs();
    await page.goto("/@zavora.demo");
    await page.getByRole("button", { name: /Hubungkan Spotify/ }).click();
    const dialog = page.getByRole("dialog", { name: "Atur tautan profil" });
    // editor mulai dari pilihan platform; kolom muncul setelah platformnya dipilih
    await dialog.getByRole("button", { name: "Spotify", exact: true }).click();
    await dialog.getByRole("textbox").first().fill("https://contoh.com/saya");
    await dialog.getByRole("button", { name: "Simpan" }).click();
    await expect(dialog.getByText("bukan tautan Spotify")).toBeVisible();
    await dialog.getByRole("textbox").first().fill("open.spotify.com/artist/abc123");
    await dialog.getByRole("button", { name: "Simpan" }).click();
    await expect(page.getByRole("link", { name: /di Spotify/ })).toHaveAttribute("href", "https://open.spotify.com/artist/abc123");
    await page.reload();
    await expect(page.getByRole("link", { name: /di Spotify/ })).toBeVisible();
  });

  test("tidak ada m-dash di halaman utama", async ({ page }) => {
    for (const path of ["/", "/beranda", "/jelajah", "/tentang", "/crew/ep-senja", "/k/t-stasiun-tugu"]) {
      await page.goto(path);
      expect(await page.locator("body").innerText(), path).not.toContain("\u2014");
      expect(await page.title(), path).not.toContain("\u2014");
    }
  });
});
