import { describe, expect, it } from "vitest";
import { karya } from "@/lib/data/karya";
import { PLANETS, layoutOrbits, orbitPosition, planetForMood, planetOf } from "./planets";

describe("Planet Rasa", () => {
  it("setiap karya punya tepat satu orbit, dan setiap planet berpenghuni", () => {
    const orbits = layoutOrbits(karya);
    expect(orbits.size).toBe(karya.length);
    for (const p of PLANETS) expect([...orbits.values()].filter((o) => o.planet.id === p.id).length).toBeGreaterThan(2);
  });

  it("orbit karya berada di luar planet dan tidak menabrak planet lain", () => {
    for (const o of layoutOrbits(karya).values()) {
      expect(o.r).toBeGreaterThan(o.planet.radius * 1.4);
      for (const q of PLANETS) {
        if (q === o.planet) continue;
        const d = Math.hypot(q.pos[0] - o.planet.pos[0], q.pos[1] - o.planet.pos[1], q.pos[2] - o.planet.pos[2]);
        expect(d - o.r).toBeGreaterThan(q.radius * 1.5);
      }
    }
  });

  it("karya hujan yang melankolis jatuh ke planet yang sesuai", () => {
    const k = karya.find((x) => x.id === "m-hujan-juni")!;
    expect(["temaram", "hening"]).toContain(planetOf(k).id);
  });

  it("rasa dari Zavai/URL dipetakan ke planet", () => {
    expect(planetForMood("tenang")?.id).toBe("teduh");
    expect(planetForMood("gelegar")?.id).toBe("gelegar");
    expect(planetForMood("tidak-ada")).toBeUndefined();
  });

  it("posisi orbit stabil untuk waktu yang sama", () => {
    const o = layoutOrbits(karya).get(karya[0].id)!;
    const a: number[] = [];
    const b: number[] = [];
    orbitPosition(o, 12, { set: (...v) => a.push(...v) });
    orbitPosition(o, 12, { set: (...v) => b.push(...v) });
    expect(a).toEqual(b);
    expect(Math.hypot(a[0] - o.planet.pos[0], a[1] - o.planet.pos[1], a[2] - o.planet.pos[2])).toBeCloseTo(o.r, 5);
  });
});
