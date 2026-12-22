import type { Browser } from "@playwright/test";
import { expect, test } from "../fixtures";
import { mockSession, MOCK_USER } from "../mock-data";

/** Peramban terpisah yang sudah masuk sebagai akun demo tertentu (untuk alur dua orang). */
async function sebagai(browser: Browser, handle: string, name: string) {
  const ctx = await browser.newContext();
  const value = mockSession({ user: { ...MOCK_USER, handle, name } });
  await ctx.addInitScript((v) => {
    if (sessionStorage.getItem("__zavora_seeded")) return;
    localStorage.setItem("zavora-session", v);
    sessionStorage.setItem("__zavora_seeded", "1");
  }, value);
  return { ctx, page: await ctx.newPage() };
}

test.describe("Studio Hours · tempat umum", () => {
  test("dua orang di tempat yang sama saling melihat dan bisa mengangguk", async ({ browser }) => {
    const a = await browser.newContext();
    const b = await browser.newContext();
    const pa = await a.newPage();
    const pb = await b.newPage();
    await pa.goto("/studio-hours?tempat=taman");
    await pa.getByLabel("Sedang mengerjakan").fill("sketsa poster");
    await pb.goto("/studio-hours?tempat=taman");

    await expect(pb.locator('[title*="sketsa poster"]').first()).toBeVisible({ timeout: 15_000 });
    await expect(pa.getByText(/\d+ tersambung langsung/).first()).toBeVisible({ timeout: 15_000 });

    // angguk tepat ke orang yang mengerjakan "sketsa poster" (bisa ada peserta lain dari tes sebelumnya)
    await pb.locator('button[title*="sketsa poster"]').first().click();
    await expect(pa.getByText(/mengangguk padamu/)).toBeVisible({ timeout: 15_000 });

    await a.close();
    await b.close();
  });

  test("tidak ada obrolan dan tidak ada tombol timer: jadwal milik tempat", async ({ page }) => {
    await page.goto("/studio-hours?tempat=perpustakaan");
    await expect(page.getByText("Jadwal Perpustakaan: fokus 50 · istirahat 10 menit")).toBeVisible();
    await expect(page.getByRole("timer").first()).toContainText(/\d\d:\d\d/);
    await expect(page.getByText(/bersama$/).first()).toBeVisible();
    await expect(page.getByLabel(/Tulis pesan/)).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^(Mulai|Jeda)$/ })).toHaveCount(0);
  });

  test("pindah tempat mengganti suasana dan jadwal", async ({ page }) => {
    await page.goto("/studio-hours");
    await page.getByRole("group", { name: "Pilih tempat" }).getByRole("button", { name: /Kafe/ }).click();
    await expect(page.locator('[data-suasana="kafe"]')).toBeVisible();
    await expect(page.getByText("Jadwal Kafe: fokus 25 · istirahat 5 menit")).toBeVisible();
    await page.getByRole("group", { name: "Pilih tempat" }).getByRole("button", { name: /Kereta Malam/ }).click();
    await expect(page.locator('[data-suasana="kereta"]')).toBeVisible();
    await expect(page.getByLabel(/Denah Kereta Malam/)).toBeVisible();
  });

  test("monitor kedua mengikuti tempat dan jamnya", async ({ context, page }) => {
    await page.goto("/studio-hours?tempat=kafe");
    await page.getByLabel("Sedang mengerjakan").fill("mixing bab dua");
    const monitor = await context.newPage();
    await monitor.goto("/studio-hours/monitor");
    await expect(monitor.getByText(/^Kafe ·/)).toBeVisible({ timeout: 15_000 });
    await expect(monitor.getByRole("timer")).toContainText(/\d\d:\d\d/);
    await expect(monitor.getByText("mixing bab dua")).toBeVisible();
  });
});

