import { describe, expect, it } from "vitest";
import { ruang } from "@/lib/data/community";
import { getKarya, karya, karyaBy } from "@/lib/data/karya";
import { galaxyForMood } from "./catalog";
import { seedGalaxies, seedMembers, seedPlanetId, seedPlanets } from "./seed";
import { GALAXY_THEMES, LIMITS } from "./types";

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

  it("anggota: ada host, dan karyanya mereka buat atau kerjakan bersama", () => {
    for (const r of ruang) {
      const a = seedMembers(r);
      expect(a.some((x) => x.role === "host")).toBe(true);
      for (const x of a) for (const id of x.karya) {
        const k = getKarya(id)!;
        expect(k.owner === x.handle || k.credits?.some((c) => c.handle === x.handle)).toBe(true);
      }
    }
  });

  it("menyusun anggota tidak mengubah urutan katalog bersama (hidrasi profil)", () => {
    for (const r of ruang) seedMembers(r);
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
