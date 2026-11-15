import { describe, expect, it } from "vitest";
import { jams } from "@/lib/data/community";
import { karya } from "@/lib/data/karya";
import { assignEntries, attractionOf, awardsOf, baseStats, leaderboard, rank } from "./trends";

describe("Trends bulanan", () => {
  it("jams[0] adalah Trend yang sedang berlangsung", () => {
    expect(jams[0].status).toBe("berlangsung");
    expect(jams.filter((j) => j.status === "berlangsung")).toHaveLength(1);
  });

  it("setiap karya masuk paling banyak satu Trend, dan Trend yang belum dibuka kosong", () => {
    const map = assignEntries(jams, karya);
    const ids = [...map.values()].flat().map((k) => k.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const j of jams) {
      if (j.status === "segera") expect(map.get(j.slug)).toEqual([]);
      else expect(map.get(j.slug)!.length).toBeGreaterThan(2);
    }
  });

  it("tautan eksplisit karya ke Trend dihormati", () => {
    const map = assignEntries(jams, karya);
    for (const k of karya.filter((x) => x.jam)) expect(map.get(k.jam!)!.some((e) => e.id === k.id)).toBe(true);
  });

  it("statistik deterministik", () => {
    expect(baseStats(jams[0], karya[0])).toEqual(baseStats(jams[0], karya[0]));
  });

  it("klasemen urut skor menurun, juara pertama bernilai ≤ 1000", () => {
    const board = leaderboard(jams[0]);
    expect(board[0].rank).toBe(1);
    expect(board[0].score).toBeLessThanOrEqual(1000);
    for (let i = 1; i < board.length; i++) expect(board[i - 1].score).toBeGreaterThanOrEqual(board[i].score);
  });

  it("suka tambahan bisa menaikkan peringkat", () => {
    const board = leaderboard(jams[0]);
    const last = board[board.length - 1].karya.id;
    const boosted = leaderboard(jams[0], (k) => (k.id === last ? { likes: 5000 } : {}));
    expect(boosted.find((r) => r.karya.id === last)!.rank).toBeLessThan(board.length);
  });

  it("daya tarik memberi bobot besar pada simpan & bagikan", () => {
    expect(attractionOf({ likes: 0, views: 0, saves: 1, shares: 0 })).toBe(4);
    expect(attractionOf({ likes: 0, views: 0, saves: 0, shares: 1 })).toBe(6);
  });

  it("penghargaan: 3 piala + pilihan komunitas + paling memikat", () => {
    const board = leaderboard(jams[1]);
    const awards = [...awardsOf(board).values()].flat();
    expect(awards).toEqual(expect.arrayContaining(["juara-1", "juara-2", "juara-3", "pilihan-komunitas", "paling-memikat"]));
    expect(rank([])).toEqual([]);
  });
});
