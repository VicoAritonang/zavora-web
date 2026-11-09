"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { getSynth, type Stem } from "@/lib/audio/synth";
import { getKarya } from "@/lib/data/karya";
import type { Karya } from "@/lib/core/types";

/**
 * Pemutar audio global: satu sumber aktif, bertahan saat navigasi (plan/07 §3).
 * Ruang Dengar menambahkan antrean, lagu yang "ditemukan" saat scroll, dan
 * riwayat untuk tombol sebelumnya. Hanya id yang disimpan (localStorage).
 */
interface PlayerState {
  current: Karya | null;
  playing: boolean;
  muted: Stem[];
  queue: string[];
  discovered: { id: string; at: number }[];
  history: string[];
  panelOpen: boolean;
  /** id karya audio yang sedang ditarik (drag) dari mana pun di halaman */
  dragging: string | null;
  play: (k: Karya, from?: number) => void;
  toggle: (k?: Karya) => void;
  seek: (sec: number) => void;
  stop: () => void;
  toggleStem: (s: Stem) => void;
  setStem: (s: Stem, on: boolean) => void;
  enqueue: (id: string, where?: "next" | "end") => void;
  dequeue: (id: string) => void;
  reorder: (ids: string[]) => void;
  clearQueue: () => void;
  shuffle: () => void;
  next: () => void;
  prev: () => void;
  discover: (id: string) => void;
  setPanel: (open: boolean) => void;
  setDragging: (id: string | null) => void;
}

/**
 * Posisi lagu punya store sendiri: berubah beberapa kali per detik, sementara
 * usePlayer dipersist ke localStorage dan dibaca hampir semua kartu.
 */
export const usePlayerClock = create<{ position: number }>(() => ({ position: 0 }));
const setPosition = (position: number) => usePlayerClock.setState({ position });

let ticker: number | null = null;

const isAudio = (id: string) => !!getKarya(id)?.audio;

export const usePlayer = create<PlayerState>()(
  persist(
    (set, get) => {
      const startTicker = () => {
        if (ticker) return;
        ticker = window.setInterval(() => {
          const s = getSynth();
          setPosition(s.position);
          if (s.playing !== get().playing) set({ playing: s.playing });
          if (!s.playing && ticker) {
            window.clearInterval(ticker);
            ticker = null;
          }
        }, 250);
      };

      return {
        current: null,
        playing: false,
        muted: [],
        queue: [],
        discovered: [],
        history: [],
        panelOpen: false,
        dragging: null,
        play: (k, from = 0) => {
          if (!k.audio) return;
          const prev = get().current;
          const s = getSynth();
          // Lagu selesai → lanjut ke antrean (bukan diam).
          s.onEnd = () => {
            if (get().queue.length) get().next();
            else {
              set({ playing: false });
              setPosition(0);
            }
          };
          s.play(k.audio, k.art.seed, from);
          for (const st of ["Drum", "Bass", "Keys", "Vokal"] as Stem[]) s.setStem(st, true);
          setPosition(from);
          set((st) => ({
            current: k,
            playing: true,
            muted: [],
            queue: st.queue.filter((id) => id !== k.id),
            history: prev && prev.id !== k.id ? [...st.history.filter((id) => id !== prev.id), prev.id].slice(-12) : st.history,
          }));
          startTicker();
        },
        toggle: (k) => {
          const { current, playing } = get();
          const position = usePlayerClock.getState().position;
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
          setPosition(sec);
        },
        stop: () => {
          getSynth().pause();
          set({ playing: false, current: null });
          setPosition(0);
        },
        toggleStem: (st) => get().setStem(st, get().muted.includes(st)),
        setStem: (st, on) => {
          const muted = on ? get().muted.filter((x) => x !== st) : Array.from(new Set([...get().muted, st]));
          getSynth().setStem(st, on);
          set({ muted });
        },
        enqueue: (id, where = "end") => {
          if (!isAudio(id) || get().current?.id === id) return;
          const rest = get().queue.filter((x) => x !== id);
          set({ queue: where === "next" ? [id, ...rest] : [...rest, id] });
        },
        dequeue: (id) => set({ queue: get().queue.filter((x) => x !== id) }),
        reorder: (ids) => set({ queue: ids }),
        clearQueue: () => set({ queue: [] }),
        shuffle: () => {
          const q = [...get().queue];
          for (let i = q.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [q[i], q[j]] = [q[j], q[i]];
          }
          set({ queue: q });
        },
        next: () => {
          const [id, ...rest] = get().queue;
          const k = id ? getKarya(id) : undefined;
          if (!k) return;
          set({ queue: rest });
          get().play(k);
        },
        prev: () => {
          const { current, history } = get();
          const position = usePlayerClock.getState().position;
          // Seperti pemutar pada umumnya: lewat 3 detik → ulang dari awal.
          if (current && (position > 3 || !history.length)) return get().seek(0);
          const id = history[history.length - 1];
          const k = id ? getKarya(id) : undefined;
          if (!k) return;
          set({ history: history.slice(0, -1), queue: current ? [current.id, ...get().queue.filter((x) => x !== current.id)] : get().queue });
          get().play(k);
          set({ history: history.slice(0, -1) });
        },
        discover: (id) => {
          if (!isAudio(id)) return;
          const now = Date.now();
          set({ discovered: [{ id, at: now }, ...get().discovered.filter((d) => d.id !== id)].slice(0, 30) });
        },
        setPanel: (panelOpen) => set({ panelOpen }),
        setDragging: (dragging) => set({ dragging }),
      };
    },
    {
      name: "zavora-player",
      storage: createJSONStorage(() => localStorage),
      partialize: (s) => ({ queue: s.queue, discovered: s.discovered }),
    },
  ),
);
