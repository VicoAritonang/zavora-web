import { describe, expect, it, vi } from "vitest";
import { ambilKartu, baca, GagalAmbil, hostPublik, simpanGambar } from "./ambil";
import { kenali } from "./alamat";
import { angkaDari, bersih, kanalYoutube, ringkas, uraiBandcamp, uraiDribbble, uraiGithub, uraiInstagramEmbed, uraiOg, uraiPinterest, uraiSpotify, uraiTiktok, uraiYoutube } from "./urai";

const og = (o: Record<string, string>) => Object.entries(o).map(([k, v]) => `<meta property="og:${k}" content="${v}"/>`).join("\n");
const next = (v: unknown) => `<script id="__NEXT_DATA__" type="application/json">${JSON.stringify(v)}</script>`;

describe("kenali: tempel alamat apa saja", () => {
  it.each([
    ["https://open.spotify.com/artist/5SHgclK1ZpTdfdAmXW7J6s?si=lacak", "spotify", "https://open.spotify.com/artist/5SHgclK1ZpTdfdAmXW7J6s"],
    ["instagram.com/raka.gambar?igsh=abc", "instagram", "https://instagram.com/raka.gambar"],
    ["www.tiktok.com/@raka?_t=1&_r=2", "tiktok", "https://www.tiktok.com/@raka"],
    ["https://youtu.be/dQw4w9WgXcQ?si=x", "youtube", "https://youtu.be/dQw4w9WgXcQ"],
    ["https://www.youtube.com/watch?v=dQw4w9WgXcQ&feature=share", "youtube", "https://www.youtube.com/watch?v=dQw4w9WgXcQ"],
    ["dita.bandcamp.com", "bandcamp", "https://dita.bandcamp.com/"],
    ["raka.studio/karya", "website", "https://raka.studio/karya"],
  ])("%s → %s", (raw, platform, url) => expect(kenali(raw)).toEqual({ platform, url }));
  it.each(["@raka", "raka", "instagram.com", "javascript:alert(1)", "halo dunia", ""])("menolak %s", (raw) => expect(kenali(raw)).toBeNull());
});

describe("angka dan teks", () => {
  it("meringkas ke satuan Indonesia", () => expect([950, 1234, 98_200_000, 1.5e9].map(ringkas)).toEqual(["950", "1,2 rb", "98,2 jt", "1,5 M"]));
  it("membaca format Inggris dan Indonesia", () => expect(["2.2M", "8,688", "155.196.181", "37,9 jt", "725 ribu", "abc"].map(angkaDari)).toEqual(["2,2 jt", "8,7 rb", "155 jt", "37,9 jt", "725 rb", undefined]));
  it("membersihkan tag, entitas, dan karakter pembalik arah", () => expect(bersih("  <b>Halo</b> &amp; dunia\u202e &#x1f3b5;")).toBe("Halo & dunia 🎵"));
});

