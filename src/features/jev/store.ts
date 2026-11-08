"use client";

import { create } from "zustand";
import { useEffect } from "react";
import type { BukuStep, DuniaStep, JevContext, Plan } from "./actions";

/** Handler konteks: TypeScript menolak bila satu aksi belum ditangani. */
export type DuniaHandlers = { [K in DuniaStep["action"]]: (s: Extract<DuniaStep, { action: K }>) => Promise<void> | void };
export type BukuHandlers = { [K in BukuStep["action"]]: (s: Extract<BukuStep, { action: K }>) => Promise<void> | void };

export type ContextHandlers = { dunia?: DuniaHandlers; buku?: BukuHandlers };

export interface TrailItem {
  id: number;
  label: string;
  detail: string;
  undo?: () => void;
}

interface JevState {
  open: boolean;
  status: "idle" | "listening" | "thinking" | "acting" | "done";
  say: string | null;
  suggestions: Plan["suggestions"];
  trail: TrailItem[];
  context: JevContext | null;
  handlers: ContextHandlers;
  moodTarget: { x: number; y: number; n: number } | null;
  galaxyTarget: { mood?: string; karyaId?: string; n: number } | null;
  draft: { title: string; roles: string[] } | null;
  walk: { ids: string[]; secondsEach: number } | null;
  exploreFx: number;
  spotlight: { elementId: string; caption: string } | null;
  setOpen: (o: boolean) => void;
  set: (p: Partial<JevState>) => void;
  pushTrail: (t: Omit<TrailItem, "id">) => void;
  clearTrail: () => void;
}

let tid = 1;

export const useJev = create<JevState>((set) => ({
  open: false,
  status: "idle",
  say: null,
  suggestions: [],
  trail: [],
  context: null,
  handlers: {},
  moodTarget: null,
  galaxyTarget: null,
  draft: null,
  walk: null,
  exploreFx: 0,
  spotlight: null,
  setOpen: (open) => set({ open }),
  set: (p) => set(p),
  pushTrail: (t) => set((s) => ({ trail: [...s.trail.slice(-5), { ...t, id: tid++ }] })),
  clearTrail: () => set({ trail: [] }),
}));

/** Halaman mendaftarkan konteks dinamisnya (manifest rumah, bab buku). */
export function useJevContext(ctx: JevContext | null, handlers: ContextHandlers) {
  const key = ctx ? JSON.stringify(ctx) : "";
  useEffect(() => {
    useJev.setState({ context: ctx, handlers });
    return () => useJev.setState({ context: null, handlers: {} });
    // handlers sengaja dibaca terbaru lewat ref di pemanggil
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
}
