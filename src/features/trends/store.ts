"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * Pilihan tampilan Trend per penonton: nuansa tiap Trend dan intensitas efek.
 * Disimpan di perangkat; dibaca setelah hidrasi agar HTML server tetap sama.
 */

export type Intensity = 0 | 1 | 2 | 3;

/** Tema Trend untuk seluruh aplikasi (lihat dunia/). slug null = belum memilih: ikut Trend yang terakhir diikuti. */
export interface PrefDunia {
  aktif: boolean;
  slug: string | null;
}

interface TrendPrefs {
  skins: Record<string, string>;
  intensity: Intensity;
  dunia: PrefDunia;
  setDunia: (d: Partial<PrefDunia>) => void;
  setSkin: (slug: string, id: string) => void;
  setIntensity: (n: Intensity) => void;
}

export const useTrendPrefs = create<TrendPrefs>()(
  persist(
    (set) => ({
      skins: {},
      intensity: 2,
      dunia: { aktif: true, slug: null },
      setDunia: (d) => set((s) => ({ dunia: { ...s.dunia, ...d } })),
      setSkin: (slug, id) => set((s) => ({ skins: { ...s.skins, [slug]: id } })),
      setIntensity: (intensity) => set({ intensity }),
    }),
    { name: "zavora-trend-prefs", storage: createJSONStorage(() => localStorage), skipHydration: true },
  ),
);

export function useHydrateTrendPrefs() {
  useEffect(() => {
    void useTrendPrefs.persist.rehydrate();
  }, []);
}

const WELCOMED = "zavora-trend-welcomed";

/** Animasi penyambut tampil sekali per Trend per sesi tab. */
export function shouldWelcome(slug: string) {
  try {
    const seen: string[] = JSON.parse(sessionStorage.getItem(WELCOMED) ?? "[]");
    if (seen.includes(slug)) return false;
    sessionStorage.setItem(WELCOMED, JSON.stringify([...seen, slug]));
  } catch {}
  return true;
}
