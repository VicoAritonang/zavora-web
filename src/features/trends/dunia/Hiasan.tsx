"use client";

import { Trophy } from "../Trophy";
import { useDuniaAktif } from "./keadaan";
import type { TrendVibe } from "@/lib/core/types";
import type { ReactNode } from "react";

/** Topi kecil di logo sidebar, sesuai Trend yang diikuti. Kotak 32x32 yang sama dengan logonya. */
const TOPI: Record<TrendVibe, ReactNode> = {
  // payung
  hujan: (
    <>
      <path d="M2 9C4 1 12 -4 18 -3C25 -2 30 4 30 11C27 8 24 8 22 10.5C19 6.5 15 6 12 8.5C8 5.5 5 6 2 9Z" fill="var(--dn-accent)" />
      <path d="M18 -3L17 -6M17 7L13 20" stroke="var(--dn-ink)" strokeWidth="1.3" strokeLinecap="round" />
    </>
  ),
  // topi penyihir
  seram: (
    <>
      <path d="M8 5L17 -11L22 -9L19 -6L25 6Z" fill="var(--dn-ink)" />
      <path d="M1 8C8 3 24 3 31 7C26 12 8 13 1 8Z" fill="var(--dn-ink)" />
      <path d="M8.5 4.5L10.5 1.2C14 3 20 3 22.5 1.7L24.6 5.6C20 8 12 7.5 8.5 4.5Z" fill="var(--dn-fx-1)" />
    </>
  ),
  // dua helai ketapang
  gugur: (
    <>
      <path d="M17 6C10 5 6 -1 5 -7C12 -8 18 -3 17 6Z" fill="var(--dn-fx-1)" />
      <path d="M17 6C18 -1 23 -5 30 -5C30 2 25 7 17 6Z" fill="var(--dn-fx-2)" />
    </>
  ),
  // ikat kepala merah putih
  merdeka: (
    <>
      <path d="M2 11C8 4 24 3 30 8L29 12C23 8 9 9 3 15Z" fill="#e8283c" />
      <path d="M3 15C9 9 23 8 29 12L28 15C22 12 10 13 4 18Z" fill="#fbf7f0" stroke="#d9cfc4" strokeWidth=".4" />
      <path d="M29 9L37 5L34 11L37 16L29 13Z" fill="#e8283c" />
    </>
  ),
  // kupluk
  salju: (
    <>
      <path d="M4 8C4 -3 12 -8 18 -7C25 -6 29 0 28 7Z" fill="var(--dn-accent)" />
      <path d="M2 8C10 4 22 3 30 6L30 10C22 7 11 8 3 13Z" fill="var(--dn-surface)" stroke="var(--dn-line-strong)" strokeWidth=".6" />
      <circle cx="18" cy="-9" r="4" fill="var(--dn-surface)" stroke="var(--dn-line-strong)" strokeWidth=".6" />
    </>
  ),
  // topi pesta
  "kembang-api": (
    <>
      <path d="M7 8L17 -13L26 6C20 10 12 11 7 8Z" fill="var(--dn-fx-2)" />
      <path d="M11 0C14 2 19 2 21.5 -3M9 4.5C14 7 21 6 24 1.5" stroke="var(--dn-fx-1)" strokeWidth="1.8" fill="none" />
      <path className="dn-goyah" d="M17 -19L18.4 -14.6L23 -13L18.4 -11.4L17 -7L15.6 -11.4L11 -13L15.6 -14.6Z" fill="var(--dn-fx-1)" />
    </>
  ),
};

export function TopiLogo() {
  const aktif = useDuniaAktif((s) => s.aktif);
  if (!aktif) return null;
  return (
    <svg key={aktif.jam.vibe} aria-hidden viewBox="0 0 32 32" className="dn-topi pointer-events-none absolute inset-0 h-full w-full overflow-visible">
      {TOPI[aktif.jam.vibe]}
    </svg>
  );
}

/** Tombol di bilah atas: pintu ke pengaturan suasana, hanya muncul selama tema Trend terpasang. */
export function TombolDunia() {
  const aktif = useDuniaAktif((s) => s.aktif);
  const panel = useDuniaAktif((s) => s.panel);
  if (!aktif) return null;
  return (
    <button
      type="button"
      data-dunia-tombol
      aria-expanded={panel}
      aria-label={`Suasana Trend ${aktif.jam.theme}`}
      title={`Suasana Trend ${aktif.jam.theme}`}
      onClick={() => useDuniaAktif.getState().setPanel(!panel)}
      className="inline-flex h-10 items-center gap-1.5 rounded-full pl-1.5 pr-1.5 text-[13px] font-semibold text-accent-soft-fg transition-colors hover:bg-sunken sm:pr-3"
    >
      <Trophy vibe={aktif.jam.vibe} accent={aktif.skin.accent} size={28} />
      <span className="hidden sm:inline">{aktif.jam.theme}</span>
    </button>
  );
}
