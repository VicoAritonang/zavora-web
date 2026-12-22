import { describe, expect, it } from "vitest";
import type { TrendVibe } from "@/lib/core/types";
import { jams } from "@/lib/data/community";
import { kontras } from "@/lib/theme/warna";
import { THEMES } from "../themes";
import { cssDunia, paletDunia } from "./palet";
import { cakupanDunia, pilihDunia } from "./pilih";

const semua = (Object.keys(THEMES) as TrendVibe[]).flatMap((v) => THEMES[v].skins.flatMap((s) => (["light", "dark"] as const).map((m) => ({ v, s, m, nama: `${v}/${s.id}/${m}` }))));

describe("palet Dunia Trend", () => {
  it.each(semua)("$nama terbaca (WCAG AA)", ({ v, s, m }) => {
    const p = paletDunia(v, s, m);
    for (const dasar of [p.bg, p.surface, p.sunken]) {
      expect(kontras(p.ink, dasar), "teks").toBeGreaterThanOrEqual(7);
      expect(kontras(p.muted, dasar), "teks redup").toBeGreaterThanOrEqual(4.5);
    }
    expect(kontras(p.accentFg, p.accent), "tombol").toBeGreaterThanOrEqual(4.5);
    expect(kontras(p.accentSoftFg, p.tint), "chip").toBeGreaterThanOrEqual(4.5);
    expect(kontras(p.accent, p.surface), "tautan").toBeGreaterThanOrEqual(4.5);
  });

  it("CSS hanya berlaku di bawah data-trend dan tidak bisa keluar dari <style>", () => {
    for (const { v, s } of semua) {
      const css = cssDunia(v, s);
      expect(css).toContain("html[data-trend]");
      expect(css).not.toMatch(/<|undefined|NaN/);
    }
  });
});

describe("Trend mana yang dipakai", () => {
  const jalan = jams.find((j) => j.status === "berlangsung")!;
  const usai = jams.find((j) => j.status === "selesai")!;
  const bebas = { aktif: true, slug: null };

  it("tamu, tanpa Trend, atau dimatikan: Zavora biasa", () => {
    expect(pilihDunia([jalan.slug], bebas, jams, false)).toBeNull();
    expect(pilihDunia([], bebas, jams, true)).toBeNull();
    expect(pilihDunia([jalan.slug], { aktif: false, slug: jalan.slug }, jams, true)).toBeNull();
  });

  it("yang berlangsung didahulukan, pilihan sendiri menang, yang dilepas tidak dipakai", () => {
    expect(pilihDunia([usai.slug, jalan.slug], bebas, jams, true)?.slug).toBe(jalan.slug);
    expect(pilihDunia([jalan.slug], { aktif: true, slug: usai.slug }, jams, true)?.slug).toBe(usai.slug);
    expect(pilihDunia([], { aktif: true, slug: jalan.slug }, jams, true)).toBeNull();
  });
});

it("cakupan: semua halaman kecuali Studio Hours", () => {
  for (const p of ["/", "/beranda", "/jam/jam-47-hujan", "/@raka", "/toko", "/galaksi", "/studio-hoursan"]) expect(cakupanDunia(p), p).toBe("penuh");
  for (const p of ["/imersif", "/galaksi/lo-fi-jogja", "/@raka/komisi"]) expect(cakupanDunia(p), p).toBe("efek");
  for (const p of ["/studio-hours", "/studio-hours/rumah"]) expect(cakupanDunia(p), p).toBe("tidak");
});
