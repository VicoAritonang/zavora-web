"use client";

import { useEffect, useRef } from "react";
import { cn, prefersReducedMotion } from "@/lib/utils";
import type { FxKind } from "./themes";

/**
 * Efek suasana Trend di kanvas 2D: hujan + petir, kelelawar + bara, daun
 * gugur, salju, konfeti, kembang api. Satu kanvas, tanpa WebGL, berhenti saat
 * tab tersembunyi atau kanvas di luar layar, dan tidak berjalan sama sekali
 * bila pengguna memilih gerak minimal.
 */

interface Sim {
  step: (ctx: CanvasRenderingContext2D, w: number, h: number, dt: number, t: number) => void;
}
type Make = (colors: string[], k: number) => Sim;

const rnd = (a: number, b: number) => a + Math.random() * (b - a);
const pick = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

// ── Hujan ───────────────────────────────────────────────────────────
const rain: Make = (colors, k) => {
  type Drop = { x: number; y: number; z: number; len: number; v: number; c: string };
  const drops: Drop[] = [];
  const ripples: { x: number; y: number; r: number; a: number }[] = [];
  const wind = 0.16;
  let flash = 0;
  let nextBolt = rnd(2.5, 5);
  let bolt: [number, number][] = [];
  const spawn = (d: Drop, w: number, h: number, first: boolean) => {
    d.z = Math.random();
    d.x = rnd(-100, w + 40);
    d.y = first ? rnd(0, h) : rnd(-h * 0.3, -20);
    d.len = 10 + d.z * 24;
    d.v = 620 + d.z * 760;
    d.c = pick(colors);
  };
  const makeBolt = (w: number, h: number) => {
    const pts: [number, number][] = [];
    let x = rnd(w * 0.2, w * 0.85);
    for (let y = 0; y < h * 0.62; y += rnd(14, 34)) {
      pts.push([x, y]);
      x += rnd(-26, 26);
    }
    return pts;
  };
  return {
    step(ctx, w, h, dt) {
      ctx.clearRect(0, 0, w, h);
      if (!drops.length) for (let i = 0; i < 80 * k; i++) { drops.push({} as Drop); spawn(drops[i], w, h, true); }
      ctx.lineCap = "round";
      for (const d of drops) {
        d.y += d.v * dt;
        d.x += d.v * wind * dt;
        if (d.y > h) {
          if (d.z > 0.55 && ripples.length < 36) ripples.push({ x: d.x, y: h - rnd(0, h * 0.14), r: 0, a: 0.55 });
          spawn(d, w, h, false);
        }
        ctx.globalAlpha = 0.14 + d.z * 0.5;
        ctx.strokeStyle = d.c;
        ctx.lineWidth = 0.6 + d.z * 1.1;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - d.len * wind, d.y - d.len);
        ctx.stroke();
      }
      ctx.lineWidth = 1;
      for (let i = ripples.length - 1; i >= 0; i--) {
        const r = ripples[i];
        r.r += 34 * dt;
        r.a -= 0.8 * dt;
        if (r.a <= 0) {
          ripples.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = r.a;
        ctx.strokeStyle = colors[0];
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, r.r, r.r * 0.28, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
      if (k >= 2) {
        nextBolt -= dt;
        if (nextBolt <= 0) {
          flash = 1;
          bolt = makeBolt(w, h);
          nextBolt = rnd(5, 11);
        }
      }
      if (flash > 0) {
        ctx.globalAlpha = flash * 0.22;
        ctx.fillStyle = "#dfe9ff";
        ctx.fillRect(0, 0, w, h);
        ctx.globalAlpha = Math.min(1, flash * 1.4);
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        bolt.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
        ctx.stroke();
        flash -= dt * (flash > 0.6 ? 6 : 2.4);
      }
      ctx.globalAlpha = 1;
    },
  };
};

// ── Malam Seram: bulan, kabut, bara, kelelawar ──────────────────────
const bats: Make = (colors, k) => {
  type Ember = { x: number; y: number; v: number; r: number; ph: number; c: string };
  type Bat = { x: number; y: number; s: number; v: number; ph: number; dir: number };
  const embers: Ember[] = [];
  const flock: Bat[] = [];
  const spawnEmber = (e: Ember, w: number, h: number, first: boolean) => {
    e.x = rnd(0, w);
    e.y = first ? rnd(0, h) : h + 10;
    e.v = rnd(18, 60);
    e.r = rnd(0.8, 2.4);
    e.ph = rnd(0, 10);
    e.c = pick(colors);
  };
  const spawnBat = (b: Bat, w: number, h: number, first: boolean) => {
    b.dir = Math.random() < 0.5 ? 1 : -1;
    b.x = first ? rnd(0, w) : b.dir > 0 ? -60 : w + 60;
    b.y = rnd(h * 0.08, h * 0.6);
    b.s = rnd(9, 22);
    b.v = rnd(60, 130);
    b.ph = rnd(0, 10);
  };
  return {
    step(ctx, w, h, dt, t) {
      ctx.clearRect(0, 0, w, h);
      if (!embers.length) {
        for (let i = 0; i < 36 * k; i++) { embers.push({} as Ember); spawnEmber(embers[i], w, h, true); }
        for (let i = 0; i < 2 + k * 2; i++) { flock.push({} as Bat); spawnBat(flock[i], w, h, true); }
      }
      // bulan
      const mx = w * 0.8;
      const my = h * 0.26;
      const mr = Math.min(w, h) * 0.11;
      const g = ctx.createRadialGradient(mx, my, mr * 0.6, mx, my, mr * 3.2);
      g.addColorStop(0, `${colors[1]}55`);
      g.addColorStop(1, "transparent");
      ctx.fillStyle = g;
      ctx.fillRect(mx - mr * 3.2, my - mr * 3.2, mr * 6.4, mr * 6.4);
      ctx.globalAlpha = 0.9;
      ctx.fillStyle = colors[1];
      ctx.beginPath();
      ctx.arc(mx, my, mr, 0, Math.PI * 2);
      ctx.fill();
      // kabut
      for (let i = 0; i < 4; i++) {
        const fx = ((t * (8 + i * 5) + i * w * 0.3) % (w + 400)) - 200;
        const fy = h * (0.55 + i * 0.12);
        const fg = ctx.createRadialGradient(fx, fy, 0, fx, fy, 260);
        fg.addColorStop(0, `${colors[0]}1c`);
        fg.addColorStop(1, "transparent");
        ctx.globalAlpha = 1;
        ctx.fillStyle = fg;
        ctx.fillRect(fx - 260, fy - 260, 520, 520);
      }
      for (const e of embers) {
        e.y -= e.v * dt;
        e.x += Math.sin(t * 1.6 + e.ph) * 14 * dt;
        if (e.y < -10) spawnEmber(e, w, h, false);
        const fl = 0.55 + 0.45 * Math.sin(t * 9 + e.ph * 3);
        ctx.fillStyle = e.c;
        ctx.globalAlpha = 0.18 * fl;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r * 3.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 0.9 * fl;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = "#050208";
      for (const b of flock) {
        b.x += b.v * b.dir * dt;
        const y = b.y + Math.sin(t * 2 + b.ph) * 16;
        if (b.x < -80 || b.x > w + 80) spawnBat(b, w, h, false);
        const f = Math.sin(t * 15 + b.ph);
        const s = b.s;
        ctx.save();
        ctx.translate(b.x, y);
        ctx.scale(b.dir, 1);
        ctx.beginPath();
        for (const side of [-1, 1]) {
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(side * s * 0.5, -s * 0.55 * f - s * 0.15, side * s, -s * 0.35 * f);
          ctx.quadraticCurveTo(side * s * 0.72, s * 0.02, side * s * 0.55, s * 0.18);
          ctx.quadraticCurveTo(side * s * 0.32, s * 0.04, 0, s * 0.26);
        }
        ctx.fill();
        ctx.beginPath();
        ctx.ellipse(0, s * 0.08, s * 0.13, s * 0.24, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    },
  };
};

// ── Daun gugur ──────────────────────────────────────────────────────
const leaves: Make = (colors, k) => {
  type Leaf = { x: number; y: number; s: number; rot: number; vr: number; ph: number; v: number; c: string };
  const list: Leaf[] = [];
  const spawn = (l: Leaf, w: number, h: number, first: boolean) => {
    l.x = rnd(-w * 0.2, w);
    l.y = first ? rnd(-20, h) : rnd(-80, -20);
    l.s = rnd(7, 17);
    l.rot = rnd(0, Math.PI * 2);
    l.vr = rnd(-2, 2);
    l.ph = rnd(0, 10);
    l.v = rnd(36, 84);
    l.c = pick(colors);
  };
  return {
    step(ctx, w, h, dt, t) {
      ctx.clearRect(0, 0, w, h);
      if (!list.length) for (let i = 0; i < 14 * k; i++) { list.push({} as Leaf); spawn(list[i], w, h, true); }
      for (const l of list) {
        l.y += l.v * dt;
        l.x += (Math.sin(t * 1.1 + l.ph) * 46 + 34) * dt;
        l.rot += l.vr * dt;
        if (l.y > h + 30 || l.x > w + 40) spawn(l, w, h, false);
        const s = l.s;
        ctx.save();
        ctx.translate(l.x, l.y);
        ctx.rotate(l.rot);
        ctx.scale(1, Math.cos(t * 2.2 + l.ph));
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = l.c;
        ctx.beginPath();
        ctx.moveTo(0, -s);
        ctx.quadraticCurveTo(s * 0.85, -s * 0.15, 0, s);
        ctx.quadraticCurveTo(-s * 0.85, -s * 0.15, 0, -s);
        ctx.fill();
        ctx.globalAlpha = 0.35;
        ctx.strokeStyle = "#000";
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(0, -s * 0.85);
        ctx.lineTo(0, s * 1.25);
        ctx.stroke();
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    },
  };
};

// ── Salju ───────────────────────────────────────────────────────────
const snow: Make = (colors, k) => {
  type Flake = { x: number; y: number; r: number; v: number; ph: number; sw: number; c: string };
  const list: Flake[] = [];
  const spawn = (f: Flake, w: number, h: number, first: boolean) => {
    f.r = Math.pow(Math.random(), 2.2) * 3.2 + 0.6;
    f.x = rnd(0, w);
    f.y = first ? rnd(0, h) : rnd(-40, -5);
    f.v = 16 + f.r * 16;
    f.ph = rnd(0, 10);
    f.sw = rnd(8, 26);
    f.c = pick(colors);
  };
  return {
    step(ctx, w, h, dt, t) {
      ctx.clearRect(0, 0, w, h);
      if (!list.length) for (let i = 0; i < 90 * k; i++) { list.push({} as Flake); spawn(list[i], w, h, true); }
      for (const f of list) {
        f.y += f.v * dt;
        f.x += (Math.sin(t * 0.9 + f.ph) * f.sw + 6) * dt;
        if (f.y > h + 6) spawn(f, w, h, false);
        ctx.fillStyle = f.c;
        if (f.r > 2.6) {
          ctx.globalAlpha = 0.12;
          ctx.beginPath();
          ctx.arc(f.x, f.y, f.r * 2.6, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.globalAlpha = 0.35 + f.r / 6;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    },
  };
};

// ── Konfeti merah putih ─────────────────────────────────────────────
const confetti: Make = (colors, k) => {
  type Bit = { x: number; y: number; w: number; h: number; v: number; rot: number; vr: number; ph: number; c: string };
  const list: Bit[] = [];
  const spawn = (b: Bit, w: number, h: number, first: boolean) => {
    b.x = rnd(0, w);
    b.y = first ? rnd(-h, h) : rnd(-60, -10);
    b.w = rnd(5, 10);
    b.h = rnd(3, 6);
    b.v = rnd(50, 130);
    b.rot = rnd(0, 6);
    b.vr = rnd(-4, 4);
    b.ph = rnd(0, 10);
    b.c = pick(colors);
  };
  return {
    step(ctx, w, h, dt, t) {
      ctx.clearRect(0, 0, w, h);
      if (!list.length) for (let i = 0; i < 60 * k; i++) { list.push({} as Bit); spawn(list[i], w, h, true); }
      for (const b of list) {
        b.y += b.v * dt;
        b.x += Math.sin(t * 1.8 + b.ph) * 30 * dt;
        b.rot += b.vr * dt;
        if (b.y > h + 12) spawn(b, w, h, false);
        ctx.save();
        ctx.translate(b.x, b.y);
        ctx.rotate(b.rot);
        ctx.scale(Math.cos(t * 5 + b.ph), 1);
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = b.c;
        ctx.fillRect(-b.w / 2, -b.h / 2, b.w, b.h);
        ctx.restore();
      }
      ctx.globalAlpha = 1;
    },
  };
};

// ── Kembang api ─────────────────────────────────────────────────────
const fireworks: Make = (colors, k) => {
  type Rocket = { x: number; y: number; vy: number; c: string };
  type Spark = { x: number; y: number; vx: number; vy: number; life: number; max: number; c: string };
  const rockets: Rocket[] = [];
  const sparks: Spark[] = [];
  const G = 300;
  let next = 0.15;
  return {
    step(ctx, w, h, dt) {
      // jejak: pudarkan isi kanvas sedikit demi sedikit, bukan dihapus
      ctx.globalCompositeOperation = "destination-out";
      ctx.fillStyle = "rgba(0,0,0,0.2)";
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      next -= dt;
      if (next <= 0) {
        const apex = rnd(h * 0.12, h * 0.45);
        rockets.push({ x: rnd(w * 0.12, w * 0.88), y: h + 8, vy: -Math.sqrt(2 * G * (h - apex)), c: pick(colors) });
        next = rnd(1.1, 2.4) / k;
      }
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.y += r.vy * dt;
        r.vy += G * dt;
        ctx.globalAlpha = 0.9;
        ctx.fillStyle = r.c;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
        if (r.vy >= 0) {
          rockets.splice(i, 1);
          const n = 46 + k * 14;
          const second = pick(colors);
          for (let j = 0; j < n; j++) {
            const a = (j / n) * Math.PI * 2 + rnd(-0.05, 0.05);
            const sp = rnd(70, 190);
            sparks.push({ x: r.x, y: r.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 0, max: rnd(1.1, 1.9), c: j % 3 ? r.c : second });
          }
        }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.life += dt;
        if (s.life >= s.max) {
          sparks.splice(i, 1);
          continue;
        }
        s.vx *= 0.985;
        s.vy = s.vy * 0.985 + 70 * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        ctx.globalAlpha = 1 - s.life / s.max;
        ctx.fillStyle = s.c;
        ctx.beginPath();
        ctx.arc(s.x, s.y, 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
    },
  };
};

const SIMS: Record<FxKind, Make> = { rain, bats, leaves, snow, confetti, fireworks };

export function TrendFx({ kind, colors, intensity = 2, className }: { kind: FxKind; colors: string[]; intensity?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const palette = colors.join("|");
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx || intensity <= 0 || prefersReducedMotion()) return;
    const sim = SIMS[kind](palette.split("|"), intensity);
    let w = 0;
    let h = 0;
    const resize = () => {
      const r = canvas.getBoundingClientRect();
      const dpr = Math.min(1.5, window.devicePixelRatio || 1);
      w = r.width;
      h = r.height;
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(canvas);
    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(canvas);
    let last = performance.now();
    let raf = requestAnimationFrame(function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible || document.hidden || !w || !h) return;
      sim.step(ctx, w, h, dt, now / 1000);
    });
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    };
  }, [kind, palette, intensity]);
  return <canvas ref={ref} aria-hidden className={cn("pointer-events-none absolute inset-0 h-full w-full", className)} />;
}
