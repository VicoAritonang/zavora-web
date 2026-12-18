"use client";

import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Minimize2, Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";
import { KristalSvg, crystalSeed, useCrystalState } from "./Kristal";
import { formatLeft, phaseLabel, usePresenceCount } from "./parts";
import { leadership, useStudio } from "./store";

/**
 * Perlengkapan "tab yang dibiarkan terbuka": Studio Hours dirancang untuk
 * hidup di tab yang disematkan sepanjang hari, jadi statusnya harus
 * terbaca tanpa membuka tabnya.
 *  - favicon berupa cincin progres yang ikut warna fase;
 *  - jendela mengambang (Document Picture-in-Picture) di atas aplikasi lain;
 *  - notifikasi saat fase berganti ketika tab tidak dilihat;
 *  - pintasan papan ketik dan Mode Layar (layar penuh yang tenang).
 */

const today = () => new Date().toISOString().slice(0, 10);

function drawIcon(progress: number, phase: "fokus" | "istirahat", paused: boolean) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d");
  if (!g) return null;
  const color = phase === "fokus" ? "#c9b8ff" : "#5fd3a2";
  g.fillStyle = "#08060f";
  g.beginPath();
  g.arc(32, 32, 31, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 7;
  g.strokeStyle = "rgba(255,255,255,0.14)";
  g.beginPath();
  g.arc(32, 32, 23, 0, Math.PI * 2);
  g.stroke();
  g.strokeStyle = color;
  g.lineCap = "round";
  g.beginPath();
  g.arc(32, 32, 23, -Math.PI / 2, -Math.PI / 2 + Math.max(0.04, progress) * Math.PI * 2);
  g.stroke();
  g.fillStyle = paused ? "rgba(255,255,255,0.5)" : color;
  // inti berbentuk permata kecil
  g.beginPath();
  g.moveTo(32, 22);
  g.lineTo(40, 30);
  g.lineTo(32, 43);
  g.lineTo(24, 30);
  g.closePath();
  g.fill();
  return c.toDataURL("image/png");
}

/** Favicon hidup selama timer berjalan; kembali ke ikon Zavora saat berhenti. */
export function useLiveFavicon() {
  useEffect(() => {
    let link: HTMLLinkElement | null = null;
    let lastKey = "";
    const apply = () => {
      const s = useStudio.getState();
      const active = s.status === "jalan" || s.status === "jeda" || s.mode === "bersama";
      if (!active || s.ended) {
        link?.remove();
        link = null;
        lastKey = "";
        return;
      }
      const progress = 1 - s.left / s.total;
      const key = `${s.phase}|${s.status}|${Math.round(progress * 60)}`;
      if (key === lastKey) return;
      lastKey = key;
      const href = drawIcon(progress, s.phase, s.status === "jeda");
      if (!href) return;
      if (!link) {
        link = document.createElement("link");
        link.rel = "icon";
        link.type = "image/png";
        link.dataset.zavoraLive = "1";
        document.head.appendChild(link);
      }
      link.href = href;
    };
    apply();
    const unsub = useStudio.subscribe(apply);
    return () => {
      unsub();
      link?.remove();
    };
  }, []);
}

const NOTIFY_KEY = "zavora-studio-notify";

export function useNotifyPref() {
  const [on, setOn] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        setOn(typeof Notification !== "undefined" && Notification.permission === "granted" && localStorage.getItem(NOTIFY_KEY) === "1");
      } catch {}
    }, 0);
    return () => window.clearTimeout(t);
  }, []);
  const toggle = useCallback(async () => {
    if (typeof Notification === "undefined") return "unsupported" as const;
    if (on) {
      setOn(false);
      try {
        localStorage.setItem(NOTIFY_KEY, "0");
      } catch {}
      return "off" as const;
    }
    const p = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
    if (p !== "granted") return "denied" as const;
    setOn(true);
    try {
      localStorage.setItem(NOTIFY_KEY, "1");
    } catch {}
    return "on" as const;
  }, [on]);
  return { on, toggle };
}

