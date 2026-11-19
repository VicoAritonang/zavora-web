import { expect, test } from "../fixtures";

test.describe("Daftar Sesi di Studio Hours", () => {
  test("tugas dengan perkiraan sesi menjadi 'sedang mengerjakan' lalu diselesaikan", async ({ page }) => {
    await page.goto("/studio-hours");
    const daftar = page.getByRole("region", { name: "Daftar sesi" });
    await daftar.getByLabel("Tugas baru").fill("Sketsa sampul zine ~3");
    await daftar.getByRole("button", { name: "Tambah ke daftar" }).click();
    await daftar.getByLabel("Tugas baru").fill("Balas kritik");
    await daftar.getByLabel("Tugas baru").press("Enter");

    // tugas pertama otomatis aktif dan tampil di mejamu
    await expect(daftar.getByRole("button", { name: "Sketsa sampul zine, sedang dikerjakan" })).toBeVisible();
    await expect(daftar.getByLabel("0 dari 3 sesi")).toBeVisible();
    await expect(page.getByLabel("Sedang mengerjakan")).toHaveValue("Sketsa sampul zine");
    await expect(daftar.getByText(/Sisa 4 sesi · selesai sekitar/)).toBeVisible();

    await daftar.getByRole("button", { name: "Kerjakan Balas kritik" }).click();
    await expect(page.getByLabel("Sedang mengerjakan")).toHaveValue("Balas kritik");

    await daftar.getByRole("checkbox", { name: "Selesaikan Balas kritik" }).click();
    await expect(daftar.getByText("1/2 selesai")).toBeVisible();
    await daftar.getByRole("button", { name: /Selesai hari ini \(1\)/ }).click();
    await expect(daftar.getByRole("checkbox", { name: "Batalkan selesai Balas kritik" })).toBeChecked();

    await page.reload();
    await expect(page.getByRole("region", { name: "Daftar sesi" }).getByText("1/2 selesai")).toBeVisible();
  });
});

test.describe("Saku di beranda", () => {
  test("kartu Ruang, Crew, dan Waktu yang kamu ikuti; tugas bisa ditambah dari rail", async ({ page, loginAs }) => {
    await loginAs({ joinedRooms: ["lofi-jogja"], following: ["crew:kos-angker-studio"] });
    await page.goto("/beranda");
    const saku = page.locator("aside").getByRole("region", { name: "Saku-mu" });
    await expect(saku.getByRole("button", { name: /Studio Hours/ })).toBeVisible();
    await expect(saku.getByRole("button", { name: /Lo-fi Jogja/ })).toBeVisible();
    await expect(saku.getByRole("button", { name: /Kos Angker/ })).toBeVisible();

    await saku.getByRole("button", { name: "crew", exact: true }).click();
    await expect(saku.getByRole("button", { name: /Lo-fi Jogja/ })).toHaveCount(0);
    await saku.getByRole("button", { name: "semua", exact: true }).click();

    const studio = saku.getByRole("button", { name: /Studio Hours/ });
    if ((await studio.getAttribute("aria-expanded")) !== "true") await studio.click();
    await saku.getByLabel("Tambah tugas ke daftar sesi").fill("Mixing track 3");
    await saku.getByRole("button", { name: "Tambah", exact: true }).click();
    await expect(saku.getByText("Mixing track 3")).toBeVisible();
    await expect(studio).toContainText("1 tugas di daftar sesi");
  });
});
