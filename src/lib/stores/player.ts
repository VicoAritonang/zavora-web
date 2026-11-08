"use client";

import { create } from "zustand";
import { getSynth, type Stem } from "@/lib/audio/synth";
import type { Karya } from "@/lib/core/types";

/** Pemutar audio global: satu sumber aktif, bertahan saat navigasi (plan/07 §3). */
interface PlayerState {
  current: Karya | null;
  playing: boolean;
  position: number;
  muted: Stem[];
  play: (k: Karya, from?: number) => void;
  toggle: (k?: Karya) => void;
  seek: (sec: number) => void;
  stop: () => void;
  toggleStem: (s: Stem) => void;
}

let ticker: number | null = null;

export const usePlayer = create<PlayerState>((set, get) => {
  const startTicker = () => {
    if (ticker) return;
    ticker = window.setInterval(() => {
      const s = getSynth();
      set({ position: s.position, playing: s.playing });
      if (!s.playing && ticker) {
        window.clearInterval(ticker);
        ticker = null;
      }
    }, 100);
  };

  return {
    current: null,
    playing: false,
    position: 0,
    muted: [],
    play: (k, from = 0) => {
      if (!k.audio) return;
      const s = getSynth();
      s.onEnd = () => set({ playing: false, position: 0 });
      s.play(k.audio, k.art.seed, from);
      for (const st of ["Drum", "Bass", "Keys", "Vokal"] as Stem[]) s.setStem(st, true);
      set({ current: k, playing: true, position: from, muted: [] });
      startTicker();
    },
    toggle: (k) => {
      const { current, playing, position } = get();
      const target = k ?? current;
      if (!target) return;
      if (current?.id !== target.id) return get().play(target);
      if (playing) {
        getSynth().pause();
        set({ playing: false });
      } else get().play(target, position >= (target.audio?.durationSec ?? 0) ? 0 : position);
    },
    seek: (sec) => {
      getSynth().seek(sec);
      set({ position: sec });
    },
    stop: () => {
      getSynth().pause();
      set({ playing: false, current: null, position: 0 });
    },
    toggleStem: (st) => {
      const muted = get().muted.includes(st) ? get().muted.filter((x) => x !== st) : [...get().muted, st];
      getSynth().setStem(st, !muted.includes(st));
      set({ muted });
    },
  };
});
