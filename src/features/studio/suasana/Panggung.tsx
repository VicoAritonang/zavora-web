"use client";

import { createContext, useContext, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { cn } from "@/lib/utils";
import { Bingkai } from "./Bingkai";
import { Partikel } from "./Partikel";
import { Peralihan } from "./Peralihan";
import { SUASANA, suasanaVars, type Suasana, type SuasanaId } from "./tema";
import "./suasana.css";

const Ctx = createContext<Suasana>(SUASANA.perpustakaan);
export const LAPISAN = "sh-lapisan";

/** Tampilkan dialog di lapisan panggung, bukan di dalam kartu. */
export function DiLapisan({ children }: { children: ReactNode }) {
  const [el, setEl] = useState<HTMLElement | null>(null);
  useEffect(() => {
    const t = window.setTimeout(() => setEl(document.getElementById(LAPISAN)), 0);
    return () => window.clearTimeout(t);
  }, []);
  return el ? createPortal(children, el) : null;
}
export const useSuasana = () => useContext(Ctx);

/** Malam menurut jam lokal (kunang-kunang taman, bulan). Dicek ulang tiap 10 menit. */
function useMalam() {
  const [malam, setMalam] = useState(false);
  useEffect(() => {
    const cek = () => {
      const h = new Date().getHours();
      setMalam(h < 5 || h >= 19);
    };
    const first = window.setTimeout(cek, 0);
    const t = window.setInterval(cek, 600_000);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(t);
    };
  }, []);
  return malam;
}

/**
 * Panggung Studio Hours: warna, partikel, bingkai, dan peralihan poligon
 * mengikuti suasana tempat. Isi halaman berada di atas semuanya.
 */
export function Panggung({ id, children }: { id: SuasanaId; children: ReactNode }) {
  const s = SUASANA[id];
  const malam = useMalam();
  return (
    <Ctx.Provider value={s}>
      <div data-theme="dark" data-suasana={id} className="sh-root relative isolate min-h-dvh overflow-x-hidden text-paper" style={suasanaVars(s)}>
        <div aria-hidden className="pointer-events-none fixed inset-0 z-0">
          <Partikel key={s.fx} fx={s.fx} a={s.accent} b={s.accent2} malam={malam} />
        </div>
        <Bingkai s={s} malam={malam} />
        <Peralihan id={id} />
        <div className="relative z-[2]">{children}</div>
        {/* lapisan untuk lembar/dialog: di luar kartu (backdrop-filter kartu mengurung position: fixed) */}
        <div id={LAPISAN} className="relative z-[60]" />
      </div>
    </Ctx.Provider>
  );
}

/**
 * Kartu bergaya tempat: kertas berpita di perpustakaan, papan kapur di kafe,
 * papan kayu berpaku di taman, tiket di kereta, halaman buku catatan di meja
 * belajar, jendela aplikasi di meja kerja. `i` mengatur urutan animasi masuk.
 */
export function Kartu({ children, className, i = 0, as: Tag = "section", label }: { children: ReactNode; className?: string; i?: number; as?: "section" | "div" | "aside"; label?: string }) {
  const s = useSuasana();
  return (
    <Tag aria-label={label} className={cn("sh-kartu p-5", s.id === "kerja" && "pt-10", s.id === "belajar" && "pl-9", s.id === "kereta" && "pr-[78px]", className)} style={{ "--i": i } as CSSProperties}>
      {s.id === "perpustakaan" && <span aria-hidden className="sh-pita" />}
      {s.id === "taman" && (
        <>
          <span aria-hidden className="sh-paku left-3" />
          <span aria-hidden className="sh-paku right-3" />
        </>
      )}
      {s.id === "kereta" && (
        <>
          <span aria-hidden className="sh-sobek" />
          <span aria-hidden className="absolute right-[22px] top-1/2 -translate-y-1/2 text-[9px] font-semibold uppercase tracking-[0.32em] text-[color:var(--sh-accent)] opacity-60 [writing-mode:vertical-rl]">
            Zavora · Kereta Malam
          </span>
        </>
      )}
      {s.id === "kerja" && (
        <span aria-hidden className="sh-titik-jendela">
          <span style={{ background: "#ff6b6b" }} />
          <span style={{ background: "#ffd166" }} />
          <span style={{ background: "#5fd3a2" }} />
        </span>
      )}
      {children}
    </Tag>
  );
}

/** Judul kecil di dalam kartu. */
export function JudulKartu({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <p className="eyebrow flex items-center justify-between gap-3 text-white/50">
      <span className="flex items-center gap-2">{children}</span>
      {aside && <span className="tabular normal-case tracking-normal">{aside}</span>}
    </p>
  );
}
