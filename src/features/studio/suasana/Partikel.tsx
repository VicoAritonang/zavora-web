"use client";

import { useEffect, useRef } from "react";
import { cn, prefersReducedMotion } from "@/lib/utils";
import type { FxId } from "./tema";

/**
 * Partikel suasana di satu kanvas 2D di belakang halaman: debu di berkas
 * cahaya perpustakaan, uap kopi, daun jatuh dan kunang-kunang, lampu kota
 * dari jendela kereta, rumus yang melayang di meja belajar, potongan kode di
 * meja kerja. Berhenti saat tab tersembunyi, tidak berjalan sama sekali bila
 * pengguna memilih gerak minimal.
 */

interface Sim {
  step: (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number, t: number) => void;
}
type Make = (a: string, b: string, malam: boolean) => Sim;

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(xs: readonly T[]) => xs[Math.floor(Math.random() * xs.length)];
const dens = (w: number, h: number, per: number) => Math.max(8, Math.min(140, Math.round((w * h) / per)));

// ── Perpustakaan: berkas cahaya jendela, debu, huruf yang naik ─────────
const debu: Make = (a, b) => {
  type M = { x: number; y: number; r: number; vx: number; vy: number; ph: number };
  type G = { x: number; y: number; ch: string; life: number; rot: number };
  const motes: M[] = [];
  const glyphs: G[] = [];
  const CH = ["a", "ℵ", "π", "∑", "λ", "Ж", "あ", "ꦲ", "§", "¶", "∫", "Ω", "ب", "ॐ"];
  let next = 1;
  return {
    step(ctx, w, h, dt, t) {
      ctx.clearRect(0, 0, w, h);
      if (!motes.length) for (let i = 0; i < dens(w, h, 9000); i++) motes.push({ x: rnd(0, w), y: rnd(0, h), r: rnd(0.5, 1.8), vx: rnd(-5, 5), vy: rnd(-4, 3), ph: rnd(0, 9) });
      // dua berkas cahaya miring dari jendela tinggi
      for (const [x0, k] of [[w * 0.18, 1], [w * 0.62, 0.7]] as const) {
        const g = ctx.createLinearGradient(x0, 0, x0 + h * 0.5, h);
        g.addColorStop(0, `${a}26`);
        g.addColorStop(1, `${a}00`);
        ctx.fillStyle = g;
        ctx.globalAlpha = 0.55 * k * (0.85 + 0.15 * Math.sin(t * 0.3 + x0));
        ctx.beginPath();
        ctx.moveTo(x0, 0);
        ctx.lineTo(x0 + w * 0.12, 0);
        ctx.lineTo(x0 + w * 0.12 + h * 0.55, h);
        ctx.lineTo(x0 + h * 0.4, h);
        ctx.closePath();
        ctx.fill();
      }
      for (const m of motes) {
        m.x += (m.vx + Math.sin(t * 0.4 + m.ph) * 4) * dt;
        m.y += (m.vy + Math.cos(t * 0.3 + m.ph) * 3) * dt;
        if (m.x < -5) m.x = w + 5;
        if (m.x > w + 5) m.x = -5;
        if (m.y < -5) m.y = h + 5;
        if (m.y > h + 5) m.y = -5;
        ctx.globalAlpha = 0.18 + 0.3 * (0.5 + 0.5 * Math.sin(t * 1.4 + m.ph));
        ctx.fillStyle = a;
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
        ctx.fill();
      }
      next -= dt;
      if (next <= 0 && glyphs.length < 7) {
        glyphs.push({ x: rnd(w * 0.08, w * 0.92), y: h + 20, ch: pick(CH), life: 0, rot: rnd(-0.3, 0.3) });
        next = rnd(1.8, 3.6);
      }
      ctx.font = `italic 300 ${Math.max(18, w / 60)}px Georgia, serif`;
      ctx.textAlign = "center";
      for (let i = glyphs.length - 1; i >= 0; i--) {
        const g = glyphs[i];
        g.life += dt;
        g.y -= 22 * dt;
        if (g.life > 11) {
          glyphs.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.translate(g.x + Math.sin(g.life * 0.7) * 10, g.y);
        ctx.rotate(g.rot + Math.sin(g.life * 0.5) * 0.15);
        ctx.globalAlpha = Math.min(1, g.life / 2, (11 - g.life) / 3) * 0.22;
        ctx.fillStyle = b;
        ctx.fillText(g.ch, 0, 0);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    },
  };
};

// ── Kafe: uap kopi yang meliuk dan bokeh lampu hangat ─────────────────
const uap: Make = (a, b) => {
  type W = { x: number; y: number; life: number; amp: number; ph: number; len: number };
  type B = { x: number; y: number; r: number; v: number; ph: number };
  const wisps: W[] = [];
  const bokeh: B[] = [];
  let next = 0;
  return {
    step(ctx, w, h, dt, t) {
      ctx.clearRect(0, 0, w, h);
      if (!bokeh.length) for (let i = 0; i < dens(w, h, 60000); i++) bokeh.push({ x: rnd(0, w), y: rnd(0, h), r: rnd(14, 46), v: rnd(3, 9), ph: rnd(0, 9) });
      for (const k of bokeh) {
        k.x += Math.sin(t * 0.1 + k.ph) * k.v * dt;
        k.y -= k.v * 0.4 * dt;
        if (k.y < -k.r) k.y = h + k.r;
        const g = ctx.createRadialGradient(k.x, k.y, 0, k.x, k.y, k.r);
        g.addColorStop(0, `${a}33`);
        g.addColorStop(1, `${a}00`);
        ctx.globalAlpha = 0.35 + 0.25 * Math.sin(t * 0.6 + k.ph);
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(k.x, k.y, k.r, 0, Math.PI * 2);
        ctx.fill();
      }
      next -= dt;
      if (next <= 0 && wisps.length < 9) {
        wisps.push({ x: rnd(w * 0.05, w * 0.95), y: h - rnd(0, h * 0.1), life: 0, amp: rnd(10, 26), ph: rnd(0, 9), len: rnd(90, 180) });
        next = rnd(0.5, 1.3);
      }
      ctx.lineCap = "round";
      for (let i = wisps.length - 1; i >= 0; i--) {
        const s = wisps[i];
        s.life += dt;
        if (s.life > 7) {
          wisps.splice(i, 1);
          continue;
        }
        const base = s.y - s.life * 38;
        ctx.globalAlpha = Math.min(1, s.life / 1.5, (7 - s.life) / 2.5) * 0.16;
        ctx.strokeStyle = b;
        ctx.lineWidth = 2.2 + s.life * 0.6;
        ctx.beginPath();
        for (let j = 0; j <= 14; j++) {
          const yy = base - (j / 14) * s.len;
          const xx = s.x + Math.sin(j * 0.55 + t * 1.6 + s.ph) * s.amp * (j / 14);
          if (j) ctx.lineTo(xx, yy);
          else ctx.moveTo(xx, yy);
        }
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    },
  };
};

// ── Taman: daun jatuh, kunang-kunang di malam hari, burung lewat ───────
const daun: Make = (a, b, malam) => {
  type L = { x: number; y: number; s: number; v: number; rot: number; vr: number; ph: number; c: string };
  type F = { x: number; y: number; ph: number; vx: number; vy: number };
  type Bird = { x: number; y: number; v: number; s: number; ph: number };
  const leaves: L[] = [];
  const flies: F[] = [];
  const birds: Bird[] = [];
  let nextBird = rnd(4, 8);
  const colors = [a, "#8cc063", "#d9b45a", "#6f9f4d"];
  const spawn = (l: L, w: number, h: number, first: boolean) => {
    l.x = rnd(-40, w);
    l.y = first ? rnd(0, h) : rnd(-60, -10);
    l.s = rnd(5, 11);
    l.v = rnd(18, 42);
    l.rot = rnd(0, 6);
    l.vr = rnd(-1.6, 1.6);
    l.ph = rnd(0, 9);
    l.c = pick(colors);
  };
  return {
    step(ctx, w, h, dt, t) {
      ctx.clearRect(0, 0, w, h);
      if (!leaves.length) {
        for (let i = 0; i < dens(w, h, malam ? 60000 : 30000); i++) {
          leaves.push({} as L);
          spawn(leaves[i], w, h, true);
        }
        if (malam) for (let i = 0; i < dens(w, h, 22000); i++) flies.push({ x: rnd(0, w), y: rnd(h * 0.3, h), ph: rnd(0, 9), vx: rnd(-8, 8), vy: rnd(-6, 6) });
      }
      for (const l of leaves) {
        l.y += l.v * dt;
        l.x += (Math.sin(t * 0.8 + l.ph) * 26 + 10) * dt;
        l.rot += l.vr * dt;
        if (l.y > h + 20) spawn(l, w, h, false);
        ctx.save();
        ctx.translate(l.x, l.y);
        ctx.rotate(l.rot);
        ctx.scale(1, 0.55 + 0.45 * Math.abs(Math.sin(t * 1.5 + l.ph)));
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = l.c;
        ctx.beginPath();
        ctx.moveTo(-l.s, 0);
        ctx.quadraticCurveTo(0, -l.s * 0.7, l.s, 0);
        ctx.quadraticCurveTo(0, l.s * 0.7, -l.s, 0);
        ctx.fill();
        ctx.restore();
      }
      for (const f of flies) {
        f.x += (f.vx + Math.sin(t + f.ph) * 10) * dt;
        f.y += (f.vy + Math.cos(t * 0.8 + f.ph) * 8) * dt;
        if (f.x < 0 || f.x > w) f.vx *= -1;
        if (f.y < h * 0.2 || f.y > h) f.vy *= -1;
        const k = Math.max(0, Math.sin(t * 1.7 + f.ph));
        const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, 10);
        g.addColorStop(0, b);
        g.addColorStop(1, `${b}00`);
        ctx.globalAlpha = k * 0.85;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(f.x, f.y, 10, 0, Math.PI * 2);
        ctx.fill();
      }
      nextBird -= dt;
      if (nextBird <= 0 && !malam) {
        const n = Math.floor(rnd(2, 5));
        const y = rnd(h * 0.06, h * 0.3);
        for (let i = 0; i < n; i++) birds.push({ x: -30 - i * 26, y: y + (i % 2) * 14, v: rnd(70, 95), s: rnd(5, 8), ph: rnd(0, 9) });
        nextBird = rnd(12, 22);
      }
      ctx.strokeStyle = "#0b1a12";
      ctx.lineWidth = 1.6;
      for (let i = birds.length - 1; i >= 0; i--) {
        const k = birds[i];
        k.x += k.v * dt;
        if (k.x > w + 40) {
          birds.splice(i, 1);
          continue;
        }
        const flap = Math.sin(t * 9 + k.ph) * k.s * 0.6;
        ctx.globalAlpha = 0.55;
        ctx.beginPath();
        ctx.moveTo(k.x - k.s, k.y - flap);
        ctx.lineTo(k.x, k.y);
        ctx.lineTo(k.x + k.s, k.y - flap);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    },
  };
};

// ── Kereta malam: lampu kota melintas, tiang listrik, bintang ──────────
const lampu: Make = (a, b) => {
  type S = { x: number; y: number; len: number; v: number; c: string; z: number };
  const streaks: S[] = [];
  const stars: { x: number; y: number; r: number; ph: number }[] = [];
  let pole = rnd(1, 3);
  let poleX = -1;
  const spawn = (s: S, w: number, h: number, first: boolean) => {
    s.z = Math.random();
    s.x = first ? rnd(0, w) : w + rnd(10, 300);
    s.y = rnd(h * 0.45, h * 0.95);
    s.len = 8 + s.z * 60;
    s.v = 120 + s.z * 520;
    s.c = Math.random() < 0.7 ? a : pick([b, "#ff8a6b", "#ffffff"]);
  };
  return {
    step(ctx, w, h, dt, t) {
      ctx.clearRect(0, 0, w, h);
      if (!streaks.length) {
        for (let i = 0; i < dens(w, h, 14000); i++) {
          streaks.push({} as S);
          spawn(streaks[i], w, h, true);
        }
        for (let i = 0; i < dens(w, h, 16000); i++) stars.push({ x: rnd(0, w), y: rnd(0, h * 0.4), r: rnd(0.4, 1.3), ph: rnd(0, 9) });
      }
      for (const s of stars) {
        ctx.globalAlpha = 0.25 + 0.35 * (0.5 + 0.5 * Math.sin(t * 0.9 + s.ph));
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(s.x, s.y, s.r, s.r);
      }
      // bukit jauh, bergeser pelan
      ctx.globalAlpha = 0.5;
      ctx.fillStyle = "#0a0d22";
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w + 40; x += 40) ctx.lineTo(x, h * 0.62 + Math.sin((x + t * 18) * 0.006) * h * 0.05 + Math.sin((x + t * 18) * 0.017) * h * 0.02);
      ctx.lineTo(w, h);
      ctx.fill();
      ctx.lineCap = "round";
      for (const s of streaks) {
        s.x -= s.v * dt;
        if (s.x + s.len < 0) spawn(s, w, h, false);
        ctx.globalAlpha = 0.18 + s.z * 0.55;
        ctx.strokeStyle = s.c;
        ctx.lineWidth = 1 + s.z * 2;
        ctx.beginPath();
        ctx.moveTo(s.x, s.y);
        ctx.lineTo(s.x + s.len, s.y);
        ctx.stroke();
      }
      pole -= dt;
      if (pole <= 0 && poleX < 0) {
        poleX = w + 40;
        pole = rnd(2.5, 5);
      }
      if (poleX >= -40) {
        poleX -= 1500 * dt;
        ctx.globalAlpha = 0.35;
        ctx.fillStyle = "#020309";
        ctx.fillRect(poleX, 0, 14, h);
        ctx.fillRect(poleX - 30, h * 0.12, 74, 6);
        if (poleX < -40) poleX = -1;
      }
      ctx.globalAlpha = 1;
    },
  };
};

// ── Meja belajar: rumus melayang dan pesawat kertas ────────────────────
const rumus: Make = (a, b) => {
  type R = { x: number; y: number; txt: string; life: number; max: number; s: number };
  type P = { x: number; y: number; t: number; dir: number; y0: number };
  const RUMUS = ["E = mc²", "a² + b² = c²", "∫ f(x) dx", "√2", "Δv / Δt", "H₂O", "π r²", "sin²θ + cos²θ = 1", "f(x) = ax + b", "∑ n", "PV = nRT", "log₂ 8 = 3", "x̄", "n!", "λ = c / f"];
  const items: R[] = [];
  let plane: P | null = null;
  let nextPlane = rnd(3, 6);
  let next = 0;
  return {
    step(ctx, w, h, dt, t) {
      ctx.clearRect(0, 0, w, h);
      next -= dt;
      if (next <= 0 && items.length < Math.max(5, Math.round(w / 180))) {
        items.push({ x: rnd(w * 0.06, w * 0.9), y: rnd(h * 0.1, h * 0.95), txt: pick(RUMUS), life: 0, max: rnd(9, 14), s: rnd(13, 20) });
        next = rnd(0.8, 1.8);
      }
      ctx.textAlign = "left";
      for (let i = items.length - 1; i >= 0; i--) {
        const r = items[i];
        r.life += dt;
        r.y -= 6 * dt;
        if (r.life > r.max) {
          items.splice(i, 1);
          continue;
        }
        ctx.font = `italic ${r.s}px Georgia, serif`;
        ctx.globalAlpha = Math.min(1, r.life / 2, (r.max - r.life) / 2) * 0.17;
        ctx.fillStyle = i % 3 ? a : b;
        // tulisan muncul huruf demi huruf, seperti ditulis tangan
        ctx.fillText(r.txt.slice(0, Math.ceil(Math.min(1, r.life / 2.2) * r.txt.length)), r.x, r.y);
      }
      nextPlane -= dt;
      if (!plane && nextPlane <= 0) {
        const dir = Math.random() < 0.5 ? 1 : -1;
        plane = { x: dir > 0 ? -40 : w + 40, y: rnd(h * 0.15, h * 0.45), y0: 0, t: 0, dir };
        plane.y0 = plane.y;
      }
      if (plane) {
        plane.t += dt;
        plane.x += plane.dir * 120 * dt;
        plane.y = plane.y0 + Math.sin(plane.t * 1.3) * 26 + plane.t * 8;
        const ang = Math.atan2(Math.cos(plane.t * 1.3) * 26 * 1.3 + 8, plane.dir * 120);
        ctx.save();
        ctx.translate(plane.x, plane.y);
        ctx.rotate(ang);
        ctx.globalAlpha = 0.5;
        ctx.fillStyle = "#f4efe2";
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(-12, -8);
        ctx.lineTo(-6, 0);
        ctx.lineTo(-12, 6);
        ctx.closePath();
        ctx.fill();
        ctx.globalAlpha = 0.25;
        ctx.fillStyle = "#000";
        ctx.beginPath();
        ctx.moveTo(16, 0);
        ctx.lineTo(-6, 0);
        ctx.lineTo(-12, 6);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        if (plane.x < -60 || plane.x > w + 60) {
          plane = null;
          nextPlane = rnd(8, 16);
        }
      }
      void t;
      ctx.globalAlpha = 1;
    },
  };
};

// ── Meja kerja: potongan kode turun pelan, kursor berkedip ─────────────
const kode: Make = (a, b) => {
  type C = { x: number; y: number; txt: string; v: number; z: number };
  const SNIP = ["{ }", "</>", "=>", "fn()", "0 1", "[ ]", ";", "git push", "npm run", "&&", "await", "const", "#7ee0c3", "if (fokus)", "// TODO", "ship it"];
  const cols: C[] = [];
  return {
    step(ctx, w, h, dt, t) {
      ctx.clearRect(0, 0, w, h);
      if (!cols.length) for (let i = 0; i < dens(w, h, 26000); i++) cols.push({ x: rnd(0, w), y: rnd(-h, h), txt: pick(SNIP), v: rnd(8, 22), z: Math.random() });
      ctx.textAlign = "left";
      for (const c of cols) {
        c.y += c.v * dt;
        if (c.y > h + 20) {
          c.y = rnd(-120, -20);
          c.x = rnd(0, w);
          c.txt = pick(SNIP);
        }
        ctx.font = `${11 + c.z * 6}px ui-monospace, SFMono-Regular, Menlo, monospace`;
        ctx.globalAlpha = 0.06 + c.z * 0.14;
        ctx.fillStyle = c.z > 0.7 ? b : a;
        ctx.fillText(c.txt, c.x, c.y);
      }
      // kursor besar di pojok, berkedip seperti terminal yang menunggu
      if (Math.floor(t * 1.6) % 2 === 0) {
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = a;
        ctx.fillRect(w - 64, h - 72, 12, 22);
      }
      ctx.globalAlpha = 1;
    },
  };
};

const MAKERS: Record<FxId, Make> = { debu, uap, daun, lampu, rumus, kode };

export function Partikel({ fx, a, b, malam = false, className }: { fx: FxId; a: string; b: string; malam?: boolean; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || prefersReducedMotion()) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const sim = MAKERS[fx](a, b, malam);
    let raf = 0;
    let last = performance.now();
    let w = 0;
    let h = 0;
    const resize = () => {
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!document.hidden) sim.step(ctx, w, h, dt, now / 1000);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, [fx, a, b, malam]);
  return <canvas ref={ref} aria-hidden className={cn("pointer-events-none h-full w-full", className)} />;
}
