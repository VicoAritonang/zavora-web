import { describe, expect, it } from "vitest";
import { applyPage, isPageSlug, pageHref, removePage, safeLinkUrl, type LinkPage } from "./links";
import { LinkPageInput } from "./links-schema";

describe("halaman tautan", () => {
  it("hanya http(s) yang boleh jadi href", () => {
    expect(safeLinkUrl("instagram.com/raka")).toBe("https://instagram.com/raka");
    expect(safeLinkUrl("https://wa.me/628123")).toBe("https://wa.me/628123");
    expect(safeLinkUrl("javascript:alert(1)")).toBeNull();
    expect(safeLinkUrl("JaVaScRiPt:alert(1)")).toBeNull();
    expect(safeLinkUrl("data:text/html,<b>x</b>")).toBeNull();
    expect(safeLinkUrl("mailto:a@b.id")).toBeNull();
    expect(safeLinkUrl("https://user:pass@evil.id")).toBeNull();
    expect(safeLinkUrl("localhost")).toBeNull();
    expect(safeLinkUrl("")).toBeNull();
  });

  it("alamat halaman", () => {
    expect(isPageSlug("ep-senja")).toBe(true);
    expect(isPageSlug("-senja")).toBe(false);
    expect(isPageSlug("a")).toBe(false);
    expect(isPageSlug("ep--senja")).toBe(false);
  });

  it("halaman utama tinggal di profil, halaman lain punya akar sendiri", () => {
    expect(pageHref("raka", { slug: "utama", primary: true })).toBe("/@raka");
    expect(pageHref("raka", { slug: "utama", primary: true }, { standalone: true })).toBe("/@raka/utama");
    expect(pageHref("raka", { slug: "komisi", primary: false })).toBe("/@raka/komisi");
  });

  it("skema menormalkan tautan dan menolak item yang tidak lengkap", () => {
    const base = { slug: "utama", title: "Raka", bio: "", theme: { preset: "kertas", button: "pil" }, showSocial: true, primary: true };
    const ok = LinkPageInput.parse({ ...base, items: [{ id: "l_abcdefghijkl", kind: "link", label: "IG", url: "instagram.com/raka", enabled: true }] });
    expect(ok.items[0]).toMatchObject({ url: "https://instagram.com/raka" });
    expect(() => LinkPageInput.parse({ ...base, items: [{ id: "l_abcdefghijkl", kind: "link", label: "x", url: "javascript:1", enabled: true }] })).toThrow();
    expect(() => LinkPageInput.parse({ ...base, items: [{ id: "l_abcdefghijkl", kind: "karya", label: "x", enabled: true }] })).toThrow();
    expect(() => LinkPageInput.parse({ ...base, items: [{ id: "bukan-id", kind: "header", label: "x", enabled: true }] })).toThrow();
  });

  it("selalu tepat satu halaman utama", () => {
    const pg = (slug: string, primary = false): LinkPage => ({ slug, title: slug, bio: "", theme: { preset: "kertas", button: "pil" }, showSocial: true, primary, items: [] });
    let pages = applyPage([], pg("utama"));
    expect(pages[0].primary).toBe(true); // halaman pertama otomatis utama
    pages = applyPage(pages, pg("komisi"));
    expect(pages.map((p) => [p.slug, p.primary])).toEqual([["utama", true], ["komisi", false]]);
    pages = applyPage(pages, pg("utama")); // melepas centang tidak menghapus status utama
    expect(pages.filter((p) => p.primary).map((p) => p.slug)).toEqual(["utama"]);
    pages = applyPage(pages, pg("musik", true));
    expect(pages.filter((p) => p.primary).map((p) => p.slug)).toEqual(["musik"]);
    pages = applyPage(pages, pg("karya-komisi"), "komisi"); // ganti alamat
    expect(pages.map((p) => p.slug)).toEqual(["musik", "utama", "karya-komisi"]);
    pages = removePage(pages, "musik");
    expect(pages.filter((p) => p.primary)).toHaveLength(1);
  });
});
