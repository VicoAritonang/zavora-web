"use client";

import { create } from "zustand";
import type { Jam } from "@/lib/core/types";
import type { Skin } from "../themes";

/** Tema yang sedang terpasang, untuk komponen kecil di luar DuniaTrend (logo, bilah atas, profil). */
export interface DuniaAktif {
  jam: Jam;
  skin: Skin;
}

interface KeadaanDunia {
  aktif: DuniaAktif | null;
  panel: boolean;
  setPanel: (v: boolean) => void;
}

export const useDuniaAktif = create<KeadaanDunia>()((set) => ({
  aktif: null,
  panel: false,
  setPanel: (panel) => set({ panel }),
}));