describe("pengurai platform", () => {
  it("Spotify: lagu, warna, pendengar bulanan", () => {
    const entity = { name: "Band Senja", visualIdentity: { backgroundBase: { red: 148, green: 42, blue: 40 }, image: [{ url: "https://i.scdn.co/besar", maxWidth: 640 }] }, trackList: [{ title: "Pulang", subtitle: "Band Senja", duration: 183000, uri: "spotify:track:5crY7axm3GejOxy5PsnnPk" }] };
    const k = uraiSpotify("artist", next({ props: { pageProps: { state: { data: { entity } } } } }), og({ description: "Artist · 2.2M monthly listeners." }));
    expect(k).toMatchObject({ jenis: "artis", nama: "Band Senja", warna: "#942a28", angka: [{ label: "pendengar bulanan", nilai: "2,2 jt" }] });
    expect(k?.item?.[0]).toMatchObject({ judul: "Pulang", durasi: 183, url: "https://open.spotify.com/track/5crY7axm3GejOxy5PsnnPk" });
  });

  it("Instagram: embed resmi dengan post terbaru", () => {
    const context = { username: "raka", full_name: "Raka", followers_count: 1284, posts_count: 40, graphql_media: [{ shortcode_media: { shortcode: "DhN-daVB9AG", display_url: "https://cdn.example.org/a.jpg" } }, { shortcode_media: { shortcode: "../jahat", display_url: "x" } }] };
    const k = uraiInstagramEmbed(`x"contextJSON":${JSON.stringify(JSON.stringify({ context }))},"y":1`);
    expect(k).toMatchObject({ nama: "Raka", akun: "@raka", angka: [{ label: "pengikut", nilai: "1,3 rb" }, { label: "post", nilai: "40" }] });
    expect(k?.item).toHaveLength(1);
  });

  it("Instagram: cadangan dari og: saat embed tidak ada", () => {
    expect(uraiOg("instagram", og({ title: "Raka (&#064;raka) • Foto Instagram", description: "1,284 Followers, 10 Following, 40 Posts" }))).toMatchObject({ nama: "Raka", akun: "@raka", angka: [{ nilai: "1,3 rb" }, { nilai: "40" }] });
    expect(uraiOg("instagram", og({ title: "Instagram" }))).toBeNull(); // halaman login
  });

  it("YouTube: RSS, atau isi halaman kanal bila RSS gagal", () => {
    const html = `<link rel="canonical" href="https://www.youtube.com/channel/UC7c3Kb6jYCRj4JOHHZTxKsQ">${og({ title: "Kanal Raka" })}"725 ribu subscriber, 3,1 rb video"`;
    expect(kanalYoutube(html)).toBe("UC7c3Kb6jYCRj4JOHHZTxKsQ");
    expect(uraiYoutube(html, `<entry><yt:videoId>V2didSQ2Leo</yt:videoId><title>Satu &amp; dua</title><media:statistics views="1700"/></entry>`)).toMatchObject({ angka: [{ nilai: "725 rb" }, { nilai: "3,1 rb" }], item: [{ judul: "Satu & dua", angka: "1,7 rb" }] });
    expect(uraiYoutube(`${html}"lockupViewModel":{"x":"https://i.ytimg.com/vi/Ybo99Mo1GQk/hq.jpg","lockupMetadataViewModel":{"title":{"content":"Kata \\"Halo\\""}`)?.item?.[0]).toMatchObject({ judul: 'Kata "Halo"', url: "https://www.youtube.com/watch?v=Ybo99Mo1GQk" });
  });

  it("TikTok: akun privat tidak menampilkan video", () => {
    const html = (privat: boolean) => `<script id="__FRONTITY_CONNECT_STATE__" type="application/json">${JSON.stringify({ source: { data: { "/embed/@r": { userInfo: { uniqueId: "r", nickname: "R", followerCount: 98_200_000, heartCount: 5, privateAccount: privat }, videoList: [{ id: "123", desc: "a", coverUrl: "https://p.example.org/a.jpg", playCount: 1200 }] } } } })}</script>`;
    expect(uraiTiktok(html(false))?.item).toHaveLength(1);
    expect(uraiTiktok(html(true))?.item).toHaveLength(0);
  });

  it("GitHub, Dribbble, Pinterest, Bandcamp", () => {
    expect(uraiGithub(JSON.stringify({ login: "r", followers: 3, public_repos: 2 }), JSON.stringify([{ name: "garpu", fork: true }, { name: "kecil", stargazers_count: 1, html_url: "https://github.com/r/kecil" }, { name: "besar", stargazers_count: 9, language: "TypeScript", html_url: "https://github.com/r/besar" }]))?.item?.map((i) => i.judul)).toEqual(["besar", "kecil"]);
    expect(uraiDribbble(`${og({ title: "R" })}<li\n id="screenshot-12"><figure><noscript>\n<img src="https://cdn.dribbble.com/a.png" alt="Logo"></noscript></figure>`)?.item).toEqual([{ judul: "Logo", gambar: "https://cdn.dribbble.com/a.png", url: "https://dribbble.com/shots/12" }]);
    expect(uraiPinterest(`<title>R</title><item><title>Pin A</title><link>https://id.pinterest.com/pin/1/</link><description>&lt;img src=&quot;https://i.pinimg.com/a.jpg&quot;&gt;</description></item>`)?.item?.[0].gambar).toBe("https://i.pinimg.com/a.jpg");
    expect(uraiBandcamp(`${og({ title: "C" })}<li class="music-grid-item square"><a href="/album/satu"><img src="https://f4.bcbits.com/a.jpg"><p class="title">Satu</p></a></li>`, "https://c.bandcamp.com/")?.item?.[0]).toMatchObject({ judul: "Satu", url: "https://c.bandcamp.com/album/satu" });
  });

  it("halaman penghalang bot bukan kartu", () => expect(uraiOg("website", "<title>Just a moment...</title>")).toBeNull());
});