test.describe("Studio Hours · rumah", () => {
  test("tanpa masuk, tamu diminta masuk dulu sebelum mengetuk", async ({ page }) => {
    await page.goto("/studio-hours/rumah/abcde23456");
    await expect(page.getByText("Siapa yang mengetuk?")).toBeVisible({ timeout: 15_000 });
  });

  test("bangun rumah, teman mengetuk, diterima, mengobrol, timer bersama, dikeluarkan", async ({ browser }) => {
    const id = `${Date.now() % 1_000_000}`;
    const tuan = await sebagai(browser, `tuan${id}.uji`, "Tuan Rumah");
    const teman = await sebagai(browser, `teman${id}.uji`, "Teman Belajar");
    const a = tuan.page;
    const b = teman.page;

    await a.goto("/studio-hours?segmen=rumah");
    await a.getByLabel("Nama rumahmu").fill("Rumah Uji");
    await a.getByRole("button", { name: "Bangun rumah" }).click();
    await a.waitForURL(/\/studio-hours\/rumah\/[a-z0-9]{10}$/);
    await expect(a.getByRole("button", { name: "Undang teman" })).toBeVisible({ timeout: 15_000 });

    await b.goto(a.url());
    await expect(b.getByText(/Mengetuk pintu Rumah Uji/)).toBeVisible({ timeout: 15_000 });
    await expect(b.getByLabel("Tulis pesan untuk rumah")).toHaveCount(0);

    await a.getByRole("button", { name: "Terima Teman Belajar" }).first().click();
    await b.getByLabel("Tulis pesan untuk rumah").fill("halo dari teman");
    await b.getByRole("button", { name: "Kirim pesan" }).click();
    await expect(a.getByText("halo dari teman")).toBeVisible({ timeout: 15_000 });

    await a.getByRole("button", { name: "Mulai" }).click();
    await expect(b.getByText(/^fokus$/).first()).toBeVisible({ timeout: 15_000 });
    await expect(b.getByRole("button", { name: /^(Mulai|Jeda)$/ })).toHaveCount(0);

    await a.getByRole("button", { name: "Meja kerja" }).click();
    await expect(a.locator('[data-suasana="kerja"]')).toBeVisible();

    await a.getByRole("switch", { name: /Hening saat fokus/ }).click();
    await expect(b.getByText("Obrolan dikunci selama fokus. Terbuka lagi saat istirahat.")).toBeVisible({ timeout: 15_000 });

    await a.getByRole("button", { name: "Keluarkan Teman Belajar" }).click();
    await expect(b.getByText("Pintunya belum dibukakan.")).toBeVisible({ timeout: 15_000 });

    await tuan.ctx.close();
    await teman.ctx.close();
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
    // satu kolom tempel: platformnya dikenali dari alamatnya
    const kolom = dialog.getByLabel("Tempel tautan profil");
    await kolom.fill("ini bukan tautan");
    await dialog.getByRole("button", { name: "Tambah" }).click();
    await expect(dialog.getByRole("alert")).toContainText("belum dikenali");
    await kolom.fill("open.spotify.com/artist/abc123?si=pelacak");
    await dialog.getByRole("button", { name: "Tambah" }).click();
    await expect(dialog.getByLabel("Alamat Spotify")).toHaveValue("https://open.spotify.com/artist/abc123");
    await dialog.getByLabel("Alamat Spotify").fill("https://contoh.com/saya");
    await dialog.getByRole("button", { name: "Simpan" }).click();
    await expect(dialog.getByText("bukan tautan Spotify")).toBeVisible();
    await dialog.getByLabel("Alamat Spotify").fill("https://open.spotify.com/artist/abc123");
    await dialog.getByRole("button", { name: "Simpan" }).click();
    await expect(page.getByRole("link", { name: /di Spotify/ })).toHaveAttribute("href", "https://open.spotify.com/artist/abc123");
    await page.reload();
    await expect(page.getByRole("link", { name: /di Spotify/ })).toBeVisible();
  });

  test("kartu tautan mengisi bloknya persis, berapa pun platformnya", async ({ page }) => {
    await page.goto("/@dita");
    const m = page.locator(".mosaik").first();
    await m.scrollIntoViewIfNeeded();
    await expect(m.locator(".kartu-sosial").first()).toBeVisible();
    const luar = await m.evaluate((el) => {
      const b = el.getBoundingClientRect();
      const k = [...el.querySelectorAll(".kartu-sosial")].map((x) => x.getBoundingClientRect());
      return { n: k.length, meluber: k.filter((r) => r.left < b.left - 1 || r.right > b.right + 1 || r.bottom > b.bottom + 1).length };
    });
    expect(luar.n).toBeGreaterThan(2);
    expect(luar.meluber).toBe(0);
  });

  test("tidak ada m-dash di halaman utama", async ({ page }) => {
    for (const path of ["/", "/beranda", "/jelajah", "/tentang", "/galaksi", "/galaksi/lofi-jogja", "/crew/ep-senja", "/k/t-stasiun-tugu"]) {
      await page.goto(path);
      expect(await page.locator("body").innerText(), path).not.toContain("\u2014");
      expect(await page.title(), path).not.toContain("\u2014");
    }
  });
});
