import { describe, expect, it } from "vitest";
import { ruang } from "@/lib/data/community";
import { getKarya, karya, karyaBy } from "@/lib/data/karya";
import { galaxyForMood } from "./catalog";
import { BELT_OUTER, beltOrbits, firstFreeSlot, moonOrbits, orbitPosition, planetRadius, slotPosition, systemRadius } from "./layout";
import { seedAsteroids, seedGalaxies, seedGalaxy, seedGalaxyList, seedPlanetId, seedPlanets } from "./seed";
import { GALAXY_THEMES, LIMITS } from "./types";

const dist = (a: number[], b: number[]) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

describe("tata letak galaksi", () => {
  it("24 slot planet tidak saling menabrak, sabuk asteroid terbesar sekalipun", () => {
    const biggest = systemRadius(planetRadius(1e9));
    for (let i = 0; i < 24; i++) for (let j = 0; j < i; j++) expect(dist(slotPosition(i), slotPosition(j))).toBeGreaterThan(biggest * 2);
  });

  it("slot di luar inti galaksi dan deterministik", () => {
    expect(slotPosition(5)).toEqual(slotPosition(5));
    for (let i = 0; i < 24; i++) expect(Math.hypot(slotPosition(i)[0], slotPosition(i)[2])).toBeGreaterThan(30);
  });

  it("bulan karya pilihan di dalam sabuk asteroid, sabuk di luar planet", () => {
    const c: [number, number, number] = [40, 0, 0];
    const r = planetRadius(900);
    for (const o of moonOrbits(c, r, 12, 1)) {
      expect(o.r).toBeGreaterThan(r * 1.4);
      expect(o.r).toBeLessThan(r * 2.1);
    }
    for (const o of beltOrbits(c, r, 100, 1)) {
      expect(o.r).toBeGreaterThan(r * 2.1);
      expect(o.r).toBeLessThanOrEqual(r * BELT_OUTER);
    }
  });

  it("posisi orbit stabil dan tepat di jari-jarinya", () => {
    const [o] = moonOrbits([10, 2, -5], 4, 1, 7);
    const a: number[] = [];
    const b: number[] = [];
    orbitPosition(o, 12, { set: (...v) => a.push(...v) });
    orbitPosition(o, 12, { set: (...v) => b.push(...v) });
    expect(a).toEqual(b);
    expect(dist(a, [10, 2, -5])).toBeCloseTo(o.r, 5);
  });

  it("slot baru = slot kosong terkecil", () => {
    expect(firstFreeSlot([], 24)).toBe(0);
    expect(firstFreeSlot([0, 1, 3], 24)).toBe(2);
    expect(firstFreeSlot([0, 1], 2)).toBe(-1);
  });
});

describe("katalog galaksi", () => {
  it("setiap galaksi memakai modul tema yang ada", () => {
    for (const g of seedGalaxies) expect(GALAXY_THEMES).toContain(g.theme);
  });

  it("setiap planet milik Ruang yang ada, satu per galaksi, slot unik", () => {
    const slugs = new Set(ruang.map((r) => r.slug));
    for (const g of seedGalaxies) {
      const ps = seedPlanets.filter((p) => p.galaxy === g.slug);
      expect(new Set(ps.map((p) => p.ruang)).size).toBe(ps.length);
      expect(new Set(ps.map((p) => p.slot)).size).toBe(ps.length);
      for (const p of ps) expect(slugs.has(p.ruang)).toBe(true);
    }
  });

  it("karya pilihan ada di katalog dan dibatasi", () => {
    for (const p of seedPlanets) {
      expect(p.showcase.length).toBeLessThanOrEqual(LIMITS.showcase);
      for (const id of p.showcase) expect(getKarya(id)).toBeDefined();
    }
  });

  it("id planet stabil dan sesuai pola database", () => {
    expect(seedPlanetId("solarpunk", "dev-lokal")).toBe(seedPlanetId("solarpunk", "dev-lokal"));
    for (const p of seedPlanets) expect(p.id).toMatch(/^p_[a-z2-7]{12}$/);
    expect(new Set(seedPlanets.map((p) => p.id)).size).toBe(seedPlanets.length);
  });

  it("galaksi berdiri sendiri: data satu galaksi hanya berisi planetnya", () => {
    for (const g of seedGalaxyList()) {
      const data = seedGalaxy(g.slug)!;
      expect(data.planets.every((p) => p.galaxy === g.slug)).toBe(true);
      expect(data.galaxy.planetCount).toBe(data.planets.length);
    }
    expect(seedGalaxy("tidak-ada")).toBeNull();
  });

  it("asteroid: anggota dengan karya miliknya sendiri", () => {
    const p = seedPlanets[0];
    const a = seedAsteroids(p.id)!;
    expect(a.asteroids.length).toBeGreaterThan(0);
    expect(a.asteroids.some((x) => x.role === "host")).toBe(true);
    for (const x of a.asteroids) for (const id of x.karya) expect(getKarya(id)?.owner).toBe(x.handle);
  });

  it("menyusun asteroid tidak mengubah urutan katalog bersama (hidrasi profil)", () => {
    for (const p of seedPlanets) seedAsteroids(p.id);
    for (const h of ["raka", "dita", "nadia"]) expect(karyaBy(h).map((k) => k.id)).toEqual(karya.filter((k) => k.owner === h || k.credits?.some((c) => c.handle === h)).map((k) => k.id));
  });

  it("suasana dari Zavai memilih galaksi", () => {
    expect(galaxyForMood("solarpunk")).toBe("solarpunk");
    expect(galaxyForMood("y2k")).toBe("kilau-y2k");
    expect(galaxyForMood("hangat")).toBe("kamar-hangat");
    expect(galaxyForMood("sunyi")).toBe("dreamcore");
    expect(galaxyForMood("futuristik")).toBe("nusantara-futura");
    expect(galaxyForMood("tidak-ada")).toBeNull();
  });
});