describe("pengambil", () => {
  const res = (body: string, init: ResponseInit = {}) => new Response(body, init);

  it("menolak jaringan dalam, IP, port, dan http", () => {
    for (const u of ["https://127.0.0.1/", "https://[::1]/", "https://localhost/", "https://app.internal/", "https://router.lan/", "https://raka.id:8443/", "http://raka.id/", "https://a:b@raka.id/", "https://2130706433/", "https://169.254.169.254/"]) expect(hostPublik(new URL(u)), u).toBe(false);
    expect(hostPublik(new URL("https://raka.studio/"))).toBe(true);
  });

  it("memeriksa tujuan di setiap pengalihan", async () => {
    const f = vi.fn(async () => res("", { status: 302, headers: { location: "https://169.254.169.254/latest" } }));
    await expect(ambilKartu("website", "https://raka.studio/", f)).rejects.toMatchObject({ alasan: "ditolak" });
    expect(f).toHaveBeenCalledTimes(1);
    const g = vi.fn(async () => res("", { status: 302, headers: { location: "https://situs-lain.id/" } }));
    await expect(ambilKartu("trakteer", "https://trakteer.id/raka", g)).rejects.toMatchObject({ alasan: "ditolak" });
  });

  it("platform yang menutup diri tidak dihubungi sama sekali", async () => {
    const f = vi.fn();
    for (const p of ["x", "behance", "karyakarsa"] as const) await expect(ambilKartu(p, "https://x.com/a", f)).rejects.toBeInstanceOf(GagalAmbil);
    expect(f).not.toHaveBeenCalled();
  });

  it("404 = tidak ada, 403 = ditolak", async () => {
    await expect(ambilKartu("trakteer", "https://trakteer.id/r", async () => res("", { status: 404 }))).rejects.toMatchObject({ alasan: "tidak-ada" });
    await expect(ambilKartu("trakteer", "https://trakteer.id/r", async () => res("", { status: 403 }))).rejects.toMatchObject({ alasan: "ditolak" });
  });

  it("berhenti membaca setelah batas ukuran", async () => {
    let n = 0;
    const s = new ReadableStream({ pull: (c) => void (n++, c.enqueue(new Uint8Array(1000))) });
    expect((await baca(new Response(s), 5000)).byteLength).toBe(5000);
    expect(n).toBeLessThan(9);
  });

  it("hanya menyimpan gambar sungguhan yang wajar ukurannya", async () => {
    const simpan = vi.fn(async () => {});
    const f = async (u: string) => (u.endsWith("svg") ? res("<svg/>", { headers: { "content-type": "image/svg+xml" } }) : u.endsWith("besar") ? res("x", { headers: { "content-type": "image/png", "content-length": "9000000" } }) : res("x", { headers: { "content-type": "image/png" } }));
    const k = await simpanGambar({ platform: "website", url: "https://a.id/", jenis: "situs", nama: "A", diambil: "", gambar: "https://a.id/x.png", sampul: "https://a.id/x.svg", item: [{ judul: "b", gambar: "https://a.id/besar" }] }, "pub/kartu/k", simpan, f);
    expect(k).toMatchObject({ gambar: "pub/kartu/k/profil.png", sampul: undefined, item: [{ gambar: undefined }] });
    expect(simpan).toHaveBeenCalledTimes(1);
  });
});
