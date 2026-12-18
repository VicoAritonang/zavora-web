import { describe, expect, it } from "vitest";
import { buildCrystal, crystalSeed, FACETS, streakFrom } from "./kristal-bentuk";

describe("Kristal Fokus", () => {
  it("satu kristal = 20 faset dengan urutan tumbuh yang unik", () => {
    const c = buildCrystal(crystalSeed("2026-12-18", 0));
    expect(c.facets).toHaveLength(FACETS);
    expect(new Set(c.facets.map((f) => f.order)).size).toBe(FACETS);
    for (const f of c.facets) {
      expect(f.light).toBeGreaterThanOrEqual(0);
      expect(f.light).toBeLessThanOrEqual(1);
    }
  });

  it("bentuk deterministik per benih, berbeda antar sesi", () => {
    const a = buildCrystal(crystalSeed("2026-12-18", 0));
    expect(buildCrystal(crystalSeed("2026-12-18", 0))).toEqual(a);
    expect(buildCrystal(crystalSeed("2026-12-18", 1)).outline).not.toEqual(a.outline);
  });

  it("hari beruntun dihitung mundur dari hari ini, atau kemarin bila hari ini belum ada sesi", () => {
    expect(streakFrom(["2026-12-16", "2026-12-17", "2026-12-18"], "2026-12-18")).toBe(3);
    expect(streakFrom(["2026-12-16", "2026-12-17"], "2026-12-18")).toBe(2);
    expect(streakFrom(["2026-12-15", "2026-12-17", "2026-12-18"], "2026-12-18")).toBe(2);
    expect(streakFrom([], "2026-12-18")).toBe(0);
    // melewati batas bulan
    expect(streakFrom(["2026-11-30", "2026-12-01"], "2026-12-01")).toBe(2);
  });
});