/** Kabari saat fase berganti dan tab sedang tidak dilihat. Hanya jendela pemimpin, supaya tidak dobel. */
export function usePhaseNotifications() {
  useEffect(() => {
    return useStudio.subscribe((s, prev) => {
      if (s.phase === prev.phase || !leadership.isLeader || !document.hidden) return;
      try {
        if (typeof Notification === "undefined" || Notification.permission !== "granted" || localStorage.getItem(NOTIFY_KEY) !== "1") return;
        const body =
          s.phase === "istirahat"
            ? `Kristal ke-${s.sesi} masuk kebun. Istirahat sebentar, sapa tetanggamu.`
            : s.task
              ? `Kembali ke: ${s.task}`
              : "Istirahat selesai. Siap untuk sesi berikutnya?";
        const n = new Notification(s.phase === "istirahat" ? "Sesi fokus tuntas" : "Waktunya fokus lagi", { body, icon: "/icon.png", tag: "zavora-studio" });
        n.onclick = () => {
          window.focus();
          n.close();
        };
      } catch {}
    });
  }, []);
}

/** Spasi = mulai/jeda, R = ulangi, L = Mode Layar, M = jendela mengambang. Tidak aktif saat mengetik. */
export function useStudioShortcuts({ onLayar, onPip }: { onLayar: () => void; onPip: () => void }) {
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(t.tagName))) return;
      const s = useStudio.getState();
      if (e.code === "Space") {
        if (s.mode === "bersama" || s.ended) return;
        e.preventDefault();
        if (s.status === "jalan") s.pause();
        else s.start();
      } else if (e.key === "r" || e.key === "R") s.reset();
      else if (e.key === "l" || e.key === "L") onLayar();
      else if (e.key === "m" || e.key === "M") onPip();
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [onLayar, onPip]);
}

interface PipApi {
  requestWindow: (o: { width: number; height: number }) => Promise<Window>;
  window: Window | null;
}
const pipApi = () => (typeof window === "undefined" ? undefined : (window as unknown as { documentPictureInPicture?: PipApi }).documentPictureInPicture);

/** Jendela mengambang selalu di atas (Chrome/Edge 116+). Browser lain tidak menampilkan tombolnya. */
export function usePip() {
  const [win, setWin] = useState<Window | null>(null);
  const [supported, setSupported] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setSupported(!!pipApi()), 0);
    return () => window.clearTimeout(t);
  }, []);
  const open = useCallback(async () => {
    const api = pipApi();
    if (!api) return false;
    if (api.window) {
      api.window.close();
      return true;
    }
    try {
      const w = await api.requestWindow({ width: 300, height: 340 });
      // salin gaya halaman (Tailwind + font) ke jendela baru
      for (const sheet of Array.from(document.styleSheets)) {
        try {
          const style = w.document.createElement("style");
          style.textContent = Array.from(sheet.cssRules, (r) => r.cssText).join("\n");
          w.document.head.appendChild(style);
        } catch {
          if (sheet.href) {
            const link = w.document.createElement("link");
            link.rel = "stylesheet";
            link.href = sheet.href;
            w.document.head.appendChild(link);
          }
        }
      }
      w.document.documentElement.className = document.documentElement.className;
      w.document.documentElement.dataset.theme = "dark";
      w.document.title = "Studio Hours";
      w.document.body.className = "bg-night text-paper";
      w.addEventListener("pagehide", () => setWin(null));
      setWin(w);
      return true;
    } catch {
      return false;
    }
  }, []);
  const close = useCallback(() => win?.close(), [win]);
  return { win, open, close, supported };
}

function Clock({ big }: { big?: boolean }) {
  const left = useStudio((s) => s.left);
  const status = useStudio((s) => s.status);
  const phase = useStudio((s) => s.phase);
  const mode = useStudio((s) => s.mode);
  return (
    <div className="text-center" role="timer" aria-label={`Sisa ${Math.floor(left / 60)} menit ${left % 60} detik`}>
      <p className={cn("tabular font-light leading-none tracking-[-0.045em]", big ? "text-[clamp(5rem,17vw,13rem)]" : "text-[3.4rem]")}>{formatLeft(left)}</p>
      <p className={cn("text-white/50", big ? "mt-4 text-[15px]" : "mt-1 text-[12px]")}>
        <span className={cn("mr-1.5 inline-block h-1.5 w-1.5 rounded-full align-middle", phase === "fokus" ? "bg-lavender" : "bg-[#5fd3a2]", status !== "jalan" && mode !== "bersama" && "opacity-40")} />
        {phaseLabel(status, phase, mode)}
      </p>
    </div>
  );
}

