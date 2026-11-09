import { describe, expect, it } from "vitest";
import { normalizeSocial, safeSocialLinks } from "./social";

describe("tautan profil kreator", () => {
  it("menerima @handle dan membentuk URL platform", () => {
    expect(normalizeSocial("instagram", "@raka.gambar")).toBe("https://www.instagram.com/raka.gambar");
    expect(normalizeSocial("tiktok", "raka")).toBe("https://www.tiktok.com/@raka");
    expect(normalizeSocial("youtube", "@dita")).toBe("https://www.youtube.com/@dita");
  });

  it("menerima URL tanpa skema dan memaksa https", () => {
    expect(normalizeSocial("spotify", "open.spotify.com/artist/abc")).toBe("https://open.spotify.com/artist/abc");
    expect(normalizeSocial("youtube", "http://youtu.be/xyz")).toBe("https://youtu.be/xyz");
  });

  it("menolak domain lain dan skema berbahaya", () => {
    expect(normalizeSocial("spotify", "https://spotify.evil.com/artist/1")).toBeNull();
    expect(normalizeSocial("instagram", "javascript:alert(1)")).toBeNull();
    expect(normalizeSocial("tiktok", "data:text/html,x")).toBeNull();
    expect(normalizeSocial("youtube", "")).toBeNull();
  });

  it("menolak beranda platform tanpa profil", () => {
    expect(normalizeSocial("instagram", "https://www.instagram.com/")).toBeNull();
  });

  it("safeSocialLinks membuang isian rusak dan menjaga urutan", () => {
    const out = safeSocialLinks({ tiktok: "@a1", spotify: "javascript:x", instagram: "@b2" });
    expect(out.map(([p]) => p)).toEqual(["instagram", "tiktok"]);
  });
});
