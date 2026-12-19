"use client";

import type { AnggotaRow, RumahInfo, Undangan } from "@/lib/db/studio";
import type { Peran } from "@/lib/studio/protocol";
import { useSession } from "@/lib/stores/session";

/** Panggil API rumah. Mode demo mengirim identitas peramban (server hanya menerimanya bila memang demo). */
async function panggil<T>(init?: { body?: unknown }): Promise<T> {
  const s = useSession.getState();
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (s.mode !== "live" && s.user) headers["x-zv-demo"] = JSON.stringify({ handle: s.user.handle, name: s.user.name });
  const res = await fetch("/api/v1/studio/rumah", { method: init?.body ? "POST" : "GET", headers, credentials: "same-origin", body: init?.body ? JSON.stringify(init.body) : undefined, cache: "no-store" });
  const data = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw Object.assign(new Error(data.error ?? "Gagal menghubungi rumah."), { status: res.status });
  return data;
}

export interface Ringkas {
  rumah: RumahInfo | null;
  anggota: AnggotaRow[];
  undangan: Undangan[];
  teman: { handle: string; name: string }[];
}

export interface TiketJawab {
  rumah: RumahInfo;
  room: string;
  peran: Peran;
  tiket: string;
  aku: { handle: string; name: string };
}

export const rumahApi = {
  ringkas: () => panggil<Ringkas>(),
  buat: (nama?: string) => panggil<{ rumah: RumahInfo }>({ body: { aksi: "buat", nama } }),
  tiket: (kode: string) => panggil<TiketJawab>({ body: { aksi: "tiket", kode } }),
  undang: (kode: string, handle: string) => panggil<{ anggota: AnggotaRow[] }>({ body: { aksi: "undang", kode, handle } }),
  putuskan: (kode: string, handle: string, terima: boolean) => panggil<{ anggota: AnggotaRow[] }>({ body: { aksi: "putuskan", kode, handle, terima } }),
  atur: (kode: string, patch: { nama?: string; kunci?: boolean }) => panggil<{ rumah: RumahInfo }>({ body: { aksi: "atur", kode, ...patch } }),
  keluar: (kode: string) => panggil<{ ok: true }>({ body: { aksi: "keluar", kode } }),
  anggota: (kode: string) => panggil<{ anggota: AnggotaRow[] }>({ body: { aksi: "anggota", kode } }),
};

/** Kode rumah dari tautan atau kode yang ditempel. */
export function kodeDari(v: string) {
  const m = v.trim().toLowerCase().match(/(?:rumah\/)?([a-z0-9]{10})(?:[/?#].*)?$/);
  return m?.[1] ?? null;
}

export const tautanRumah = (kode: string) => `${typeof window === "undefined" ? "" : window.location.origin}/studio-hours/rumah/${kode}`;
