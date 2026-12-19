"use client";

import { create } from "zustand";
import { useSession } from "@/lib/stores/session";
import { barangById, SALDO_AWAL } from "./katalog";

/**
 * Dompet & koleksi milik sendiri. Mode live: /api/v1/toko (tabel dompet,
 * barang_milik; pembelian atomik di fungsi SQL toko_beli). Mode demo: di
 * perangkat, dengan saldo awal dan stok edisi terbatas yang disimulasikan.
 */

export interface Milik {
  id: string;
  serial: number;
}

export interface StokInfo {
  terjual: number;
}

interface TokoState {
  siap: boolean;
  saldo: number;
  milik: Milik[];
  stok: Record<string, StokInfo>;
  muat: () => Promise<void>;
  beli: (id: string) => Promise<{ ok: true; serial: number } | { ok: false; pesan: string }>;
  punya: (id: string) => boolean;
}

const KEY = "zavora-toko";
const PESAN: Record<string, string> = {
  saldo_kurang: "Koinmu belum cukup.",
  habis: "Edisi ini sudah habis terjual.",
  sudah_punya: "Barang ini sudah ada di koleksimu.",
  item_tidak_ada: "Barang tidak ditemukan.",
  item_tidak_dijual: "Barang ini sedang tidak dijual.",
};

function lokal(): { saldo: number; milik: Milik[]; stok: Record<string, StokInfo> } {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null");
    if (v && typeof v.saldo === "number" && Array.isArray(v.milik)) return { saldo: v.saldo, milik: v.milik, stok: v.stok ?? {} };
  } catch {}
  return { saldo: SALDO_AWAL, milik: [], stok: {} };
}

export const useToko = create<TokoState>()((set, get) => ({
  siap: false,
  saldo: SALDO_AWAL,
  milik: [],
  stok: {},
  punya: (id) => get().milik.some((m) => m.id === id),
  muat: async () => {
    const s = useSession.getState();
    if (s.mode === "live" && s.user) {
      try {
        const res = await fetch("/api/v1/toko", { credentials: "same-origin", cache: "no-store" });
        const d = (await res.json()) as { saldo: number; milik: Milik[]; stok: Record<string, StokInfo> };
        if (res.ok) set({ siap: true, saldo: d.saldo, milik: d.milik, stok: d.stok });
        return;
      } catch {}
    }
    set({ siap: true, ...lokal() });
  },
  beli: async (id) => {
    const b = barangById(id);
    if (!b) return { ok: false, pesan: PESAN.item_tidak_ada };
    const s = useSession.getState();
    if (s.mode === "live" && s.user) {
      const res = await fetch("/api/v1/toko/beli", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ id }) });
      const d = (await res.json().catch(() => ({}))) as { serial?: number; saldo?: number; error?: string; kode?: string };
      if (!res.ok || d.serial == null) return { ok: false, pesan: PESAN[d.kode ?? ""] ?? d.error ?? "Pembelian gagal. Coba lagi." };
      set((st) => ({ saldo: d.saldo ?? st.saldo, milik: [...st.milik, { id, serial: d.serial! }], stok: { ...st.stok, [id]: { terjual: d.serial! } } }));
      return { ok: true, serial: d.serial };
    }
    // demo: aturan yang sama dengan toko_beli, di perangkat
    const st = get();
    if (st.punya(id)) return { ok: false, pesan: PESAN.sudah_punya };
    if (st.saldo < b.harga) return { ok: false, pesan: PESAN.saldo_kurang };
    // edisi terbatas: nomor seri melanjutkan "penjualan" contoh supaya terasa langka
    const terjual = (st.stok[id]?.terjual ?? (b.stok ? Math.floor(b.stok * 0.62) : 40)) + 1;
    if (b.stok && terjual > b.stok) return { ok: false, pesan: PESAN.habis };
    const next = { saldo: st.saldo - b.harga, milik: [...st.milik, { id, serial: terjual }], stok: { ...st.stok, [id]: { terjual } } };
    set(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
    return { ok: true, serial: terjual };
  },
}));
