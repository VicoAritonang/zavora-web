import { describe, expect, it } from "vitest";
import { embedOf, normalizeSocial, safeSocialLinks, socialHandle } from "./social";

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

  it("platform baru: Facebook, X, Threads, Behance, Saweria, situs sendiri", () => {
    expect(normalizeSocial("facebook", "facebook.com/raka.gambar")).toBe("https://facebook.com/raka.gambar");
    expect(normalizeSocial("x", "@raka")).toBe("https://x.com/raka");
    expect(normalizeSocial("x", "twitter.com/raka")).toBe("https://twitter.com/raka");
    expect(normalizeSocial("threads", "@raka")).toBe("https://www.threads.net/@raka");
    expect(normalizeSocial("behance", "@raka")).toBe("https://www.behance.net/raka");
    expect(normalizeSocial("saweria", "raka")).toBe("https://saweria.co/raka");
    expect(normalizeSocial("website", "raka.studio")).toBe("https://raka.studio/");
    expect(normalizeSocial("website", "javascript:alert(1)")).toBeNull();
    expect(normalizeSocial("bandcamp", "dita.bandcamp.com")).toBe("https://dita.bandcamp.com/");
    expect(normalizeSocial("bandcamp", "evil.com")).toBeNull();
    expect(normalizeSocial("facebook", "https://facebook.evil.com/x")).toBeNull();
  });

  it("pemutar hanya untuk tautan yang bisa diputar", () => {
    expect(embedOf("spotify", "https://open.spotify.com/intl-id/track/4uLU6hMCjMI75M1A2tKUQC?si=1")?.src).toBe("https://open.spotify.com/embed/track/4uLU6hMCjMI75M1A2tKUQC");
    expect(embedOf("spotify", "https://open.spotify.com/search/dita")).toBeNull();
    expect(embedOf("youtube", "https://youtu.be/dQw4w9WgXcQ")?.src).toContain("youtube-nocookie.com/embed/dQw4w9WgXcQ");
    expect(embedOf("youtube", "https://www.youtube.com/watch?v=dQw4w9WgXcQ")?.video).toBe(true);
    expect(embedOf("youtube", "https://www.youtube.com/@dita")).toBeNull();
    expect(embedOf("soundcloud", "soundcloud.com/dita/senja")?.src).toContain("w.soundcloud.com/player/?url=https%3A%2F%2Fsoundcloud.com%2Fdita%2Fsenja");
    expect(embedOf("applemusic", "https://music.apple.com/id/album/senja/123")?.src).toBe("https://embed.music.apple.com/id/album/senja/123");
    expect(embedOf("instagram", "@raka")).toBeNull();
  });

  it("label ubin: @nama atau jenis tautan", () => {
    expect(socialHandle("instagram", "https://www.instagram.com/raka.zavora")).toBe("@raka.zavora");
    expect(socialHandle("tiktok", "https://www.tiktok.com/@raka")).toBe("@raka");
    expect(socialHandle("spotify", "https://open.spotify.com/artist/abc")).toBe("Artis");
    expect(socialHandle("website", "https://www.raka.studio/")).toBe("raka.studio");
  });
});
