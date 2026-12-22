import { describe, expect, it } from "vitest";
import { presenceAkun } from "./presence";

describe("kehadiran di rumah akun sungguhan", () => {
  it("mengikuti posisi pilihan pemilik dan tidak mengarang sesi Studio Hours", () => {
    expect(presenceAkun("meja")).toEqual({ state: "fokus", task: "di meja kerja" });
    expect(presenceAkun("sofa")).toEqual({ state: "santai", task: "bersantai" });
  });
});
