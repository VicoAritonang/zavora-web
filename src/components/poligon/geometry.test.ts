import { describe, expect, it } from "vitest";
import { centroid, lerpPoly, N, ngon, pathOf, radar, rect, resample, signedArea, wedge } from "./geometry";

describe("geometri poligon penjelas", () => {
  it("resample memberi jumlah titik tetap, apa pun bentuk asalnya", () => {
    expect(resample(ngon(3, 0, 0, 10))).toHaveLength(N);
    expect(resample(rect(0, 0, 40, 10, 3))).toHaveLength(N);
    expect(resample(wedge(0, 0, 10, 0, Math.PI))).toHaveLength(N);
    expect(resample([])).toHaveLength(N);
  });

  it("arah putaran disamakan, jadi dua bentuk tidak terpilin saat berubah wujud", () => {
    const cw = resample(ngon(5, 50, 50, 20));
    const ccw = resample([...ngon(5, 50, 50, 20)].reverse());
    expect(signedArea(cw)).toBeGreaterThan(0);
    expect(signedArea(ccw)).toBeGreaterThan(0);
  });

  it("titik pertama hasil resample adalah sudut asal yang paling dekat ke arah atas", () => {
    const pts = resample(ngon(6, 50, 50, 20));
    const [cx, cy] = centroid(pts);
    expect(pts[0][1]).toBeLessThan(cy);
    expect(Math.abs(pts[0][0] - cx)).toBeLessThan(0.001);
  });

  it("lerpPoly di t=0 dan t=1 sama dengan ujung-ujungnya", () => {
    const a = resample(ngon(3, 0, 0, 10));
    const b = resample(ngon(8, 0, 0, 30));
    expect(lerpPoly(a, b, 0)).toEqual(a);
    lerpPoly(a, b, 1).forEach(([x, y], i) => {
      expect(x).toBeCloseTo(b[i][0], 9);
      expect(y).toBeCloseTo(b[i][1], 9);
    });
  });

  it("radar: nilai 0 tetap punya lantai, nilai 1 mencapai jari-jari penuh", () => {
    const [top] = radar([1, 0, 0, 0], 0, 0, 100);
    expect(top[1]).toBeCloseTo(-100);
    const [, right] = radar([1, 0, 0, 0], 0, 0, 100, 0.2);
    expect(right[0]).toBeCloseTo(20);
  });

  it("pathOf membulatkan ke satu desimal (sama persis di server dan browser)", () => {
    expect(pathOf([[1.234, 2.345], [3, 4]])).toBe("M1.2 2.3L3.0 4.0Z");
    expect(pathOf([])).toBe("");
  });
});
