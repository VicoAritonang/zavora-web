import { describe, expect, it } from "vitest";
import { bottom, clampRect, firstFree, normalize, overlaps, place, readingOrder } from "./grid";

const b = (id: string, x: number, y: number, w: number, h: number) => ({ id, x, y, w, h });

describe("kisi tata profil", () => {
  it("tabrakan hanya bila benar-benar menumpuk (bersentuhan tepi tidak)", () => {
    expect(overlaps(b("a", 0, 0, 6, 4), b("b", 6, 0, 6, 4))).toBe(false);
    expect(overlaps(b("a", 0, 0, 6, 4), b("b", 5, 3, 2, 2))).toBe(true);
  });

  it("jepit ke kisi 12 kolom dengan ukuran minimum", () => {
    expect(clampRect({ x: 10, y: -3, w: 6, h: 0.4 }, [2, 2])).toEqual({ x: 6, y: 0, w: 6, h: 2 });
    expect(clampRect({ x: 0, y: 0, w: 40, h: 3 })).toEqual({ x: 0, y: 0, w: 12, h: 3 });
  });

  it("memindahkan blok mendorong yang tertabrak ke bawah, berantai", () => {
    const items = [b("a", 0, 0, 12, 4), b("b", 0, 4, 6, 4), b("c", 0, 8, 6, 2), b("d", 6, 4, 6, 4)];
    const out = place(items, "a", { x: 0, y: 2, w: 12, h: 4 });
    const get = (id: string) => out.find((x) => x.id === id)!;
    expect(get("a").y).toBe(2);
    expect(get("b").y).toBe(6);
    expect(get("c").y).toBe(10);
    expect(get("d").y).toBe(6);
    for (const p of out) for (const q of out) if (p.id !== q.id) expect(overlaps(p, q)).toBe(false);
  });

  it("celah kosong dibiarkan (tidak dipadatkan)", () => {
    const out = place([b("a", 0, 0, 4, 2), b("b", 0, 10, 4, 2)], "a", { x: 8, y: 0, w: 4, h: 2 });
    expect(out.find((x) => x.id === "b")!.y).toBe(10);
  });

  it("tempat kosong pertama: paling atas lalu paling kiri", () => {
    expect(firstFree([b("a", 0, 0, 6, 4)], 6, 4)).toEqual({ x: 6, y: 0, w: 6, h: 4 });
    expect(firstFree([b("a", 0, 0, 12, 4)], 4, 2)).toEqual({ x: 0, y: 4, w: 4, h: 2 });
  });

  it("urutan baca untuk HP dan dasar papan", () => {
    const items = [b("c", 6, 4, 6, 2), b("a", 0, 0, 12, 4), b("b", 0, 4, 6, 2)];
    expect(readingOrder(items).map((x) => x.id)).toEqual(["a", "b", "c"]);
    expect(bottom(items)).toBe(6);
  });

  it("normalize mengurai dokumen yang bertumpuk", () => {
    const out = normalize([b("a", 0, 0, 12, 5), b("b", 2, 2, 6, 3), b("c", 20, 0, 4, 2)]);
    for (const p of out) for (const q of out) if (p.id !== q.id) expect(overlaps(p, q)).toBe(false);
    expect(out.find((x) => x.id === "c")!.x).toBe(8);
  });
});
