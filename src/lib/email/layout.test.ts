import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/client", () => ({ db: () => ({ query: async () => [] }) }));

const { esc, layout, para } = await import("./layout");
const { loginCodeEmail, welcomeEmail } = await import("@/lib/auth/email");

describe("email", () => {
  it("esc menetralkan HTML dari data pengguna", () => {
    expect(esc(`<img src=x onerror="a">&'`)).toBe("&lt;img src=x onerror=&quot;a&quot;&gt;&amp;&#39;");
  });

  it("kerangka memuat preheader, judul, logo PNG, dan tautan situs", () => {
    const html = layout({ preheader: "Pratinjau", heading: "Judul <b>", body: para("Isi"), reason: "Alasan" });
    expect(html).toContain("Pratinjau");
    expect(html).toContain("Judul &lt;b&gt;");
    expect(html).toContain("https://zavora.id/brand/email-mark.png");
    expect(html).toContain('href="https://zavora.id/pengaturan"');
  });

  it("kode daftar vs kode masuk", () => {
    const daftar = loginCodeEmail("123456", true);
    const masuk = loginCodeEmail("123456", false);
    expect(daftar.subject).toBe("123456 adalah kode daftar Zavora");
    expect(masuk.subject).toBe("123456 adalah kode masuk Zavora");
    for (const m of [daftar, masuk]) {
      expect(m.html).toContain(">123456</div>");
      expect(m.text).toContain("123456");
    }
  });

  it("sambutan memakai nama depan dan handle yang di-escape", () => {
    const m = welcomeEmail("Raka <script> Pratama", "raka");
    expect(m.html).toContain("Halo, Raka!");
    expect(m.html).toContain("@raka");
    expect(m.html).not.toContain("<script>");
    expect(m.text).toContain("https://zavora.id/buat");
  });
});
