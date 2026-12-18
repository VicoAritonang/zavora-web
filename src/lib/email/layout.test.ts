import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/db/client", () => ({ db: () => ({ query: async () => [] }) }));

const { codeDigits, esc, layout, para } = await import("./layout");
const { loginCodeEmail, welcomeEmail } = await import("@/lib/auth/email");

describe("email", () => {
  it("esc menetralkan HTML dari data pengguna", () => {
    expect(esc(`<img src=x onerror="a">&'`)).toBe("&lt;img src=x onerror=&quot;a&quot;&gt;&amp;&#39;");
  });

  it("kerangka memuat preheader, label, judul, hero PNG, dan tautan situs", () => {
    const html = layout({ preheader: "Pratinjau", eyebrow: "Uji", heading: "Judul <b>", hero: "hero", body: para("Isi"), reason: "Alasan" });
    expect(html).toContain("Pratinjau");
    expect(html).toContain("Judul &lt;b&gt;");
    expect(html).toContain("https://zavora.id/brand/email/hero.png");
    expect(html).toContain('href="https://zavora.id/pengaturan"');
  });

  it("kode: satu kotak per digit, plus teks utuh untuk disalin", () => {
    const html = codeDigits("123456");
    expect(html.match(/class="zv-code"/g)).toHaveLength(6);
    expect(html).toContain(">123456</span>");
  });

  it("kode daftar vs kode masuk", () => {
    const daftar = loginCodeEmail("123456", true);
    const masuk = loginCodeEmail("123456", false);
    expect(daftar.subject).toBe("123456 adalah kode daftar Zavora");
    expect(masuk.subject).toBe("123456 adalah kode masuk Zavora");
    expect(daftar.html).toContain("Kode daftar");
    for (const m of [daftar, masuk]) expect(m.text).toContain("123456");
  });

  it("sambutan memakai nama depan dan handle yang di-escape", () => {
    const m = welcomeEmail("Raka <script> Pratama", "raka", 40);
    expect(m.subject).toBe("Selamat datang di Zavora, Raka");
    expect(m.html).toContain("Halo, Raka!");
    expect(m.html).toContain("@raka");
    expect(m.html).not.toContain("<script>");
    expect(m.text).toContain("https://zavora.id/buat");
  });
});
