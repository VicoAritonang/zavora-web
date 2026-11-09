"use client";

import { useEffect, useRef } from "react";
import { lamp } from "@/lib/theme/lamp";
import { useUI } from "@/lib/stores/ui";

const REST = 44;
const TRIGGER = 34;

/**
 * Tali lampu: pengganti tombol tema. Selalu berayun pelan tertiup angin,
 * bisa ditarik, diklik, atau ditekan dari keyboard.
 */
export function LampCord() {
  const theme = useUI((s) => s.theme);
  const button = useRef<HTMLButtonElement>(null);
  const bead = useRef<HTMLSpanElement>(null);
  const line = useRef<SVGPathElement>(null);

  useEffect(() => {
    const btn = button.current;
    const b = bead.current;
    const l = line.current;
    if (!btn || !b || !l) return;

    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let py = 0, vy = 0, px = 0, vx = 0;
    let dragging = false, moved = false, swallowClick = false;
    let startX = 0, startY = 0, raf = 0, last = performance.now();

    const draw = () => {
      const len = REST + py;
      b.style.transform = `translate3d(${px}px,${len}px,0) rotate(${-27 + px * 1.1}deg)`;
      l.setAttribute("d", `M0 0Q${(px * 0.25).toFixed(1)} ${(len * 0.6).toFixed(1)} ${px.toFixed(1)} ${(len - 5).toFixed(1)}`);
      lamp.sway = px;
      lamp.pull = py;
    };

    const frame = (now: number) => {
      const dt = Math.min(0.032, (now - last) / 1000);
      last = now;
      if (!dragging) {
        const t = now / 1000;
        const wind = calm ? 0 : Math.sin(t * 0.8) * 3.4 + Math.sin(t * 2.1 + 1.3) * 1.5;
        vy += (-210 * py - 13 * vy) * dt;
        py += vy * dt;
        vx += (-46 * (px - wind) - 2.6 * vx) * dt;
        px += vx * dt;
      }
      draw();
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);

    const flip = () => {
      const ui = useUI.getState();
      ui.setTheme(ui.theme === "dark" ? "light" : "dark");
    };
    const tug = () => {
      vy = 340;
      vx += (Math.random() < 0.5 ? -1 : 1) * 110;
      window.setTimeout(flip, 90);
    };

    const down = (e: PointerEvent) => {
      dragging = true;
      moved = false;
      startX = e.clientX;
      startY = e.clientY;
      btn.setPointerCapture(e.pointerId);
    };
    const move = (e: PointerEvent) => {
      if (!dragging) return;
      const dy = Math.max(0, e.clientY - startY);
      const dx = e.clientX - startX;
      if (dy + Math.abs(dx) > 4) moved = true;
      py = dy < 60 ? dy : 60 + (dy - 60) * 0.35;
      px = dx * 0.35;
    };
    const up = () => {
      if (!dragging) return;
      dragging = false;
      swallowClick = true;
      if (!moved) tug();
      else if (py > TRIGGER) {
        vy = -80;
        flip();
      }
    };
    const click = () => {
      if (swallowClick) {
        swallowClick = false;
        return;
      }
      tug();
    };
    // Tema yang diganti dari tempat lain (Zavai, setelan OS) tetap menggoyang lampunya.
    const shake = () => {
      if (!dragging) vx += 150;
    };

    btn.addEventListener("pointerdown", down);
    btn.addEventListener("pointermove", move);
    btn.addEventListener("pointerup", up);
    btn.addEventListener("pointercancel", up);
    btn.addEventListener("click", click);
    window.addEventListener("zavora:world", shake);
    return () => {
      cancelAnimationFrame(raf);
      btn.removeEventListener("pointerdown", down);
      btn.removeEventListener("pointermove", move);
      btn.removeEventListener("pointerup", up);
      btn.removeEventListener("pointercancel", up);
      btn.removeEventListener("click", click);
      window.removeEventListener("zavora:world", shake);
    };
  }, []);

  return (
    <button
      ref={button}
      type="button"
      data-zv-cord
      aria-label={theme === "dark" ? "Mode terang" : "Mode malam"}
      title="Tarik talinya"
      className="lamp-cord relative h-16 w-12 shrink-0 self-start rounded-xl"
    >
      <svg aria-hidden="true" className="pointer-events-none absolute left-1/2 top-0 h-px w-px overflow-visible">
        <path ref={line} className="lamp-line" />
      </svg>
      <span ref={bead} data-zv-bead aria-hidden="true" className="lamp-bead" />
    </button>
  );
}
