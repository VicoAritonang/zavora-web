import { describe, expect, it } from "vitest";
import { SEED_MILIK } from "@/features/toko/katalog";
import { creators } from "@/lib/data/creators";
import { karya, karyaBy } from "@/lib/data/karya";
import { overlaps } from "./grid";
import { buatBlok, defaultDoc, PRESETS, seedDoc, temaDari, tiru } from "./presets";
import { barangDipakai, parseDoc } from "./schema";
import type { ProfilDoc } from "./types";

const tanpaTumpuk = (d: ProfilDoc) => {
  for (const a of d.blok) for (const b of d.blok) if (a.id !== b.id) expect(overlaps(a, b), `${a.jenis} × ${b.jenis}`).toBe(false);
};

describe("dokumen Tata Profil", () => {
  it("dokumen bawaan setiap kreator lolos validasi dan tidak bertumpuk", () => {
    for (const c of creators) {
      const d = defaultDoc(c);
      expect(() => parseDoc(d)).not.toThrow();
      tanpaTumpuk(d);
    }
  });

  it("profil contoh lolos validasi, tidak bertumpuk, dan hanya memakai barang yang dimiliki", () => {
    for (const h of ["raka", "dita", "sekar", "bima", "nadia"]) {
      const c = creators.find((x) => x.handle === h)!;
      const d = seedDoc(c, karyaBy(h), karya)!;
      expect(d, h).toBeTruthy();
      expect(() => parseDoc(d)).not.toThrow();
      tanpaTumpuk(d);
      const punya = new Set((SEED_MILIK[h] ?? []).map((m) => m.id));
      for (const id of barangDipakai(d)) expect(punya.has(id), `${h}: ${id}`).toBe(true);
    }
  });

  it("setiap gaya siap pakai menghasilkan tema yang sah", () => {
    for (const id of Object.keys(PRESETS)) expect(() => parseDoc({ v: 1, tema: temaDari(id), blok: [buatBlok("teks", { x: 0, y: 0 })], rumah: {} })).not.toThrow();
  });

  it("menolak warna yang bukan hex, teks kepanjangan, dan URL berbahaya", () => {
    const base = defaultDoc(creators[1]);
    expect(() => parseDoc({ ...base, tema: { ...base.tema, warna: { ...base.tema.warna, bg: "red;background:url(x)" } } })).toThrow();
    expect(() => parseDoc({ ...base, blok: [buatBlok("teks", { x: 0, y: 0 }, { isi: "x".repeat(1300) })] })).toThrow();
    expect(() => parseDoc({ ...base, blok: [buatBlok("pemutar", { x: 0, y: 0 }, { url: "javascript:alert(1)" })] })).toThrow();
    expect(() => parseDoc({ ...base, blok: [{ ...buatBlok("teks", { x: 0, y: 0 }), jenis: "skrip" }] })).toThrow();
  });

  it("tiru: gaya & susunan ikut, isi pribadi dan barang yang tidak dimiliki tidak", () => {
    const raka = creators.find((x) => x.handle === "raka")!;
    const src = seedDoc(raka, karyaBy("raka"), karya)!;
    const out = tiru(src, "raka", () => false);
    expect(out.tiruDari).toBe("raka");
    expect(out.blok.map((b) => [b.jenis, b.x, b.y, b.w, b.h])).toEqual(src.blok.map((b) => [b.jenis, b.x, b.y, b.w, b.h]));
    expect(out.tema.warna).toEqual(src.tema.warna);
    expect(out.tema.bingkai).toBeNull();
    expect(out.tema.efekNama).toBe("tanpa");
    for (const b of out.blok) {
      if (b.jenis === "favorit" || b.jenis === "kurasi" || b.jenis === "etalase") expect(b.isi.ids).toEqual([]);
      if (b.jenis === "pengaruh") expect(b.isi.items).toEqual([]);
      if (b.jenis === "hiasan") expect(b.isi.bentuk.startsWith("stiker-")).toBe(false);
    }
    expect(barangDipakai(out)).toEqual([]);
    expect(() => parseDoc(out)).not.toThrow();
  });
});
