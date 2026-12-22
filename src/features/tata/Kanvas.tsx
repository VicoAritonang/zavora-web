"use client";

import { motion } from "motion/react";
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent } from "react";
import { Copy, GripHorizontal, Settings2, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { BlokIsi, blokKosong, tanpaPadding, type BlokCtx } from "./Blok";
import { clampRect, place, readingOrder, tutupCelah, type Rect } from "./grid";
import { Latar } from "./Latar";
import { COLS, FONTS, GAP_PX, JENIS, ROW_PX, type Blok, type ProfilDoc, type Tema } from "./types";

/**
 * Papan profil. Mode lihat: kisi 12 kolom (desktop) atau satu kolom
 * menurut urutan baca (HP). Mode tata: tiap blok bisa diseret dari
 * pegangannya, diubah ukurannya dari sudut kanan bawah, dan blok lain
 * terdorong ke bawah seperti menata base.
 */

const lum = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
export const isGelap = (hex: string) => lum(hex) < 0.22;
const kontras = (hex: string) => (lum(hex) > 0.3 ? "#12131a" : "#ffffff");

/** Variabel CSS tema + pemetaan ulang token situs, supaya komponen lain ikut warna profil. */
export function temaVars(t: Tema): CSSProperties {
  const w = t.warna;
  return {
    "--p-bg": w.bg,
    "--p-surface": w.surface,
    "--p-ink": w.ink,
    "--p-muted": w.muted,
    "--p-accent": w.accent,
    "--p-line": w.line,
    "--p-radius": `${t.radius}px`,
    "--p-judul": `${FONTS[t.huruf.judul].css}, ui-serif, Georgia, serif`,
    "--p-isi": `${FONTS[t.huruf.isi].css}, ui-sans-serif, system-ui, sans-serif`,
    "--bg": w.bg,
    "--surface": w.surface,
    "--surface-sunken": `color-mix(in srgb, ${w.ink} 6%, ${w.surface})`,
    "--surface-tint": `color-mix(in srgb, ${w.accent} 14%, ${w.surface})`,
    "--border": w.line,
    "--border-strong": `color-mix(in srgb, ${w.ink} 22%, ${w.line})`,
    "--text": w.ink,
    "--text-muted": w.muted,
    "--text-faint": `color-mix(in srgb, ${w.muted} 70%, ${w.bg})`,
    "--accent": w.accent,
    "--accent-hover": `color-mix(in srgb, ${w.accent} 85%, ${w.ink})`,
    "--accent-fg": kontras(w.accent),
    "--accent-soft": `color-mix(in srgb, ${w.accent} 16%, ${w.surface})`,
    "--accent-soft-fg": `color-mix(in srgb, ${w.accent} 55%, ${w.ink})`,
    "--focus-ring": `color-mix(in srgb, ${w.accent} 45%, transparent)`,
  } as CSSProperties;
}

const ANIM: Record<Tema["animasi"], { initial: Record<string, number>; show: Record<string, number> } | null> = {
  naik: { initial: { opacity: 0, y: 26 }, show: { opacity: 1, y: 0 } },
  pudar: { initial: { opacity: 0 }, show: { opacity: 1 } },
  bertahap: { initial: { opacity: 0, y: 16 }, show: { opacity: 1, y: 0 } },
  skala: { initial: { opacity: 0, scale: 0.94 }, show: { opacity: 1, scale: 1 } },
  tanpa: null,
};

export interface KanvasEdit {
  pilih: string | null;
  onPilih: (id: string | null) => void;
  /** pindah/ubah ukuran selesai: dokumen diperbarui (blok lain terdorong) */
  onRect: (id: string, rect: Rect) => void;
  onAksi: (id: string, aksi: "atur" | "gandakan" | "hapus") => void;
}

function useLebarSm() {
  const [sm, setSm] = useState(true);
  useEffect(() => {
    const mq = window.matchMedia("(min-width: 640px)");
    const on = () => setSm(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return sm;
}

export function Kanvas({ doc, ctx, edit, mode }: { doc: ProfilDoc; ctx: Omit<BlokCtx, "tema" | "edit">; edit?: KanvasEdit; /** terang/gelap; bawaan dari warna latar profil */ mode?: "light" | "dark" }) {
  const grid = useRef<HTMLDivElement>(null);
  const sm = useLebarSm();
  const [drag, setDrag] = useState<{ id: string; rect: Rect } | null>(null);
  const start = useRef<{ x: number; y: number; rect: Rect; mode: "geser" | "ukur"; min: readonly [number, number] } | null>(null);
  // pengunjung tidak melihat kotak kosong; pemiliknya melihat petunjuk untuk mengisinya
  const tampil = ctx.isOwn || edit ? doc.blok : tutupCelah(doc.blok, doc.blok.filter((b) => !blokKosong(b, ctx.handle, ctx.pages.length > 0)));
  const shown = drag ? place(tampil, drag.id, drag.rect) : tampil;
  const order = readingOrder(shown);
  const anim = ANIM[doc.tema.animasi];
  const full: BlokCtx = { ...ctx, tema: doc.tema, edit: !!edit };

  const cell = () => {
    const w = grid.current?.clientWidth ?? 1100;
    return { cw: (w - GAP_PX * (COLS - 1)) / COLS + GAP_PX, rh: ROW_PX + GAP_PX };
  };
  const down = (b: Blok, mode: "geser" | "ukur") => (e: RPointerEvent) => {
    if (!edit || !sm) return;
    e.preventDefault();
    e.stopPropagation();
    edit.onPilih(b.id);
    start.current = { x: e.clientX, y: e.clientY, rect: { x: b.x, y: b.y, w: b.w, h: b.h }, mode, min: JENIS[b.jenis].min };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const move = (id: string) => (e: RPointerEvent) => {
    const s = start.current;
    if (!s) return;
    const { cw, rh } = cell();
    const dx = Math.round((e.clientX - s.x) / cw);
    const dy = Math.round((e.clientY - s.y) / rh);
    const r = s.mode === "geser" ? { ...s.rect, x: s.rect.x + dx, y: s.rect.y + dy } : { ...s.rect, w: s.rect.w + dx, h: s.rect.h + dy };
    const next = clampRect(r, s.min);
    if (!drag || drag.rect.x !== next.x || drag.rect.y !== next.y || drag.rect.w !== next.w || drag.rect.h !== next.h) setDrag({ id, rect: next });
  };
  const up = (e: RPointerEvent) => {
    if (!start.current) return;
    (e.currentTarget as HTMLElement).releasePointerCapture?.(e.pointerId);
    start.current = null;
    if (drag) edit?.onRect(drag.id, drag.rect);
    setDrag(null);
  };

  return (
    <div className={cn("tata-root relative", edit ? "tata-edit" : ctx.ikutTrend && "tata-ikut")} style={temaVars(doc.tema)} data-theme={mode ?? (isGelap(doc.tema.warna.bg) ? "dark" : "light")}>
      <Latar tema={doc.tema} handle={ctx.handle} />
      <div ref={grid} className="tata-grid" onPointerDown={edit ? () => edit.onPilih(null) : undefined}>
        {shown.map((b) => {
          const i = order.findIndex((x) => x.id === b.id);
          const picked = edit?.pilih === b.id;
          const kartu = b.gaya.kartu ?? doc.tema.kartu;
          const style = { "--x": b.x, "--y": b.y, "--w": b.w, "--h": b.h, "--urut": i, ...(b.gaya.latar ? { "--b-latar": b.gaya.latar } : {}), ...(b.gaya.tinta ? { "--b-tinta": b.gaya.tinta } : {}) } as CSSProperties;
          return (
            <motion.section
              key={b.id}
              layout={edit ? "position" : false}
              aria-label={b.gaya.judul || JENIS[b.jenis].label}
              data-jenis={b.jenis}
              data-pilih={picked ? 1 : 0}
              className={cn("tata-blok group/blok relative", drag?.id === b.id && "z-20 opacity-90")}
              style={style}
              transition={anim && !edit ? { duration: 0.6, delay: doc.tema.animasi === "bertahap" ? Math.min(i, 10) * 0.07 : 0, ease: [0.2, 0, 0, 1] } : { type: "spring", stiffness: 420, damping: 38 }}
              {...(anim && !edit ? { initial: anim.initial, whileInView: anim.show, viewport: { once: true, margin: "-40px" } } : {})}
              // Mode Tata dibuka sebelum animasi masuk selesai: paksa ke keadaan akhir supaya blok tidak tertinggal tak terlihat
              {...(edit ? { animate: { opacity: 1, y: 0, scale: 1 } } : {})}
            >
              <div className={cn("tata-kartu flex flex-col", b.gaya.rata === "tengah" && "text-center")} data-kartu={kartu}>
                {b.gaya.judul && !tanpaPadding(b) && <h2 className="tata-judul px-5 pt-4 text-[1.15rem] leading-tight">{b.gaya.judul}</h2>}
                <div className="relative min-h-0 flex-1">
                  <BlokIsi b={b} ctx={full} />
                  {edit && b.jenis !== "rumah" && (
                    <button type="button" aria-label={`Pilih blok ${JENIS[b.jenis].label}`} className="absolute inset-0 z-10 cursor-pointer" onPointerDown={(e) => e.stopPropagation()} onClick={() => edit.onPilih(b.id)} />
                  )}
                </div>
              </div>
              {edit && (
                <>
                  <div className={cn("absolute inset-x-2 top-2 z-30 flex items-center gap-1 rounded-full bg-night/80 p-1 text-white shadow-lg backdrop-blur transition-opacity", picked ? "opacity-100" : "opacity-0 focus-within:opacity-100 group-hover/blok:opacity-100")}>
                    <span onPointerDown={down(b, "geser")} onPointerMove={move(b.id)} onPointerUp={up} onPointerCancel={up} className={cn("flex min-w-0 flex-1 items-center gap-1.5 rounded-full px-2 py-1 text-[12px] font-semibold", sm ? "cursor-grab touch-none active:cursor-grabbing" : "")} title="Seret untuk memindahkan">
                      <GripHorizontal className="h-4 w-4 shrink-0" />
                      <span className="truncate">{b.gaya.judul || JENIS[b.jenis].label}</span>
                      <span className="tabular shrink-0 opacity-60">{b.w}×{b.h}</span>
                    </span>
                    <button type="button" aria-label="Pengaturan blok" onPointerDown={(e) => e.stopPropagation()} onClick={() => edit.onAksi(b.id, "atur")} className="rounded-full p-1.5 hover:bg-white/15"><Settings2 className="h-3.5 w-3.5" /></button>
                    <button type="button" aria-label="Gandakan blok" onPointerDown={(e) => e.stopPropagation()} onClick={() => edit.onAksi(b.id, "gandakan")} className="rounded-full p-1.5 hover:bg-white/15"><Copy className="h-3.5 w-3.5" /></button>
                    <button type="button" aria-label="Hapus blok" onPointerDown={(e) => e.stopPropagation()} onClick={() => edit.onAksi(b.id, "hapus")} className="rounded-full p-1.5 hover:bg-white/15"><Trash2 className="h-3.5 w-3.5" /></button>
                  </div>
                  {sm && (
                    <span
                      role="separator"
                      aria-label="Ubah ukuran"
                      onPointerDown={down(b, "ukur")}
                      onPointerMove={move(b.id)}
                      onPointerUp={up}
                      onPointerCancel={up}
                      className="absolute -bottom-1.5 -right-1.5 z-30 h-6 w-6 cursor-nwse-resize touch-none rounded-full border-2 border-white bg-[var(--p-accent)] shadow-md"
                    />
                  )}
                </>
              )}
            </motion.section>
          );
        })}
      </div>
    </div>
  );
}
