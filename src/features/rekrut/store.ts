"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Crew } from "@/lib/core/types";

/**
 * Rekrutmen Crew: kartu kreator yang kamu kirim, keputusan yang kamu ambil
 * sebagai ketua, dan Crew yang kamu kumpulkan sendiri. Di produksi: tabel
 * `kartu` + `crew` dengan kanal realtime per Crew. Di showcase tersimpan di
 * perangkat dan balasan ketua lain disimulasikan dari waktu kirim.
 */

export interface Alamat {
  kota: string;
  kanal: string;
  jam: string;
}

export interface SentCard {
  /** slug Crew atau id Peluang */
  crew: string;
  crewTitle: string;
  role: string;
  pitch: string;
  karya: string[];
  alamat: Alamat;
  at: number;
}

export type Keputusan = "terima" | "nanti" | "tolak";

interface RekrutState {
  sent: Record<string, SentCard>;
  decisions: Record<string, Record<string, Keputusan>>;
  mine: (Crew & { createdAt: number })[];
  alamat: Alamat;
  send: (card: Omit<SentCard, "at">) => void;
  decide: (crew: string, applicant: string, d: Keputusan | null) => void;
  create: (crew: Crew) => void;
  setAlamat: (a: Alamat) => void;
}

export const cardKey = (crew: string, role: string) => `${crew}:${role}`;

export const useRekrut = create<RekrutState>()(
  persist(
    (set) => ({
      sent: {},
      decisions: {},
      mine: [],
      alamat: { kota: "Jakarta", kanal: "DM Zavora", jam: "3 jam/minggu" },
      send: (card) => set((s) => ({ sent: { ...s.sent, [cardKey(card.crew, card.role)]: { ...card, at: Date.now() } }, alamat: card.alamat })),
      decide: (crew, applicant, d) =>
        set((s) => {
          const cur = { ...(s.decisions[crew] ?? {}) };
          if (d) cur[applicant] = d;
          else delete cur[applicant];
          return { decisions: { ...s.decisions, [crew]: cur } };
        }),
      create: (crew) => set((s) => ({ mine: [{ ...crew, createdAt: Date.now() }, ...s.mine].slice(0, 6) })),
      setAlamat: (alamat) => set({ alamat }),
    }),
    { name: "zavora-rekrut", storage: createJSONStorage(() => localStorage), skipHydration: true },
  ),
);

export function useHydrateRekrut() {
  useEffect(() => {
    void useRekrut.persist.rehydrate();
  }, []);
}

/** Perjalanan kartu yang kamu kirim. Showcase: ketua membaca lalu menerima dalam hitungan detik. */
export type CardStage = "meja" | "dibaca" | "diterima";
export const READ_AFTER = 6_000;
export const ACCEPT_AFTER = 16_000;

export function stageOf(card: SentCard, now: number): CardStage {
  const t = now - card.at;
  return t >= ACCEPT_AFTER ? "diterima" : t >= READ_AFTER ? "dibaca" : "meja";
}

/** Jam yang berdetak tiap detik selama ada kartu yang masih berjalan. */
export function useTicker(active: boolean, ms = 1000) {
  useEffect(() => {
    if (!active) return;
    const t = window.setInterval(() => useClock.setState({ now: Date.now() }), ms);
    useClock.setState({ now: Date.now() });
    return () => window.clearInterval(t);
  }, [active, ms]);
  return useClock((s) => s.now);
}

export const useClock = create<{ now: number }>(() => ({ now: 0 }));
