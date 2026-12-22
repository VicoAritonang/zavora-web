import { describe, expect, it } from "vitest";
import { ruang } from "@/lib/data/community";
import { DEMO_HANDLE } from "@/lib/data/creators";
import { GALAXY_THEMES } from "@/lib/galaksi/types";
import { alasanTolak, awalPekan, bintangHariIni, geserDariPlanet, hariWib, letakSpiral, rasiBerjalan, saranLetak, sinyalAktif, targetPekan, tawaranUntuk, terapkan, titikDunia, urutRasi } from "./aturan";
import { BENTUK } from "./bentuk";
import { AksiInput, LangitInput } from "./schema";
import { seedLangit, seedSemuaLangit } from "./seed";
import type { Aksi, Langit } from "./types";

const NOW = Date.parse("2026-12-22T05:00:00Z");
const kosong = (): Langit => ({ ...seedLangit("lofi-jogja", NOW, true)!, bintang: [] });
const nyala = (d: Partial<Extract<Aksi, { aksi: "nyala" }>> = {}): Aksi => ({ aksi: "nyala", jenis: "kabar", kalimat: "halo", x: 400, y: 300, warna: 2, ...d });
const id = (n: number, a = "b") => `${a}_${"a".repeat(11)}${"abcdefghij"[n]}`;
const orang = (handle: string, host = false, now = NOW) => ({ handle, host, now });

describe("waktu", () => {
  it("hari dan pekan mengikuti WIB, bukan UTC", () => {
    expect(hariWib("2026-12-21T16:59:59Z")).toBe("2026-12-21");
    expect(hariWib("2026-12-21T17:00:00Z")).toBe("2026-12-22");
    expect(new Date(awalPekan(NOW)).toISOString()).toBe("2026-12-20T17:00:00.000Z"); // Senin 21 Des 00.00 WIB
    expect(awalPekan(Date.parse("2026-12-20T16:59:00Z"))).toBe(Date.parse("2026-12-13T17:00:00Z"));
  });
  it("target selalu terjangkau dan sedikit di atas pekan lalu", () => {
    expect(targetPekan(0)).toBe(7);
    expect(targetPekan(100)).toBe(115);
  });
});

describe("bintang harian", () => {
  it("satu orang satu bintang per hari, besok boleh lagi", () => {
    const l = terapkan(kosong(), nyala(), orang("ani"), id(1));
    expect(bintangHariIni(l, "ani", NOW)?.kalimat).toBe("halo");
    expect(alasanTolak(l, nyala(), orang("ani"))).toMatch(/sudah menyala/);
    expect(alasanTolak(l, nyala(), orang("budi"))).toBeNull();
    expect(alasanTolak(l, nyala(), orang("ani", false, NOW + 86_400_000))).toBeNull();
    expect(l.pekan.cahaya).toBe(1);
  });
  it("tidak pernah menutupi planet atau keluar dari langit", () => {
    for (const [x, y] of [[0, 0], [10, -20], [1000, 1000], [-150, 90]]) expect(Math.hypot(...(Object.values(geserDariPlanet(x, y)) as [number, number]))).toBeGreaterThanOrEqual(209);
  });
  it("menyinari orang lain saja; pemadaman hanya pemilik atau host", () => {
    const l = terapkan(kosong(), nyala(), orang("ani"), id(1));
    const s: Aksi = { aksi: "sinar", bintang: id(1), on: true };
    expect(alasanTolak(l, s, orang("ani"))).toBeTruthy();
    expect(alasanTolak(l, s, orang("budi"))).toBeNull();
    expect(terapkan(l, s, orang("budi"), "").bintang[0].sinar).toBe(1);
    const p: Aksi = { aksi: "padam", bintang: id(1) };
    expect(alasanTolak(l, p, orang("budi"))).toBeTruthy();
    expect(alasanTolak(l, p, orang("budi", true))).toBeNull();
    expect(alasanTolak(l, { aksi: "padam", bintang: id(9) }, orang("ani"))).toMatch(/sudah tidak ada/);
  });
  it("sinyal berhenti berdenyut setelah tiga hari atau saat terjawab", () => {
    let l = terapkan(kosong(), nyala({ jenis: "sinyal", kalimat: "butuh teman mixing" }), orang("ani"), id(1));
    expect(sinyalAktif(l.bintang[0], NOW)).toBe(true);
    expect(sinyalAktif(l.bintang[0], NOW + 3 * 86_400_000)).toBe(false);
    l = terapkan(l, { aksi: "sinar", bintang: id(1), on: true, bantu: true }, orang("budi"), "");
    expect(l.bintang[0].bantu).toEqual(["budi"]);
    expect(tawaranUntuk([l], "ani", NOW)).toHaveLength(1);
    expect(tawaranUntuk([l], "budi", NOW)).toHaveLength(0);
    expect(tawaranUntuk([l], undefined, NOW)).toHaveLength(0);
    expect(alasanTolak(l, { aksi: "terjawab", bintang: id(1) }, orang("budi", true))).toBeTruthy();
    l = terapkan(l, { aksi: "terjawab", bintang: id(1) }, orang("ani"), "");
    expect(sinyalAktif(l.bintang[0], NOW)).toBe(false);
    expect(tawaranUntuk([l], "ani", NOW)).toHaveLength(0);
  });
  it("karya yang terbit menyala sendiri dan tidak menghabiskan jatah hari ini", () => {
    const l = kosong();
    l.bintang = [{ id: "k:x", handle: "ani", dibuat: new Date(NOW).toISOString(), hari: hariWib(NOW), jenis: "karya", kalimat: "Karya", karya: "x", x: 400, y: 0, warna: 0, sinar: 0, bantu: [], otomatis: true }];
    expect(alasanTolak(l, nyala(), orang("ani"))).toBeNull();
    expect(alasanTolak(l, { aksi: "padam", bintang: "k:x" }, orang("ani", true))).toBeTruthy();
  });
});

