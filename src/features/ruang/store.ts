"use client";

import { useEffect, useMemo } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { findRuang } from "@/lib/data/community";
import { defaultIdentitas, type Identitas } from "./identitas";

/**
 * Identitas yang diatur host tiap Ruang. Di produksi: kolom `identitas` (jsonb)
 * di tabel `ruang`, hanya bisa diubah host. Di showcase tersimpan di perangkat.
 */
interface IdentitasState {
  custom: Record<string, Partial<Identitas>>;
  set: (slug: string, patch: Partial<Identitas>) => void;
  reset: (slug: string) => void;
}

export const useIdentitasStore = create<IdentitasState>()(
  persist(
    (set) => ({
      custom: {},
      set: (slug, patch) => set((s) => ({ custom: { ...s.custom, [slug]: { ...s.custom[slug], ...patch } } })),
      reset: (slug) =>
        set((s) => {
          const next = { ...s.custom };
          delete next[slug];
          return { custom: next };
        }),
    }),
    { name: "zavora-identitas-ruang", storage: createJSONStorage(() => localStorage), skipHydration: true },
  ),
);

export function useHydrateIdentitas() {
  useEffect(() => {
    void useIdentitasStore.persist.rehydrate();
  }, []);
}

/** Identitas efektif: bawaan Ruang ditimpa pilihan host. */
export function useIdentitas(slug: string): Identitas {
  const custom = useIdentitasStore((s) => s.custom[slug]);
  return useMemo(() => {
    const base = defaultIdentitas(findRuang(slug)!);
    return custom ? { ...base, ...custom, bendera: { ...base.bendera, ...custom.bendera } } : base;
  }, [slug, custom]);
}
