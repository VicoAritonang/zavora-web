"use client";

import { create } from "zustand";
import { useSession } from "@/lib/stores/session";
import { naikkan } from "./naik";
import type { ProfilDoc } from "./types";

/**
 * Dokumen Tata Profil milik sendiri. Setiap perubahan tersimpan otomatis:
 * langsung di perangkat, lalu (mode live) dikirim ke server 1,2 detik
 * setelah perubahan terakhir. Riwayat untuk Urungkan/Ulangi maks 60 langkah.
 */

type Status = "diam" | "menyimpan" | "tersimpan" | "gagal";

interface TataState {
  handle: string | null;
  doc: ProfilDoc | null;
  past: ProfilDoc[];
  future: ProfilDoc[];
  status: Status;
  pesan: string | null;
  muat: (handle: string, awal: ProfilDoc) => void;
  ubah: (fn: (d: ProfilDoc) => ProfilDoc, opts?: { gabung?: boolean }) => void;
  ganti: (doc: ProfilDoc) => void;
  urungkan: () => void;
  ulangi: () => void;
}

const key = (h: string) => `zavora-tata:${h}`;
let timer = 0;
let lastMerge = 0;

function simpanLokal(handle: string, doc: ProfilDoc) {
  try {
    localStorage.setItem(key(handle), JSON.stringify(doc));
  } catch {}
}

export function bacaLokal(handle: string): ProfilDoc | null {
  try {
    const v = JSON.parse(localStorage.getItem(key(handle)) ?? "null");
    return v && v.v === 1 && Array.isArray(v.blok) ? (naikkan(v) as ProfilDoc) : null;
  } catch {
    return null;
  }
}

export const useTata = create<TataState>()((set, get) => {
  const kirim = () => {
    window.clearTimeout(timer);
    const { handle, doc } = get();
    if (!handle || !doc) return;
    simpanLokal(handle, doc);
    const s = useSession.getState();
    if (s.mode !== "live" || !s.user) {
      set({ status: "tersimpan", pesan: null });
      return;
    }
    set({ status: "menyimpan" });
    timer = window.setTimeout(async () => {
      try {
        const res = await fetch("/api/v1/profil", { method: "PUT", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ doc: get().doc }) });
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        set(res.ok ? { status: "tersimpan", pesan: null } : { status: "gagal", pesan: d.error ?? "Gagal menyimpan." });
      } catch {
        set({ status: "gagal", pesan: "Tidak tersambung. Perubahan tetap ada di perangkat ini." });
      }
    }, 1200);
  };

  return {
    handle: null,
    doc: null,
    past: [],
    future: [],
    status: "diam",
    pesan: null,
    muat: (handle, awal) => {
      if (get().handle === handle && get().doc) return;
      // mode demo: perangkat adalah sumbernya; mode live: server, kecuali ada draf lokal yang lebih baru belum terkirim
      const live = useSession.getState().mode === "live";
      const doc = live ? awal : (bacaLokal(handle) ?? awal);
      set({ handle, doc, past: [], future: [], status: "diam", pesan: null });
      if (!live) return;
      // halaman profil dicache beberapa menit; yang baru disimpan (di sini atau di perangkat lain) diambil langsung
      fetch("/api/v1/profil", { credentials: "same-origin" })
        .then((r) => (r.ok ? (r.json() as Promise<{ doc: ProfilDoc | null }>) : null))
        .then((d) => {
          const s = get();
          if (d?.doc && s.handle === handle && !s.past.length && !s.future.length) set({ doc: d.doc });
        })
        .catch(() => {});
    },
    ubah: (fn, opts) => {
      const cur = get().doc;
      if (!cur) return;
      const next = fn(cur);
      const now = Date.now();
      // geser warna/slider berturut-turut digabung menjadi satu langkah riwayat
      const merge = opts?.gabung && now - lastMerge < 800;
      lastMerge = opts?.gabung ? now : 0;
      set((s) => ({ doc: next, past: merge ? s.past : [...s.past, cur].slice(-60), future: [] }));
      kirim();
    },
    ganti: (doc) => {
      const cur = get().doc;
      set((s) => ({ doc, past: cur ? [...s.past, cur].slice(-60) : s.past, future: [] }));
      kirim();
    },
    urungkan: () => {
      const { past, doc } = get();
      if (!past.length || !doc) return;
      set({ doc: past[past.length - 1], past: past.slice(0, -1), future: [doc, ...get().future] });
      kirim();
    },
    ulangi: () => {
      const { future, doc } = get();
      if (!future.length || !doc) return;
      set({ doc: future[0], future: future.slice(1), past: [...get().past, doc] });
      kirim();
    },
  };
});