describe("rasi estafet", () => {
  const buka: Aksi = { aksi: "rasi-buka", bentuk: "layang", judul: "Uji", ajakan: "" };
  it("bergiliran, berurutan, dan selesai di titik terakhir", () => {
    let l = terapkan(kosong(), buka, orang("ani"), id(1, "r"));
    expect(alasanTolak(l, buka, orang("budi"))).toMatch(/Masih ada rasi/);
    const isi = (urut: number): Aksi => ({ aksi: "rasi-isi", rasi: id(1, "r"), urut, kalimat: `t${urut}` });
    for (let i = 0; i < 7; i++) {
      const siapa = i % 2 ? "budi" : "ani";
      expect(alasanTolak(l, isi(i), orang(siapa))).toBeNull();
      l = terapkan(l, isi(i), orang(siapa), "");
      if (i < 6) {
        expect(alasanTolak(l, isi(i + 1), orang(siapa))).toMatch(/Titik terakhir milikmu/);
        expect(alasanTolak(l, isi(i), orang("cici"))).toMatch(/baru saja diisi/);
      }
    }
    expect(rasiBerjalan(l)).toBeUndefined();
    expect(alasanTolak(l, isi(7), orang("cici"))).toMatch(/sudah selesai/);
    expect(alasanTolak(l, buka, orang("budi"))).toBeNull();
  });
  it("setiap bentuk sah: 3 sampai 16 titik, garisnya menunjuk titik yang ada, paling banyak satu titik lepas (mata)", () => {
    for (const [nama, b] of Object.entries(BENTUK)) {
      expect(b.titik.length, nama).toBeGreaterThanOrEqual(3);
      expect(b.titik.length, nama).toBeLessThanOrEqual(16);
      const kena = new Set(b.garis.flat());
      expect(b.titik.filter((_, i) => !kena.has(i)).length, nama).toBeLessThanOrEqual(1);
      for (const i of kena) expect(b.titik[i], nama).toBeDefined();
    }
  });
});

describe("tata letak", () => {
  it("bintang menyisakan tempat untuk rasi, dan letaknya tetap", () => {
    const [r] = seedLangit("lofi-jogja", NOW)!.rasi;
    for (let i = 0; i < 300; i++) {
      const p = letakSpiral(i * 7919);
      expect(p).toEqual(letakSpiral(i * 7919));
      expect(Math.max(Math.abs(p.x), Math.abs(p.y))).toBeLessThanOrEqual(1000);
      expect(Math.min(...titikDunia(r, 0).map((t) => Math.hypot(t.x - p.x, t.y - p.y)))).toBeGreaterThan(20);
    }
  });
  it("saran tempat menjauhi bintang yang sudah ada", () => {
    const l = seedLangit("lofi-jogja", NOW)!;
    const p = saranLetak(l, 5);
    expect(Math.min(...l.bintang.map((b) => Math.hypot(b.x - p.x, b.y - p.y)))).toBeGreaterThan(40);
  });
  it("rasi lama tidak berpindah saat rasi baru dibuka", () => {
    const l = seedLangit("lofi-jogja", NOW)!;
    const lama = l.rasi.map((r) => ({ ...r, selesai: r.selesai ?? new Date(NOW).toISOString() }));
    const baru = terapkan({ ...l, rasi: lama }, { aksi: "rasi-buka", bentuk: "ikan", judul: "Baru", ajakan: "" }, orang("ani"), id(3, "r"));
    expect(urutRasi(baru.rasi).slice(0, lama.length).map((r) => r.id)).toEqual(urutRasi(lama).map((r) => r.id));
  });
});

describe("langit contoh", () => {
  it("setiap Ruang punya langit yang sah dan bisa ditata", () => {
    const semua = seedSemuaLangit(NOW);
    expect(semua).toHaveLength(ruang.length);
    for (const l of semua) {
      expect(GALAXY_THEMES).toContain(l.tema);
      expect(LangitInput.safeParse({ nama: l.nama, kalimat: l.kalimat, tema: l.tema, look: l.look, sematan: l.sematan }).success, l.ruang).toBe(true);
      expect(new Set(l.bintang.map((b) => b.id)).size).toBe(l.bintang.length);
      expect(l.bintang.some((b) => b.handle === DEMO_HANDLE && !b.otomatis)).toBe(false);
      for (const b of l.bintang.filter((x) => !x.otomatis)) expect(b.id).toMatch(/^b_[a-z2-7]{12}$/);
    }
  });
  it("mode live tanpa data tidak pernah menampilkan kegiatan karangan", () => {
    for (const l of seedSemuaLangit(NOW, true)) {
      expect(l.bintang.every((b) => b.otomatis)).toBe(true);
      expect(l.rasi).toHaveLength(0);
      expect(l.pekan.cahaya).toBe(0);
    }
  });
});

describe("validasi masukan", () => {
  it("menolak koordinat, warna, bentuk, dan id yang tidak sah", () => {
    expect(AksiInput.safeParse(nyala()).success).toBe(true);
    for (const a of [nyala({ x: 1001 }), nyala({ warna: 12 }), nyala({ kalimat: "x".repeat(141) }), { aksi: "rasi-buka", bentuk: "naga", judul: "a", ajakan: "" }, { aksi: "padam", bintang: "k:karya" }, { aksi: "hapus-semua" }]) expect(AksiInput.safeParse(a).success).toBe(false);
  });
});