function PlayPause({ className }: { className?: string }) {
  const status = useStudio((s) => s.status);
  const mode = useStudio((s) => s.mode);
  if (mode === "bersama") return null;
  const running = status === "jalan";
  const { start, pause } = useStudio.getState();
  return (
    <button type="button" onClick={running ? pause : start} className={cn("inline-flex h-10 items-center gap-2 rounded-full bg-lavender px-5 text-[14px] font-semibold text-night", className)}>
      {running ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />} {running ? "Jeda" : "Mulai"}
    </button>
  );
}

function MiniTimer() {
  const { progress, mood, index } = useCrystalState();
  const task = useStudio((s) => s.task);
  return (
    <div data-theme="dark" className="flex h-dvh flex-col items-center justify-center gap-3 bg-night p-4 text-paper">
      <KristalSvg seed={crystalSeed(today(), index)} progress={progress} mood={mood} className="h-24 w-auto text-white" />
      <Clock />
      {task && <p className="max-w-full truncate text-[12px] text-white/60">{task}</p>}
      <PlayPause className="h-9 px-4 text-[13px]" />
    </div>
  );
}

export function PipPortal({ win }: { win: Window | null }) {
  if (!win) return null;
  return createPortal(<MiniTimer />, win.document.body);
}

/** Mode Layar: hanya jam, kristal, dan tugas. Untuk monitor yang dibiarkan menyala. */
export function LayarFokus({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { progress, mood, rest, index } = useCrystalState();
  const task = useStudio((s) => s.task);
  const room = useStudio((s) => s.room);
  const sesi = useStudio((s) => s.sesi);
  const { label } = usePresenceCount(room);

  useEffect(() => {
    if (!open) return;
    const el = document.documentElement;
    el.requestFullscreen?.().catch(() => {});
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    const onFs = () => !document.fullscreenElement && onClose();
    window.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFs);
    return () => {
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFs);
      if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div role="dialog" aria-modal="true" aria-label="Mode Layar" className="fixed inset-0 z-[90] flex flex-col bg-night text-paper">
      <span aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-[70vmin] w-[70vmin] -translate-x-1/2 -translate-y-1/2 rounded-full blur-[120px] transition-colors duration-[2s]" style={{ background: rest ? "rgb(95 211 162 / 0.16)" : `rgb(107 53 255 / ${0.14 + progress * 0.22})` }} />
      <header className="relative flex items-center justify-between p-6 text-[13px] text-white/45">
        <span>
          <span className="mr-2 inline-block h-2 w-2 rounded-full bg-[#5fd3a2] align-middle motion-safe:animate-[pulse-dot_2s_infinite]" />
          {label} kreator di lantai ini
        </span>
        <button type="button" onClick={onClose} className="inline-flex h-9 items-center gap-2 rounded-full bg-white/8 px-3.5 font-semibold text-white/70 hover:bg-white/15">
          <Minimize2 className="h-4 w-4" /> Keluar <kbd className="rounded bg-white/10 px-1.5 text-[11px]">Esc</kbd>
        </button>
      </header>
      <div className="relative flex flex-1 flex-col items-center justify-center gap-8 px-6 md:flex-row md:gap-16">
        <div className="h-[34vmin] max-h-[340px] min-h-[160px] motion-safe:animate-[kristal-float_7s_ease-in-out_infinite]">
          <KristalSvg seed={crystalSeed(today(), index)} progress={progress} mood={mood} sheen={rest} className="h-full w-auto text-white" />
        </div>
        <div className="flex flex-col items-center">
          <Clock big />
          {task && <p className="mt-6 max-w-[36ch] text-center font-display text-[1.4rem] font-light text-white/80">{task}</p>}
          <PlayPause className="mt-8" />
        </div>
      </div>
      <footer className="relative p-6 text-center text-[12px] text-white/35">
        {sesi} kristal hari ini · Spasi untuk mulai/jeda
      </footer>
    </div>
  );
}
