import { describe, expect, it } from "vitest";
import { handleProblem, isReservedHandle, normalizeHandle, suggestHandles } from "./handle";

describe("@handle", () => {
  it("menormalkan masukan bebas", () => {
    expect(normalizeHandle("  @Raka.Pratama ")).toBe("raka.pratama");
    expect(normalizeHandle("@@dita")).toBe("dita");
  });

  it("menerima bentuk yang sah", () => {
    for (const h of ["raka", "nadia.arsitek", "fajar.3d", "dimas_px", "a1b", "x".repeat(30)]) expect(handleProblem(h)).toBeNull();
  });

  it("menolak bentuk yang tidak sah, dengan alasan yang tepat", () => {
    expect(handleProblem("ab")).toBe("short");
    expect(handleProblem("x".repeat(31))).toBe("long");
    expect(handleProblem("raka-pratama")).toBe("chars");
    expect(handleProblem("raka pratama")).toBe("chars");
    expect(handleProblem(".raka")).toBe("edge");
    expect(handleProblem("raka_")).toBe("edge");
    expect(handleProblem("raka..pratama")).toBe("dots");
  });

  it("menutup nama rute dan nama yang menyerupai akun resmi", () => {
    expect(isReservedHandle("galaksi")).toBe(true);
    expect(isReservedHandle("Admin")).toBe(true);
    expect(isReservedHandle("zavora_official")).toBe(true);
    expect(isReservedHandle("admin.zavora")).toBe(true);
    expect(handleProblem("pengaturan")).toBe("reserved");
    // "zavoraku" bukan tiruan resmi; "raka.admin" ya
    expect(isReservedHandle("zavoraku")).toBe(false);
    expect(isReservedHandle("raka.admin")).toBe(true);
  });

  it("menyarankan varian yang sah dan belum dipakai", () => {
    const taken = new Set(["raka", "raka.id"]);
    const out = suggestHandles("Raka", (h) => taken.has(h));
    expect(out).toHaveLength(3);
    for (const h of out) {
      expect(handleProblem(h)).toBeNull();
      expect(taken.has(h)).toBe(false);
    }
  });
});
