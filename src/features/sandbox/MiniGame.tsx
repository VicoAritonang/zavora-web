"use client";

import { useEffect, useRef, useState } from "react";
import { X } from "lucide-react";

/**
 * Engine Sandbox mini (plan/16 §9): "Kos Angker" yang benar-benar bisa
 * dimainkan. Di produksi, build WebGL/HTML5 kreator berjalan di iframe
 * sandbox dari origin terpisah; di sini canvas lokal agar showcase offline.
 */
export default function MiniGame({ onExit }: { onExit: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [score, setScore] = useState(0);
  const [over, setOver] = useState(false);
  const [seed, setSeed] = useState(0);

  useEffect(() => {
    const cv = ref.current!;
    const g = cv.getContext("2d")!;
    const W = 192;
    const H = 108;
    cv.width = W;
    cv.height = H;
    g.imageSmoothingEnabled = false;
    const keys = new Set<string>();
    const player = { x: 30, y: 70 };
    const ghost = { x: 160, y: 30, vx: -0.35, vy: 0.25 };
    let coin = { x: 100, y: 60 };
    let pts = 0;
    let dead = false;
    let raf = 0;
    let touch: { x: number; y: number } | null = null;
    const down = (e: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", " "].includes(e.key)) e.preventDefault();
      keys.add(e.key.toLowerCase());
    };
    const up = (e: KeyboardEvent) => keys.delete(e.key.toLowerCase());
    const pdown = (e: PointerEvent) => {
      const r = cv.getBoundingClientRect();
      touch = { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
    };
    const pup = () => (touch = null);
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    cv.addEventListener("pointerdown", pdown);
    cv.addEventListener("pointermove", (e) => touch && pdown(e));
    window.addEventListener("pointerup", pup);

    const draw = () => {
      // ruang kos
      g.fillStyle = "#1a1423";
      g.fillRect(0, 0, W, H);
      g.fillStyle = "#2a2140";
      for (let x = 0; x < W; x += 16) g.fillRect(x, 0, 8, H * 0.7);
      g.fillStyle = "#3d2c5c";
      g.fillRect(0, H * 0.72, W, H * 0.28);
      g.fillStyle = "#7bc8a4";
      g.fillRect(150, 18, 22, 28);
      g.fillStyle = "#12131a";
      g.fillRect(154, 22, 14, 20);
      g.fillStyle = "#f6d186";
      g.fillText?.("13", 155, 35);
      // koin (uang kos)
      g.fillStyle = "#f6d186";
      g.fillRect(coin.x - 3, coin.y - 3, 6, 6);
      g.fillStyle = "#ef8354";
      g.fillRect(coin.x - 1, coin.y - 1, 2, 2);
      // pemain
      g.fillStyle = "#f6d186";
      g.fillRect(player.x - 4, player.y - 8, 8, 8);
      g.fillStyle = "#6b35ff";
      g.fillRect(player.x - 4, player.y, 8, 6);
      g.fillStyle = "#12131a";
      g.fillRect(player.x - 2, player.y - 6, 1, 2);
      g.fillRect(player.x + 1, player.y - 6, 1, 2);
      // hantu
      const bob = Math.sin(performance.now() / 300) * 2;
      g.globalAlpha = 0.85;
      g.fillStyle = "#f4f2ee";
      g.fillRect(ghost.x - 6, ghost.y - 7 + bob, 12, 12);
      g.fillRect(ghost.x - 6, ghost.y + 5 + bob, 3, 3);
      g.fillRect(ghost.x + 3, ghost.y + 5 + bob, 3, 3);
      g.globalAlpha = 1;
      g.fillStyle = "#12131a";
      g.fillRect(ghost.x - 3, ghost.y - 3 + bob, 2, 3);
      g.fillRect(ghost.x + 1, ghost.y - 3 + bob, 2, 3);
    };

    const loop = () => {
      if (!dead) {
        const sp = 1.3;
        let dx = 0;
        let dy = 0;
        if (keys.has("a") || keys.has("arrowleft")) dx -= sp;
        if (keys.has("d") || keys.has("arrowright")) dx += sp;
        if (keys.has("w") || keys.has("arrowup")) dy -= sp;
        if (keys.has("s") || keys.has("arrowdown")) dy += sp;
        if (touch) {
          const tx = touch.x - player.x;
          const ty = touch.y - player.y;
          const d = Math.hypot(tx, ty) || 1;
          if (d > 2) {
            dx = (tx / d) * sp;
            dy = (ty / d) * sp;
          }
        }
        player.x = Math.max(6, Math.min(W - 6, player.x + dx));
        player.y = Math.max(12, Math.min(H - 8, player.y + dy));
        // hantu mengejar pelan, makin cepat tiap koin
        const ax = player.x - ghost.x;
        const ay = player.y - ghost.y;
        const ad = Math.hypot(ax, ay) || 1;
        const gs = 0.35 + pts * 0.06;
        ghost.vx += ((ax / ad) * gs - ghost.vx) * 0.04;
        ghost.vy += ((ay / ad) * gs - ghost.vy) * 0.04;
        ghost.x += ghost.vx;
        ghost.y += ghost.vy;
        if (Math.hypot(player.x - coin.x, player.y - coin.y) < 8) {
          pts++;
          setScore(pts);
          coin = { x: 20 + Math.random() * (W - 40), y: 20 + Math.random() * (H - 40) };
        }
        if (Math.hypot(player.x - ghost.x, player.y - ghost.y) < 8) {
          dead = true;
          setOver(true);
        }
      }
      draw();
      raf = requestAnimationFrame(loop);
    };
    loop();
    cv.focus();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
      window.removeEventListener("pointerup", pup);
    };
  }, [seed]);

  return (
    <div className="relative h-full w-full bg-[#1a1423]">
      <canvas ref={ref} tabIndex={0} aria-label="Game Kos Angker. Gerak dengan WASD atau sentuh layar." className="h-full w-full touch-none outline-none [image-rendering:pixelated]" />
      <div className="pointer-events-none absolute left-2 top-2 font-mono text-[11px] font-bold text-[#f6d186]">UANG KOS: Rp{(score * 50).toLocaleString("id-ID")}rb</div>
      <button type="button" onClick={onExit} aria-label="Keluar dari game" className="absolute right-2 top-2 inline-flex h-7 w-7 items-center justify-center rounded bg-black/50 text-white">
        <X className="h-4 w-4" />
      </button>
      {over && (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-black/70 font-mono text-white">
          <p className="text-sm font-bold text-[#ef8354]">DITAGIH HANTU!</p>
          <p className="text-[11px]">Terkumpul Rp{(score * 50).toLocaleString("id-ID")}rb</p>
          <button
            type="button"
            onClick={() => {
              setOver(false);
              setScore(0);
              setSeed((s) => s + 1);
            }}
            className="mt-1 rounded bg-[#7bc8a4] px-3 py-1 text-[11px] font-bold text-[#12131a]"
          >
            MAIN LAGI
          </button>
        </div>
      )}
    </div>
  );
}
