import { describe, expect, it } from "vitest";
import { formatOf, karyaItem, mockKarya } from "@/test/mocks";
import { applyRhythm, composeFeed } from "./feed";
import type { FeedItem } from "./types";

const MEDIA = new Set(["gelombang", "layar", "panggung", "cartridge", "alas", "dunia"]);

describe("applyRhythm (plan/15 §5.2)", () => {
  const mix: FeedItem[] = [
    karyaItem("kanvas"),
    karyaItem("kanvas"),
    karyaItem("kanvas"),
    karyaItem("halaman"),
    karyaItem("halaman"),
    karyaItem("repo"),
    karyaItem("repo"),
    karyaItem("studi-kasus"),
    { kind: "catatan", id: "c1", author: "nadia", body: "Catatan", ruang: "Mock", when: "1 j" },
  ];

  it("tidak mengubah isi, hanya urutan", () => {
    const out = applyRhythm(mix);
    expect(out).toHaveLength(mix.length);
    expect(new Set(out)).toEqual(new Set(mix));
  });

  it("tidak ada dua format sama berturut-turut bila masih bisa dihindari", () => {
    const out = applyRhythm(mix);
    for (let i = 1; i < out.length; i++) expect(formatOf(out[i])).not.toBe(formatOf(out[i - 1]));
  });

  it("maksimal satu kartu media yang bisa diputar per tiga kartu", () => {
    const withMedia: FeedItem[] = [
      karyaItem("gelombang"),
      karyaItem("layar"),
      karyaItem("gelombang"),
      karyaItem("halaman"),
      karyaItem("repo"),
      karyaItem("studi-kasus"),
      karyaItem("halaman"),
      karyaItem("repo"),
    ];
    const out = applyRhythm(withMedia).map(formatOf);
    for (let i = 0; i + 2 < out.length; i++) {
      const window = out.slice(i, i + 3).filter((f) => MEDIA.has(f));
      expect(window.length, `jendela ${i}: ${out.slice(i, i + 3).join(", ")}`).toBeLessThanOrEqual(1);
    }
  });

  it("tetap mengembalikan semua item walau aturan tidak bisa dipenuhi", () => {
    const allSame: FeedItem[] = [karyaItem("kanvas"), karyaItem("kanvas"), karyaItem("kanvas")];
    expect(applyRhythm(allSame)).toHaveLength(3);
  });
});

describe("composeFeed (beranda Untukmu)", () => {
  it("selalu diakhiri kartu penutup (feed punya akhir)", () => {
    const feed = composeFeed(["ilustrasi"]);
    expect(feed.at(-1)?.kind).toBe("penutup");
    expect(feed.filter((i) => i.kind === "penutup")).toHaveLength(1);
  });

  it("karya pertama kreator baru tampil sebagai Tunas (lajur pendatang baru)", () => {
    const feed = composeFeed([]);
    const tunas = feed.filter((i) => i.kind === "tunas");
    expect(tunas.length).toBeGreaterThan(0);
    for (const t of tunas) if (t.kind === "tunas") expect(t.karya.isFirst).toBe(true);
  });

  it("menyisipkan objek komunitas (Crew, Jam, Belajar, Peluang)", () => {
    const kinds = new Set(composeFeed([]).map((i) => i.kind));
    for (const k of ["crew", "jam", "belajar", "peluang"]) expect(kinds).toContain(k);
  });

  it("craft yang dipilih menaikkan karya craft itu ke bagian atas", () => {
    const top = composeFeed(["musik"])
      .filter((i) => i.kind === "karya")
      .slice(0, 6)
      .map((i) => (i.kind === "karya" ? i.karya.craft : ""));
    expect(top).toContain("musik");
  });

  it("mock karya lengkap secara tipe", () => {
    const k = mockKarya({ format: "gelombang" });
    expect(k.format).toBe("gelombang");
    expect(k.palette).toHaveLength(5);
  });
});
