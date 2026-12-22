import { describe, expect, it } from "vitest";
import { SEED_MILIK } from "@/features/toko/katalog";
import { creators } from "@/lib/data/creators";
import { karya, karyaBy } from "@/lib/data/karya";
import { overlaps, tutupCelah } from "./grid";
import { bacaAngka, hariDi, jamDi, ribuan, segel } from "./kreator";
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

  it("dokumen lama: Sidik Rasa menjadi Kartu Kreator di tempat yang sama, tanpa bertumpuk", () => {
    const base = defaultDoc(creators[0]);
    const lama = {
      ...base,
      blok: [
        { id: "identitas", jenis: "identitas", x: 0, y: 0, w: 9, h: 9, gaya: {}, isi: { varian: "poster" } },
        { id: "sidik", jenis: "sidik", x: 9, y: 0, w: 3, h: 4, gaya: { judul: "Rasa" }, isi: { label: true } },
        { id: "teks", jenis: "teks", x: 9, y: 4, w: 3, h: 4, gaya: {}, isi: { isi: "hai", ukuran: "kecil", gaya: "biasa" } },
        { id: "sidik2", jenis: "sidik", x: 0, y: 20, w: 5, h: 9, gaya: {}, isi: { label: true } },
      ],
    };
    const d = parseDoc(lama);
    expect(d.blok.map((b) => b.jenis).sort()).toEqual(["identitas", "kartunama", "teks"]);
    expect(d.blok.find((b) => b.jenis === "kartunama")).toMatchObject({ id: "sidik", x: 9, y: 0, w: 3 });
    tanpaTumpuk(d);
    expect(parseDoc(d)).toEqual(d);
  });

  it("tiru tidak membawa proyek, jawaban, tautan, atau catatan milik sumbernya", () => {
    const base = defaultDoc(creators[0]);
    const src: ProfilDoc = {
      ...base,
      blok: [
        buatBlok("kartunama", { x: 0, y: 0 }, { peran: "RAHASIA", keahlian: ["RAHASIA"], catatan: "RAHASIA", bahan: "emas" }),
        buatBlok("proyek", { x: 0, y: 9 }, { tampilan: "daftar", items: [{ judul: "RAHASIA", ringkas: "", peran: "", tahun: "", alat: [], url: "https://contoh.id/RAHASIA", warna: "#112233", motif: "graf" }] }),
        buatBlok("buka", { x: 0, y: 18 }, { untuk: ["RAHASIA"], catatan: "RAHASIA", url: "https://contoh.id/RAHASIA" }),
        buatBlok("angka", { x: 5, y: 18 }, { items: [{ nilai: "1", label: "RAHASIA" }] }),
        buatBlok("alat", { x: 0, y: 24 }, { items: ["RAHASIA"], tampilan: "awan" }),
        buatBlok("tanya", { x: 0, y: 28 }, { items: [{ t: "RAHASIA", j: "RAHASIA" }] }),
        buatBlok("waktu", { x: 5, y: 28 }, { kota: "RAHASIA", catatan: "RAHASIA" }),
      ],
    };
    const out = tiru(src, "raka", () => false);
    expect(JSON.stringify(out)).not.toContain("RAHASIA");
    expect(out.blok[0].isi).toMatchObject({ bahan: "emas" });
    expect(out.blok[1].isi).toMatchObject({ tampilan: "daftar" });
    expect(() => parseDoc(out)).not.toThrow();
  });
});

describe("perhitungan blok kreator", () => {
  it("angka: ribuan bertitik dihitung, pecahan dan teks dibiarkan", () => {
    expect(bacaAngka("2.022")).toEqual({ awal: "", angka: 2022, akhir: "" });
    expect(bacaAngka("298 jam")).toEqual({ awal: "", angka: 298, akhir: " jam" });
    expect(bacaAngka("+120 karya")).toEqual({ awal: "+", angka: 120, akhir: " karya" });
    for (const x of ["0,4 ms", "1/26", "99,95%", "banyak", "3.14"]) expect(bacaAngka(x), x).toBeNull();
    expect(ribuan(1234567)).toBe("1.234.567");
  });

  it("jam mengikuti zona, bukan perangkat", () => {
    const d = new Date("2026-12-22T17:30:00Z");
    expect(jamDi(d, "Asia/Jakarta")).toEqual({ jam: 0, menit: 30 });
    expect(jamDi(d, "Asia/Jayapura")).toEqual({ jam: 2, menit: 30 });
    expect(hariDi(d, "Asia/Jakarta")).toContain("23");
  });

  it("segel: tetap untuk @ yang sama, berbeda untuk yang lain, dan di dalam bidang", () => {
    expect(segel(7)).toEqual(segel(7));
    expect(segel(7)).not.toEqual(segel(8));
    for (let s = 1; s < 60; s++) for (const n of segel(s).join(" ").match(/-?\d+\.\d/g)!) expect(Math.abs(Number(n))).toBeLessThanOrEqual(100);
  });

  it("menutup celah hanya untuk baris yang kosong karena blok disembunyikan", () => {
    const a = buatBlok("teks", { x: 0, y: 0, w: 6, h: 3 }, {}, {}, "a");
    const b = buatBlok("proyek", { x: 0, y: 3, w: 12, h: 7 }, {}, {}, "b");
    const c = buatBlok("teks", { x: 0, y: 12, w: 6, h: 3 }, {}, {}, "c");
    expect(tutupCelah([a, b, c], [a, c]).map((x) => x.y)).toEqual([0, 5]);
    expect(tutupCelah([a, b], [a, b]).map((x) => x.y)).toEqual([0, 3]);
  });
});
