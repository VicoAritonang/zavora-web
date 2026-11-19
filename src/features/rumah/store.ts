"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { RumahConfig } from "./config";

/**
 * Tatanan rumah milik sendiri dan catatan buku tamu yang ditinggalkan.
 * Di produksi: tabel `rumah` + `buku_tamu` di Supabase. Di showcase disimpan
 * di perangkat, dibaca setelah hidrasi agar HTML server tetap sama.
 */

export interface GuestNote {
  id: string;
  author: string;
  body: string;
  /** warna kertas */
  tone: number;
  at: number;
}

interface RumahState {
  mine: Partial<RumahConfig>;
  notes: Record<string, GuestNote[]>;
  set: (patch: Partial<RumahConfig>) => void;
  reset: () => void;
  addNote: (handle: string, note: Omit<GuestNote, "id" | "at">) => void;
}

export const useRumah = create<RumahState>()(
  persist(
    (set) => ({
      mine: {},
      notes: {},
      set: (patch) => set((s) => ({ mine: { ...s.mine, ...patch } })),
      reset: () => set({ mine: {} }),
      addNote: (handle, note) =>
        set((s) => ({ notes: { ...s.notes, [handle]: [{ ...note, id: `n-${Date.now()}`, at: Date.now() }, ...(s.notes[handle] ?? [])].slice(0, 12) } })),
    }),
    { name: "zavora-rumah", storage: createJSONStorage(() => localStorage), skipHydration: true },
  ),
);

export function useHydrateRumah() {
  useEffect(() => {
    void useRumah.persist.rehydrate();
  }, []);
}
