"use client";

import { animate, motion, useMotionValue, useTransform, type AnimationPlaybackControls } from "motion/react";
import { useCallback, useEffect, useRef, useState, type MutableRefObject, type PointerEvent as ReactPointerEvent } from "react";
import { useUI } from "@/lib/stores/ui";
import { cn, prefersReducedMotion } from "@/lib/utils";
import { Sprite, createSpriteCtl, type SpriteCtl } from "./Sprite";

export interface CompanionApi {
  /** Terbang ke elemen, lalu "menekannya". Selesai setelah animasi klik. */
  flyTo: (el: HTMLElement, signal: AbortSignal) => Promise<void>;
}

type Status = "idle" | "listening" | "thinking" | "acting" | "done";

/** Kotak kanvas sprite (px). Ukuran tampil diatur lewat scale, jadi kanvas tidak di-resize saat beranimasi. */
const BOX = 96;
const S_HOME = 0.62;
const S_OPEN = 1;
const S_ACT = 0.56;
const HOME_KEY = "zavai-home";
const EDGE = 34;
/** Jarak bawah bilah Zavai (lihat JevLayer: bottom-[148px] lg:bottom-24). */
const barBottom = () => (window.matchMedia("(min-width: 1024px)").matches ? 96 : 148);

const springy = { type: "spring", stiffness: 170, damping: 22, mass: 0.9 } as const;
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const clampPt = (px: number, py: number) => ({
  x: Math.min(window.innerWidth - EDGE, Math.max(EDGE, px)),
  y: Math.min(window.innerHeight - EDGE, Math.max(EDGE, py)),
});

/**
 * Companion Zavai: sprite yang menatap kursor, bisa digeser ke mana saja
 * (posisinya diingat), naik ke atas bilah input saat Zavai dibuka, dan
 * terbang ke tombol yang ia tekan saat menjalankan langkah.
 */
