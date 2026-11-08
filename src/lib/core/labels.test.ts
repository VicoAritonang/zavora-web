import { describe, expect, it } from "vitest";
import { clamp, hashString, rng } from "@/lib/utils";
import { formatCount, formatDuration, timeAgo } from "./labels";

describe("format angka & waktu", () => {
  it("timeAgo memakai satuan pendek", () => {
    expect(timeAgo(0.25)).toBe("15 mnt");
    expect(timeAgo(5)).toBe("5 j");
    expect(timeAgo(72)).toBe("3 h");
    expect(timeAgo(24 * 21)).toBe("3 mgg");
  });

  it("formatDuration m:ss", () => {
    expect(formatDuration(161)).toBe("2:41");
    expect(formatDuration(5)).toBe("0:05");
  });

  it("formatCount memakai pemisah ribuan Indonesia", () => {
    expect(formatCount(1284)).toBe("1.284");
  });
});

describe("utilitas deterministik (karya generatif identik di server & klien)", () => {
  it("rng dengan seed sama menghasilkan deret sama", () => {
    const a = rng(47);
    const b = rng(47);
    for (let i = 0; i < 20; i++) expect(a()).toBe(b());
  });

  it("rng berada di [0, 1)", () => {
    const r = rng(1);
    for (let i = 0; i < 1000; i++) {
      const v = r();
      expect(v).toBeGreaterThanOrEqual(0);
      expect(v).toBeLessThan(1);
    }
  });

  it("hashString stabil", () => {
    expect(hashString("zavora")).toBe(hashString("zavora"));
    expect(hashString("zavora")).not.toBe(hashString("Zavora"));
  });

  it("clamp", () => {
    expect(clamp(5, 0, 1)).toBe(1);
    expect(clamp(-5, 0, 1)).toBe(0);
  });
});
