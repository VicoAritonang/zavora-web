"use client";

import { useEffect } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * Daftar Sesi: pekerjaan yang ingin diselesaikan hari ini, diukur dalam sesi
 * fokus (bukan jam). Satu tugas aktif menjadi "sedang mengerjakan" yang terlihat
 * orang lain di Studio Hours; tiap sesi fokus yang tuntas menambah satu titik
 * ke tugas itu. Tugas yang belum selesai ikut terbawa ke hari berikutnya.
 */

export interface Todo {
  id: string;
  text: string;
  /** perkiraan jumlah sesi fokus */
  est: number;
  /** sesi fokus yang sudah dihabiskan */
  spent: number;
  finished: boolean;
  /** slug Crew/Ruang, atau kosong untuk pribadi */
  tag?: string;
  /** hari dibuat (YYYY-MM-DD), untuk label "dari kemarin" */
  day: string;
  finishedAt?: number;
}

interface TodoState {
  items: Todo[];
  activeId: string | null;
  /** hari terakhir daftar dirapikan */
  day: string;
  /** sesi terakhir yang dikreditkan, untuk menawarkan "tandai selesai?" */
  credited: { id: string; at: number } | null;
  dismissCredit: () => void;
  add: (text: string, est?: number, tag?: string) => string | null;
  toggle: (id: string) => void;
  setActive: (id: string | null) => void;
  remove: (id: string) => void;
  setEst: (id: string, est: number) => void;
  reorder: (ids: string[]) => void;
  /** tambahkan satu sesi ke tugas aktif (dipanggil saat sesi fokus tuntas) */
  credit: () => Todo | null;
  clearFinished: () => void;
}

export const MAX_EST = 8;
export const today = () => new Date().toLocaleDateString("sv-SE");

/** "Sketsa sampul ~3" → teks "Sketsa sampul", 3 sesi. */
export function parseTodo(raw: string): { text: string; est: number } {
  const m = raw.match(/\s*[~x×](\d{1,2})\s*$/i);
  const est = m ? Math.min(MAX_EST, Math.max(1, Number(m[1]))) : 1;
  return { text: (m ? raw.slice(0, m.index) : raw).trim().slice(0, 80), est };
}

export const useTodo = create<TodoState>()(
  persist(
    (set, get) => ({
      items: [],
      activeId: null,
      day: today(),
      credited: null,
      dismissCredit: () => set({ credited: null }),
      add: (raw, est, tag) => {
        const p = parseTodo(raw);
        if (!p.text) return null;
        const id = `t-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e4)}`;
        const item: Todo = { id, text: p.text, est: est ?? p.est, spent: 0, finished: false, tag, day: today() };
        set((s) => ({ items: [...s.items, item], activeId: s.activeId ?? id }));
        return id;
      },
      toggle: (id) =>
        set((s) => {
          const items = s.items.map((t) => (t.id === id ? { ...t, finished: !t.finished, finishedAt: t.finished ? undefined : Date.now() } : t));
          const done = items.find((t) => t.id === id)?.finished;
          // tugas aktif yang selesai menyerahkan giliran ke tugas berikutnya
          const next = done && s.activeId === id ? (items.find((t) => !t.finished)?.id ?? null) : s.activeId;
          return { items, activeId: next, credited: done ? null : s.credited };
        }),
      setActive: (id) => set({ activeId: id }),
      remove: (id) =>
        set((s) => {
          const items = s.items.filter((t) => t.id !== id);
          return { items, activeId: s.activeId === id ? (items.find((t) => !t.finished)?.id ?? null) : s.activeId };
        }),
      setEst: (id, est) => set((s) => ({ items: s.items.map((t) => (t.id === id ? { ...t, est: Math.min(MAX_EST, Math.max(1, est)) } : t)) })),
      reorder: (ids) => set((s) => ({ items: ids.map((id) => s.items.find((t) => t.id === id)).filter((t): t is Todo => !!t).concat(s.items.filter((t) => !ids.includes(t.id))) })),
      credit: () => {
        const s = get();
        const t = s.items.find((x) => x.id === s.activeId && !x.finished);
        if (!t) return null;
        const next = { ...t, spent: t.spent + 1 };
        set({ items: s.items.map((x) => (x.id === t.id ? next : x)), credited: { id: t.id, at: Date.now() } });
        return next;
      },
      clearFinished: () => set((s) => ({ items: s.items.filter((t) => !t.finished) })),
    }),
    {
      name: "zavora-daftar-sesi",
      storage: createJSONStorage(() => localStorage),
      skipHydration: true,
      // Hari baru: yang selesai kemarin dibersihkan, yang belum tetap tinggal.
      onRehydrateStorage: () => (s) => {
        if (!s || s.day === today()) return;
        useTodo.setState({ items: s.items.filter((t) => !t.finished), day: today() });
      },
    },
  ),
);

/** Baca daftar setelah hidrasi, dan ikuti perubahan dari tab lain. */
export function useHydrateTodo() {
  useEffect(() => {
    void useTodo.persist.rehydrate();
    const on = (e: StorageEvent) => {
      if (e.key === "zavora-daftar-sesi") void useTodo.persist.rehydrate();
    };
    window.addEventListener("storage", on);
    return () => window.removeEventListener("storage", on);
  }, []);
}

/** Perkiraan jam selesai: sisa sesi × (fokus + istirahat). */
export function finishEstimate(items: Todo[], focusSec: number, restSec: number, now: number) {
  const left = items.filter((t) => !t.finished).reduce((n, t) => n + Math.max(0, t.est - t.spent), 0);
  if (!left) return null;
  const at = new Date(now + left * (focusSec + restSec) * 1000);
  return { sessions: left, at: at.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) };
}