export function Companion({
  apiRef,
  open,
  status,
  immersive,
  bar,
  hidden,
  voiceLevel,
  onToggle,
  onVoice,
}: {
  apiRef: MutableRefObject<CompanionApi | null>;
  open: boolean;
  status: Status;
  immersive: boolean;
  bar: HTMLDivElement | null;
  hidden: boolean;
  voiceLevel: number;
  onToggle: () => void;
  onVoice: () => void;
}) {
  const theme = useUI((s) => s.theme);
  const ctl = useRef<SpriteCtl>(createSpriteCtl());
  // x, y = titik tengah sprite di viewport
  const x = useMotionValue(-BOX);
  const y = useMotionValue(-BOX);
  const s = useMotionValue(S_HOME);
  const left = useTransform(x, (v) => v - BOX / 2);
  const top = useTransform(y, (v) => v - BOX / 2);
  const [ready, setReady] = useState(false);
  const [ripple, setRipple] = useState(0);
  const home = useRef<{ r: number; b: number } | null>(null);
  const acting = useRef(false);
  const drag = useRef<{ id: number; sx: number; sy: number; ox: number; oy: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const anims = useRef<AnimationPlaybackControls[]>([]);
  const live = useRef({ open, immersive, bar });
  useEffect(() => {
    live.current = { open, immersive, bar };
  });

  const stopAll = useCallback(() => {
    anims.current.forEach((a) => a.stop());
    anims.current = [];
  }, []);

  const homePoint = useCallback(() => {
    const lg = window.matchMedia("(min-width: 1024px)").matches;
    const h = home.current ?? { r: lg ? 54 : 46, b: live.current.immersive || lg ? 54 : 114 };
    return clampPt(window.innerWidth - h.r, window.innerHeight - h.b);
  }, []);

  // Saat Zavai dibuka: di tengah layar, tepat di atas tumpukan bilah input.
  const openPoint = useCallback(() => {
    const b = live.current.bar;
    const topOfBar = window.innerHeight - barBottom() - (b ? b.offsetHeight : 56);
    return clampPt(window.innerWidth / 2, topOfBar - 46);
  }, []);

  const goRest = useCallback(
    (instant = false) => {
      if (acting.current || drag.current) return;
      const o = live.current.open;
      const t = o ? openPoint() : homePoint();
      const sc = o ? S_OPEN : S_HOME;
      stopAll();
      if (instant || prefersReducedMotion()) {
        x.set(t.x);
        y.set(t.y);
        s.set(sc);
        return;
      }
      anims.current = [animate(x, t.x, springy), animate(y, t.y, springy), animate(s, sc, { type: "spring", stiffness: 260, damping: 20 })];
    },
    [homePoint, openPoint, stopAll, x, y, s],
  );

  // Posisi awal: rumah yang tersimpan, tanpa animasi.
  useEffect(() => {
    try {
      const v = JSON.parse(localStorage.getItem(HOME_KEY) ?? "null");
      if (typeof v?.r === "number" && typeof v?.b === "number") home.current = v;
    } catch {}
    goRest(true);
    const t = requestAnimationFrame(() => setReady(true));
    return () => cancelAnimationFrame(t);
  }, [goRest]);

  useEffect(() => {
    ctl.current.thinking = status === "thinking";
    if (status !== "acting") {
      acting.current = false;
      // tunggu satu frame: bilah baru saja muncul/hilang
      const t = requestAnimationFrame(() => goRest());
      return () => cancelAnimationFrame(t);
    }
  }, [status, open, immersive, bar, goRest]);

  // Bilah berubah tinggi (subtitle, jejak) atau jendela di-resize.
  useEffect(() => {
    const onResize = () => goRest();
    window.addEventListener("resize", onResize);
    const ro = bar ? new ResizeObserver(() => live.current.open && goRest()) : null;
    if (bar) ro?.observe(bar);
    return () => {
      window.removeEventListener("resize", onResize);
      ro?.disconnect();
    };
  }, [bar, goRest]);

  useEffect(() => {
    apiRef.current = {
      flyTo: async (el, signal) => {
        acting.current = true;
        stopAll();
        const r = el.getBoundingClientRect();
        // Tombol kecil: duduk di atasnya. Area besar: hinggap di pojok kanan atasnya.
        const big = r.width > 200 || r.height > 140;
        const to = clampPt(big ? r.right - 40 : r.left + r.width / 2, big ? r.top + 40 : r.top + r.height / 2);
        const from = { x: x.get(), y: y.get() };
        ctl.current.gaze = to;
        if (prefersReducedMotion()) {
          x.set(to.x);
          y.set(to.y);
          s.set(S_ACT);
        } else {
          anims.current = [animate(s, S_ACT, { duration: 0.35, ease: [0.3, 0, 0, 1] })];
          // Lintasan melengkung (bezier kuadrat): cepat di awal, mendarat pelan.
          const ctrl = { x: (from.x + to.x) / 2 + (to.y - from.y) * 0.25, y: Math.min(from.y, to.y) - 120 };
          const dur = Math.min(900, 420 + Math.hypot(to.x - from.x, to.y - from.y) * 0.5);
          const start = performance.now();
          await new Promise<void>((res) => {
            const tick = (now: number) => {
              if (signal.aborted || drag.current) return res();
              const t = Math.min(1, (now - start) / dur);
              const e = 1 - Math.pow(1 - t, 3);
              x.set((1 - e) * (1 - e) * from.x + 2 * (1 - e) * e * ctrl.x + e * e * to.x);
              y.set((1 - e) * (1 - e) * from.y + 2 * (1 - e) * e * ctrl.y + e * e * to.y);
              if (t < 1) requestAnimationFrame(tick);
              else res();
            };
            requestAnimationFrame(tick);
          });
        }
        ctl.current.gaze = null;
        if (signal.aborted) return;
        // "Klik": menekan, memantul, berputar sekali, dan riak cahaya.
        ctl.current.press++;
        setRipple(Date.now());
        el.animate?.([{ filter: "brightness(1)" }, { filter: "brightness(1.15)" }, { filter: "brightness(1)" }], { duration: 420 });
        if (!prefersReducedMotion()) {
          await animate(s, S_ACT * 0.74, { duration: 0.09, ease: "easeOut" });
          anims.current = [animate(s, S_ACT, { type: "spring", stiffness: 520, damping: 12 })];
        }
        await wait(320);
      },
    };
    return () => {
      apiRef.current = null;
    };
  }, [apiRef, stopAll, x, y, s]);

  const onPointerDown = (e: ReactPointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    drag.current = { id: e.pointerId, sx: e.clientX, sy: e.clientY, ox: x.get(), oy: y.get(), moved: false };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    const dx = e.clientX - d.sx;
    const dy = e.clientY - d.sy;
    if (!d.moved) {
      if (Math.hypot(dx, dy) < 5) return;
      d.moved = true;
      stopAll();
      ctl.current.held = true;
      anims.current = [animate(s, (live.current.open ? S_OPEN : S_HOME) * 1.12, { type: "spring", stiffness: 400, damping: 18 })];
    }
    const p = clampPt(d.ox + dx, d.oy + dy);
    x.set(p.x);
    y.set(p.y);
  };
  const endDrag = (e: ReactPointerEvent<HTMLButtonElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    if (!d.moved) return;
    suppressClick.current = true;
    ctl.current.held = false;
    // Tempat ia dilepas jadi rumah barunya, diukur dari pojok kanan bawah
    // supaya tetap menempel di sana saat jendela berubah ukuran.
    home.current = { r: window.innerWidth - x.get(), b: window.innerHeight - y.get() };
    try {
      localStorage.setItem(HOME_KEY, JSON.stringify(home.current));
    } catch {}
    if (live.current.open || acting.current) goRest();
    else anims.current = [animate(s, S_HOME, { type: "spring", stiffness: 300, damping: 14 })];
  };

  return (
    <motion.button
      type="button"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
      onClick={() => {
        if (suppressClick.current) {
          suppressClick.current = false;
          return;
        }
        onToggle();
      }}
      onContextMenu={(e) => {
        e.preventDefault();
        onVoice();
      }}
      aria-label={open ? "Tutup Zavai" : "Buka Zavai (Ctrl+K)"}
      title="Zavai · klik untuk bertanya, geser untuk memindahkan · klik kanan untuk bicara"
      style={{ x: left, y: top, scale: s, width: BOX, height: BOX }}
      initial={{ opacity: 0 }}
      animate={{ opacity: ready && !hidden ? 1 : 0 }}
      transition={{ opacity: { duration: 0.35 } }}
      className={cn(
        "fixed left-0 top-0 z-[72] cursor-grab touch-none select-none rounded-full outline-none active:cursor-grabbing focus-visible:ring-2 focus-visible:ring-accent",
        hidden && "pointer-events-none",
      )}
    >
      <span aria-hidden className="absolute inset-[8%] rounded-full bg-[radial-gradient(circle,rgba(96,70,255,0.38),transparent_68%)] motion-safe:animate-[breathe_6s_ease-in-out_infinite]" />
      <Sprite background={theme === "dark" ? "#08060f" : "#fbfaf7"} ctl={ctl} className="pointer-events-none" />
      {status === "listening" && (
        <span aria-hidden className="absolute inset-[12%] rounded-full border-2 border-accent motion-safe:animate-[ripple_1.2s_ease-out_infinite]" style={{ opacity: 0.4 + voiceLevel * 0.6 }} />
      )}
      {ripple > 0 && <span key={ripple} aria-hidden className="absolute inset-[14%] rounded-full border-2 border-lavender opacity-0 motion-safe:animate-[ripple_0.7s_ease-out_forwards]" />}
    </motion.button>
  );
}
