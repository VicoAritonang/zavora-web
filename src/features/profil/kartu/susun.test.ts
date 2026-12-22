import { describe, expect, it } from "vitest";
import { susun, tinggiIdeal, type Bagian, type Kotak } from "./susun";

const campur = (n: number): Bagian[] => Array.from({ length: n }, (_, i) => ({ bobot: [3, 3, 2, 1.4, 1][i % 5], rasio: [1.7, 1, 0.8, 1.5, 1.6][i % 5] })).sort((a, b) => b.bobot - a.bobot);
const luas = (k: Kotak) => k.w * k.h;
const tumpang = (a: Kotak, b: Kotak) => a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01;

describe("susunan kartu profil", () => {
  it("selalu mengisi wadah tepat tanpa tumpang tindih, 1 sampai 40 kartu", () => {
    for (const [W, H] of [[1100, 300], [340, 560], [260, 300], [700, 160]])
      for (let n = 1; n <= 40; n++) {
        const k = susun(campur(n), W, H, 0);
        expect(k).toHaveLength(n);
        expect(k.reduce((s, x) => s + luas(x), 0)).toBeCloseTo(W * H, 3);
        for (const x of k) {
          expect(x.x).toBeGreaterThanOrEqual(-0.01);
          expect(x.y).toBeGreaterThanOrEqual(-0.01);
          expect(x.x + x.w).toBeLessThanOrEqual(W + 0.01);
          expect(x.y + x.h).toBeLessThanOrEqual(H + 0.01);
        }
        for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) expect(tumpang(k[i], k[j])).toBe(false);
      }
  });

  it("satu kartu memenuhi seluruh wadah", () => expect(susun([{ bobot: 1, rasio: 1 }], 500, 200)).toEqual([{ x: 0, y: 0, w: 500, h: 200 }]));

  it("bobot lebih besar mendapat kartu lebih luas", () => {
    const k = susun([{ bobot: 3, rasio: 1.5 }, { bobot: 1, rasio: 1.5 }, { bobot: 1, rasio: 1.5 }], 900, 300, 10);
    expect(luas(k[0])).toBeGreaterThan(luas(k[1]) * 2.4);
  });

  it("20 platform di blok bawaan masih cukup besar untuk dibaca", () => {
    for (const k of susun(campur(20), 1076, 380)) {
      expect(k.w).toBeGreaterThan(64);
      expect(k.h).toBeGreaterThan(48);
    }
  });

  it("cepat dan deterministik", () => {
    const t = performance.now();
    for (let n = 1; n <= 40; n++) expect(susun(campur(n), 1100, 300)).toEqual(susun(campur(n), 1100, 300));
    expect(performance.now() - t).toBeLessThan(3000);
  });

  it("di wadah sempit tingginya bertambah bersama isi", () => {
    expect(tinggiIdeal(campur(10), 340)).toBeGreaterThan(tinggiIdeal(campur(3), 340));
    expect(tinggiIdeal([], 340)).toBe(96);
  });
});
