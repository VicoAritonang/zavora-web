import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { BENDA } from "@/features/rumah/benda";
import { EFEK_NAMA, POLA } from "@/features/tata/types";
import { KATALOG, SEED_MILIK } from "./katalog";

const sql = readFileSync(resolve(__dirname, "../../../db/migrations/003_tata_profil_toko.sql"), "utf8");
const rows = [...sql.matchAll(/\('([a-z]+-[a-z0-9-]+)', '([a-z]+)', '([a-z]+)', (\d+), (null|\d+)\)/g)].map((m) => ({ id: m[1], jenis: m[2], kelangkaan: m[3], harga: Number(m[4]), stok: m[5] === "null" ? null : Number(m[5]) }));

describe("katalog toko", () => {
  it("sama persis dengan baris INSERT migrasi 003", () => {
    expect(rows).toHaveLength(KATALOG.length);
    for (const b of KATALOG) expect(rows.find((r) => r.id === b.id)).toEqual({ id: b.id, jenis: b.jenis, kelangkaan: b.kelangkaan, harga: b.harga, stok: b.stok });
  });

  it("setiap barang punya gambar di tempatnya", () => {
    for (const b of KATALOG) {
      if (b.jenis === "benda") expect(BENDA.some((x) => x.id === b.id), b.id).toBe(true);
      if (b.jenis === "latar") expect(Object.values(POLA).some((p) => p.toko === b.id), b.id).toBe(true);
      if (b.jenis === "efek") expect(Object.values(EFEK_NAMA).some((p) => p.toko === b.id), b.id).toBe(true);
    }
  });

  it("koleksi contoh hanya berisi barang katalog dengan serial dalam stok", () => {
    for (const list of Object.values(SEED_MILIK))
      for (const m of list) {
        const b = KATALOG.find((x) => x.id === m.id);
        expect(b, m.id).toBeTruthy();
        if (b?.stok) expect(m.serial).toBeLessThanOrEqual(b.stok);
      }
  });
});
