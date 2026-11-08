import { describe, expect, it } from "vitest";
import { manifest, pathBetween, roomArea, roomAt, sunPosition, sunVector } from "./manifest";

describe("navigasi antar-ruang (graf pintu)", () => {
  it("teras → dapur lewat pintu depan, void, lalu bukaan dapur", () => {
    expect(pathBetween("teras", "dapur")).toEqual([
      [-4, 5],
      [-1, 3],
      [2, 3],
    ]);
  });

  it("ruangan yang sama tidak butuh jalur", () => {
    expect(pathBetween("dapur", "dapur")).toEqual([]);
  });

  it("setiap ruangan bisa dicapai dari teras", () => {
    for (const r of manifest.rooms) {
      if (r.id === "teras") continue;
      expect(pathBetween("teras", r.id).length, r.id).toBeGreaterThan(0);
    }
  });

  it("titik jalan yang dilalui berada di antara dua ruangan yang terhubung", () => {
    for (const [a, b, [x, z]] of manifest.links) {
      const near = manifest.rooms.filter((r) => x >= r.rect[0] - 0.01 && x <= r.rect[2] + 0.01 && z >= r.rect[1] - 0.01 && z <= r.rect[3] + 0.01).map((r) => r.id);
      expect(near, `${a} ↔ ${b}`).toEqual(expect.arrayContaining([a, b]));
    }
  });
});

describe("ruangan", () => {
  it("roomAt menemukan ruangan dari koordinat", () => {
    expect(roomAt(4.5, 2.5)?.id).toBe("dapur");
    expect(roomAt(-4, -2.5)?.id).toBe("kamar-utama");
    expect(roomAt(20, 20)).toBeUndefined();
  });

  it("luas dalam rumah ±142 m² sesuai deskripsi karya", () => {
    const total = manifest.rooms.filter((r) => r.floor === "dalam").reduce((s, r) => s + roomArea(r), 0);
    expect(total).toBeGreaterThan(138);
    expect(total).toBeLessThan(146);
  });

  it("alias ruangan unik (dipakai pencocok ucapan)", () => {
    const all = manifest.rooms.flatMap((r) => r.aliases);
    expect(new Set(all).size).toBe(all.length);
  });
});

describe("simulasi matahari Bandung (lintang −6,89°)", () => {
  it("siang hari matahari tinggi", () => {
    expect(sunPosition(12, 7).elevation).toBeGreaterThan(50);
  });

  it("jam 5 pagi matahari belum terbit", () => {
    expect(sunPosition(5, 7).elevation).toBeLessThan(0);
  });

  it("pagi di timur, sore di barat", () => {
    const pagi = sunPosition(8, 7).azimuth;
    const sore = sunPosition(16, 7).azimuth;
    expect(pagi).toBeGreaterThan(0);
    expect(pagi).toBeLessThan(180);
    expect(sore).toBeGreaterThan(180);
    expect(sore).toBeLessThan(360);
  });

  it("bulan Juli matahari condong ke utara (belahan bumi selatan)", () => {
    const [, , z] = sunVector(12, 7);
    expect(z).toBeLessThan(0); // utara = −Z
  });

  it("vektor matahari ternormalisasi", () => {
    const [x, y, z] = sunVector(15, 3);
    expect(Math.hypot(x, y, z)).toBeCloseTo(1, 5);
  });
});
