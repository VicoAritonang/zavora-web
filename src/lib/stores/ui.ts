"use client";

import { create } from "zustand";
import { changeWorld } from "@/lib/theme/world-transition";
import type { Intent } from "./session";

export interface Toast {
  id: number;
  title: string;
  body?: string;
  tone?: "default" | "success";
  action?: { label: string; href: string };
}

interface UIState {
  toasts: Toast[];
  toast: (t: Omit<Toast, "id">) => void;
  dismiss: (id: number) => void;
  gate: Intent | null;
  openGate: (i: Intent) => void;
  closeGate: () => void;
  theme: "light" | "dark";
  setTheme: (t: "light" | "dark", opts?: { persist?: boolean }) => void;
}

let nextId = 1;

export const useUI = create<UIState>((set) => ({
  toasts: [],
  toast: (t) => {
    const id = nextId++;
    set((s) => ({ toasts: [...s.toasts.slice(-2), { ...t, id }] }));
    setTimeout(() => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })), 4600);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((x) => x.id !== id) })),
  gate: null,
  openGate: (i) => set({ gate: i }),
  closeGate: () => set({ gate: null }),
  theme: "light",
  setTheme: (t, opts) => {
    if (opts?.persist !== false) {
      try {
        localStorage.setItem("zavora-theme", t);
      } catch {}
    }
    changeWorld(t, () => set({ theme: t }));
  },
}));
