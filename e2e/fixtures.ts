import { test as base, expect, type Page } from "@playwright/test";
import { mockSession, type MockSessionState } from "./mock-data";

type Fixtures = {
  /**
   * Otomatis: gagalkan tes bila ada yang memanggil endpoint AI.
   * Sengaja mengamati (page.on("request")), bukan mencegat (page.route):
   * routing membuat setiap request halaman lewat proses tes dan memicu chunk
   * JS menggantung saat tes paralel. Server tes juga dijalankan tanpa
   * OPENROUTER_API_KEY, jadi /api/jev selalu menjawab 503.
   */
  noAI: void;
  /** Otomatis: gagalkan tes bila halaman melempar error runtime. */
  pageErrors: string[];
  /** Mulai sebagai pengguna yang sudah login (mock data). */
  loginAs: (overrides?: Partial<MockSessionState>) => Promise<void>;
};

export const test = base.extend<Fixtures>({
  noAI: [
    async ({ page }, use) => {
      const calls: string[] = [];
      page.on("request", (req) => {
        if (req.url().includes("/api/jev")) calls.push(req.url());
      });
      await use();
      expect(calls, "suite non-AI tidak boleh memanggil endpoint AI").toEqual([]);
    },
    { auto: true },
  ],
  pageErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      await use(errors);
      expect(errors, "error runtime di halaman").toEqual([]);
    },
    { auto: true },
  ],
  loginAs: async ({ page }, use) => {
    await use(async (overrides) => {
      const value = mockSession(overrides);
      // Seed sekali per tab: reload tidak boleh menimpa perubahan yang sedang diuji.
      await page.addInitScript((v) => {
        if (sessionStorage.getItem("__zavora_seeded")) return;
        localStorage.setItem("zavora-session", v);
        sessionStorage.setItem("__zavora_seeded", "1");
      }, value);
    });
  },
});

export { expect };

/** Tunggu sampai komponen klien selesai hidrasi (zustand persist sudah membaca storage). */
export async function hydrated(page: Page) {
  await page.waitForLoadState("networkidle");
  await page.waitForFunction(() => document.readyState === "complete");
}
