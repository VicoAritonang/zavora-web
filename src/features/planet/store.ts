"use client";

import { useEffect, useMemo } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { firstFreeSlot } from "@/lib/galaksi/layout";
import type { PlanetData } from "@/lib/galaksi/types";
import { useSession } from "@/lib/stores/session";

/**
 * Mode demo: planet yang didirikan/diubah dan pilihan tampil sebagai
 * asteroid disimpan di perangkat, lalu digabung ke data galaksi saat
 * dirender. Mode live tidak memakai store ini (sumbernya API).
 */

const key = (ruang: string, galaxy: string) => `${ruang}/${galaxy}`;

interface DemoPlanets {
  planets: Record<string, PlanetData>;
  /** planet seed yang "dihapus" di perangkat ini */
  removed: string[];
  /** Ruang tempat akun demo memilih tidak tampil sebagai asteroid */
  hidden: string[];
  put: (p: PlanetData) => void;
  remove: (ruang: string, galaxy: string) => void;
  setVisible: (ruang: string, visible: boolean) => void;
}

export const useDemoPlanets = create<DemoPlanets>()(
  persist(
    (set) => ({
      planets: {},
      removed: [],
      hidden: [],
      put: (p) => set((s) => ({ planets: { ...s.planets, [key(p.ruang, p.galaxy)]: p }, removed: s.removed.filter((k) => k !== key(p.ruang, p.galaxy)) })),
      remove: (ruang, galaxy) =>
        set((s) => {
          const planets = { ...s.planets };
          delete planets[key(ruang, galaxy)];
          return { planets, removed: [...new Set([...s.removed, key(ruang, galaxy)])] };
        }),
      setVisible: (ruang, visible) => set((s) => ({ hidden: visible ? s.hidden.filter((r) => r !== ruang) : [...new Set([...s.hidden, ruang])] })),
    }),
    { name: "zavora-planet", storage: createJSONStorage(() => localStorage), skipHydration: true },
  ),
);

export function useHydrateDemoPlanets() {
  useEffect(() => {
    void useDemoPlanets.persist.rehydrate();
  }, []);
}

/** Gabungkan planet server dengan perubahan demo; slot baru mengikuti aturan server. */
export function mergeDemo(server: PlanetData[], galaxy: string | null, demo: Pick<DemoPlanets, "planets" | "removed">, maxPlanets = 24): PlanetData[] {
  const kept = server.filter((p) => !demo.removed.includes(key(p.ruang, p.galaxy)));
  const out = kept.map((p) => demo.planets[key(p.ruang, p.galaxy)] ?? p);
  for (const p of Object.values(demo.planets)) {
    if (galaxy && p.galaxy !== galaxy) continue;
    if (out.some((x) => x.ruang === p.ruang && x.galaxy === p.galaxy)) continue;
    const taken = out.filter((x) => x.galaxy === p.galaxy).map((x) => x.slot);
    out.push(taken.includes(p.slot) ? { ...p, slot: firstFreeSlot(taken, maxPlanets) } : p);
  }
  return out;
}

/** Planet sebuah galaksi seperti yang dilihat penonton ini (live: server apa adanya). */
export function usePlanetsView(server: PlanetData[], galaxy: string, maxPlanets: number) {
  useHydrateDemoPlanets();
  const demoMode = useSession((s) => s.mode !== "live");
  const planets = useDemoPlanets((s) => s.planets);
  const removed = useDemoPlanets((s) => s.removed);
  return useMemo(() => (demoMode ? mergeDemo(server, galaxy, { planets, removed }, maxPlanets).filter((p) => p.status === "live") : server), [demoMode, server, galaxy, planets, removed, maxPlanets]);
}
