import { expect, test } from "../fixtures";

test.describe("pemutar audio global", () => {
  test("putar, waktu berjalan, jeda, dan tetap jalan saat pindah halaman", async ({ page }) => {
    await page.goto("/k/m-senja-kaliurang");
    await page.getByRole("button", { name: "Putar", exact: true }).click();

    const player = page.getByRole("region", { name: "Pemutar audio" });
    await expect(player).toContainText("Senja di Kaliurang");
    const time = player.locator(".tabular");
    await expect(time).toContainText("0:0");
    await expect.poll(async () => time.textContent(), { timeout: 10_000 }).toMatch(/0:0[2-9]|0:[1-9]\d/);

    // navigasi tidak menghentikan audio (satu instance di root layout)
    await page.getByRole("navigation", { name: "Navigasi utama" }).getByRole("link", { name: "Jelajah", exact: true }).click();
    await expect(page).toHaveURL(/\/jelajah/);
    await expect(player).toBeVisible();
    await expect(player.getByRole("button", { name: "Jeda" })).toBeVisible();

    await player.getByRole("button", { name: "Jeda" }).click();
    await expect(player.getByRole("button", { name: "Putar" })).toBeVisible();
    await player.getByRole("button", { name: "Tutup pemutar" }).click();
    await expect(player).toBeHidden();
  });

  test("Ruang Dengar: antrean, lanjut lagu, dan urutan lewat keyboard", async ({ page }) => {
    await page.goto("/k/m-senja-kaliurang");
    await page.getByRole("button", { name: "Putar", exact: true }).click();
    await page.goto("/jelajah?layout=daftar-putar");
    await page.waitForTimeout(1500); // lagu terlihat → tercatat "ditemukan"

    await page.locator("main ol").getByRole("button", { name: /Putar Angkot Terakhir/ }).click();
    await page.getByRole("button", { name: "Buka Ruang Dengar" }).click();
    const panel = page.getByRole("dialog", { name: "Ruang Dengar" });
    await expect(panel).toContainText("Angkot Terakhir");
    await expect(page.getByRole("button", { name: "Tutup Ruang Dengar" })).toBeFocused();

    const senja = panel.getByRole("button", { name: "Tambah Senja di Kaliurang ke antrean" });
    await senja.click();
    await panel.getByRole("button", { name: "Tambah Keroncong Pagi ke antrean" }).click();
    const queue = panel.getByRole("region", { name: "Antrean" });
    await expect(queue.getByRole("listitem")).toHaveCount(2);
    await expect(queue.getByRole("listitem").first()).toContainText("Senja di Kaliurang");

    // pegangan: panah bawah memindah urutan, fokus tetap di item yang sama
    await queue.getByRole("button", { name: /Urutan 1: Senja di Kaliurang/ }).focus();
    await page.keyboard.press("ArrowDown");
    await expect(queue.getByRole("listitem").first()).toContainText("Keroncong Pagi");

    await panel.getByRole("button", { name: "Lagu berikutnya" }).click();
    await expect(panel.getByRole("link", { name: "Keroncong Pagi" })).toBeVisible();
    await expect(queue.getByRole("listitem")).toHaveCount(1);

    await page.keyboard.press("Escape");
    await expect(panel).toBeHidden();
  });

  test("tarik lagu dari panel ke piringan memutarnya", async ({ page }) => {
    await page.goto("/jelajah?layout=daftar-putar");
    await page.waitForTimeout(1500);
    await page.locator("main ol").getByRole("button", { name: /Putar Angkot Terakhir/ }).click();
    await page.getByRole("button", { name: "Buka Ruang Dengar" }).click();
    const panel = page.getByRole("dialog", { name: "Ruang Dengar" });
    const row = panel.getByRole("listitem").filter({ hasText: "Senja di Kaliurang" });
    const deck = panel.locator('[data-drop="play"]');
    const from = (await row.boundingBox())!;
    const to = (await deck.boundingBox())!;
    await page.mouse.move(from.x + 90, from.y + from.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x + to.width / 2, to.y + to.height / 2, { steps: 8 });
    await expect(page.getByText("Lepas untuk memutar").first()).toBeVisible();
    await page.mouse.up();
    await expect(panel.getByRole("link", { name: "Senja di Kaliurang" })).toBeVisible();
  });

  test("klik waveform melompat ke posisi itu", async ({ page }) => {
    await page.goto("/k/m-senja-kaliurang");
    const wave = page.getByRole("slider", { name: /Posisi lagu Senja di Kaliurang/ });
    const box = (await wave.boundingBox())!;
    await page.mouse.click(box.x + box.width * 0.5, box.y + box.height / 2);
    await expect.poll(async () => Number(await wave.getAttribute("aria-valuenow"))).toBeGreaterThanOrEqual(75); // ±50% dari 2:41
  });

  test("stem bisa dimatikan satu per satu", async ({ page }) => {
    await page.goto("/k/m-senja-kaliurang");
    await page.getByRole("button", { name: "Putar", exact: true }).click();
    const drum = page.getByRole("button", { name: "Drum" });
    await expect(drum).toHaveAttribute("aria-pressed", "true");
    await drum.click();
    await expect(drum).toHaveAttribute("aria-pressed", "false");
  });

  test("hanya satu audio aktif dalam satu waktu", async ({ page }) => {
    await page.goto("/jelajah?layout=daftar-putar");
    const list = page.locator("main ol");
    await list.getByRole("button", { name: /Putar Senja di Kaliurang/ }).click();
    await list.getByRole("button", { name: /Putar Angkot Terakhir/ }).click();
    const player = page.getByRole("region", { name: "Pemutar audio" });
    await expect(player).toContainText("Angkot Terakhir");
    await expect(list.getByRole("button", { name: "Jeda" })).toHaveCount(1);
  });
});
