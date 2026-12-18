import { describe, expect, it } from "vitest";
import { RASA_DIMS } from "@/lib/core/types";
import { facetField, rasaOf, signatureLayers } from "./art";

const flat = Object.fromEntries(RASA_DIMS.map((d) => [d, 0.2])) as Record<(typeof RASA_DIMS)[number], number>;

describe("seni profil (Sidik Rasa)", () => {
  it("rata-rata rasa dinormalisasi: tertinggi = 1, terendah tidak pernah nol", () => {
    const works = [{ rasa: { ...flat, hangat: 0.9 } }, { rasa: { ...flat, hangat: 0.7, tenang: 0.6 } }];
    const r = rasaOf("dita", works);
    expect(Math.max(...r.values)).toBeCloseTo(1);
    expect(Math.min(...r.values)).toBeGreaterThanOrEqual(0.32);
    expect(r.top[0]).toBe("hangat");
    expect(r.top).toHaveLength(3);
  });

  it("tanpa karya: bentuk tetap unik per handle dan deterministik", () => {
    expect(rasaOf("baru.satu", []).values).toEqual(rasaOf("baru.satu", []).values);
    expect(rasaOf("baru.satu", []).values).not.toEqual(rasaOf("baru.dua", []).values);
  });

  it("tiga lapis tanda tangan, masing-masing 12 titik", () => {
    const layers = signatureLayers(rasaOf("raka", []).values, 100, 100, 80);
    expect(layers).toHaveLength(3);
    for (const l of layers) expect(l).toHaveLength(12);
  });

  it("medan faset: dua segitiga per sel, semua di dalam bidang", () => {
    const f = facetField(7, 400, 300, 8, 6);
    expect(f).toHaveLength(8 * 6 * 2);
    for (const t of f) for (const [x, y] of t.pts) {
      expect(x).toBeGreaterThanOrEqual(-0.001);
      expect(x).toBeLessThanOrEqual(400.001);
      expect(y).toBeGreaterThanOrEqual(-0.001);
      expect(y).toBeLessThanOrEqual(300.001);
    }
  });
});
