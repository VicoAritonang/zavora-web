import { flushSync } from "react-dom";

export type World = "light" | "dark";

/** Kartu yang ikut punya bayangan/rim dunia. Sumber yang sama dipakai globals.css. */
export const CARD_SELECTOR =
  ".world-card, :is(#konten, aside) .border.border-line.bg-surface:not(.rounded-full, input, textarea, select, button)";

const THEME_COLOR: Record<World, string> = { light: "#fbfaf7", dark: "#08060f" };

export function syncThemeColor(world: World) {
  // tema Trend mengganti --bg, jadi bilah peramban mengikuti nilai yang benar-benar terpasang
  const trend = document.documentElement.dataset.trend ? getComputedStyle(document.documentElement).getPropertyValue("--bg").trim() : "";
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.setAttribute("content", trend || THEME_COLOR[world]));
}

// Proporsi dan kemiringan yang sama dengan simbol (Brand.tsx).
const TILT = (-27 * Math.PI) / 180;
const RATIO = 33 / 15.5;
const CROSS = 12 / 15.5;
const POINTS = 56;
const FRAMES = 56;

const SPRING =
  "linear(0, 0.009, 0.035 2.1%, 0.141, 0.281 6.7%, 0.723 12.9%, 0.938 16.7%, 1.017, 1.077, 1.121, 1.149 24.3%, 1.159, 1.163, 1.161, 1.154 29.9%, 1.129 32.8%, 1.051 39.6%, 1.017 43.1%, 0.991, 0.977 51%, 0.974 53.8%, 0.975 57.1%, 0.997 69.8%, 1.003 76.9%, 1.004 83.8%, 1)";

const easeOut = (t: number) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t: number) => (t < 0.5 ? 16 * t ** 5 : 1 - Math.pow(-2 * t + 2, 5) / 2);

interface Frame {
  t: number;
  s: number;
  d: number;
  wobble: number;
  spin: number;
}

/** Mendekat → bersilangan (dengan pegas) → mengendap memenuhi layar. */
function timeline(maxDist: number): Frame[] {
  const wobbleMax = 0.075;
  const end = maxDist / 1.2 / (1 - wobbleMax);
  const crossSize = 44;
  const out: Frame[] = [];
  for (let i = 0; i <= FRAMES; i++) {
    const t = i / FRAMES;
    if (t < 0.22) {
      const u = easeOut(t / 0.22);
      const s = 3 + (crossSize - 3) * u;
      out.push({ t, s, d: s * CROSS + (1 - u) * 120, wobble: 0, spin: 0 });
    } else if (t < 0.36) {
      const u = (t - 0.22) / 0.14;
      const s = crossSize * (1 + 0.16 * Math.sin(Math.PI * u) * (1 - 0.4 * u)) + 6 * u;
      out.push({ t, s, d: s * CROSS, wobble: 0.02 * u, spin: 0 });
    } else {
      const u = (t - 0.36) / 0.64;
      const from = crossSize + 6;
      const s = from * Math.pow(end / from, easeInOut(u));
      const arc = Math.sin(Math.PI * u);
      out.push({ t, s, d: s * CROSS, wobble: 0.02 + (wobbleMax - 0.02) * arc, spin: 0.38 * arc });
    }
  }
  return out;
}

function oval(cx: number, cy: number, rx: number, ry: number, angle: number, wobble: number, t: number, seed: number) {
  const ax = Math.cos(angle);
  const ay = Math.sin(angle);
  let d = "";
  for (let i = 0; i < POINTS; i++) {
    const th = (i / POINTS) * Math.PI * 2;
    const wave =
      0.5 * Math.sin(3 * th + seed + t * 7) + 0.3 * Math.sin(5 * th - seed * 2 - t * 10) + 0.2 * Math.sin(2 * th + seed * 3 + t * 5);
    const k = 1 + wobble * wave;
    const ex = Math.cos(th) * rx * k;
    const ey = Math.sin(th) * ry * k;
    d += `${i ? "L" : "M"}${(cx + ex * ax - ey * ay).toFixed(1)} ${(cy + ex * ay + ey * ax).toFixed(1)}`;
  }
  return `${d}Z`;
}

function clipShape(x: number, y: number, f: Frame) {
  const angle = TILT + f.spin;
  const nx = -Math.sin(angle);
  const ny = Math.cos(angle);
  const rx = f.s * RATIO;
  return `path("${oval(x + nx * f.d, y + ny * f.d, rx, f.s, angle, f.wobble, f.t, 1.7)}${oval(x - nx * f.d, y - ny * f.d, rx, f.s, angle, f.wobble, f.t, 4.1)}")`;
}

/** Pendar di tepi cahaya: lapisan terpisah supaya tepinya terasa seperti cahaya, bukan guntingan. */
function makeGlow(world: World, x: number, y: number) {
  const el = document.createElement("div");
  el.id = "world-fx";
  el.style.transform = `translate3d(${x}px,${y}px,0)`;
  const rx = 100 * RATIO;
  const off = 100 * CROSS;
  const trend = document.documentElement.dataset.trend ? "var(--zv-lavender)" : null;
  const [outer, inner] = world === "dark" ? [trend ?? "#e6dcff", "#fff9ec"] : [trend ?? "#b79dff", "#fff3dc"];
  const ring = (color: string, width: number, blur: number, op: number) =>
    `<g fill="none" stroke="${color}" stroke-width="${width}" opacity="${op}" style="filter:blur(${blur}px)"><ellipse cy="${-off}" rx="${rx}" ry="100"/><ellipse cy="${off}" rx="${rx}" ry="100"/></g>`;
  el.innerHTML = `<svg viewBox="-450 -450 900 900" aria-hidden="true"><g transform="rotate(-27)">${ring(outer, 46, 22, 0.75)}${ring(inner, 10, 6, 0.9)}</g></svg>`;
  return el;
}

/** Konten terbangun bergelombang mengikuti cahaya, supaya halaman ikut bergerak saat dunia berganti. */
function wakeContent(x: number, y: number, world: World, maxDist: number) {
  const nodes = document.querySelectorAll<HTMLElement>(`${CARD_SELECTOR}, #konten h1, #konten h2, nav[aria-label="Navigasi utama"] li`);
  const vh = window.innerHeight;
  const easing = CSS.supports("animation-timing-function", "linear(0, 1)") ? SPRING : "cubic-bezier(.2,0,0,1)";
  let count = 0;
  for (const el of nodes) {
    if (count >= 60) break;
    const r = el.getBoundingClientRect();
    if (r.bottom < 0 || r.top > vh || r.width === 0) continue;
    count++;
    const dist = Math.hypot(r.left + r.width / 2 - x, r.top + r.height / 2 - y);
    const fajar = world === "light";
    el.animate(
      fajar
        ? [{ opacity: 0, translate: "0 28px", scale: "0.955" }, { opacity: 1, translate: "0 0", scale: "1" }]
        : [{ opacity: 0.2, translate: "0 -16px", scale: "1.03" }, { opacity: 1, translate: "0 0", scale: "1" }],
      { duration: fajar ? 920 : 1040, easing, fill: "backwards", delay: fajar ? 340 + dist * 0.36 : 90 + (maxDist - dist) * 0.42 },
    );
  }
}

let running: ViewTransition | null = null;

/**
 * Pergantian dunia dari ujung tali lampu.
 * Padam: cahaya lama tersedot ke lampu. Fajar: cahaya baru mekar dari lampu.
 * Jatuh ke perubahan warna biasa bila View Transitions tidak ada, dan langsung
 * berganti untuk prefers-reduced-motion.
 */
export function changeWorld(next: World, commit: () => void) {
  const html = document.documentElement;
  const write = () => {
    html.dataset.theme = next;
    commit();
    syncThemeColor(next);
  };
  if (html.dataset.theme === next || matchMedia("(prefers-reduced-motion: reduce)").matches) return write();
  if (!document.startViewTransition) {
    html.classList.add("world-fade");
    write();
    window.setTimeout(() => html.classList.remove("world-fade"), 460);
    return;
  }

  running?.skipTransition();

  const bead = document.querySelector<HTMLElement>("[data-zv-bead]")?.getBoundingClientRect();
  const W = window.innerWidth;
  const H = window.innerHeight;
  const x = bead?.width ? bead.left + bead.width / 2 : W * 0.82;
  const y = bead?.width ? bead.top + bead.height / 2 : 40;
  const maxDist = Math.hypot(Math.max(x, W - x), Math.max(y, H - y));
  const dark = next === "dark";

  html.dataset.vt = dark ? "padam" : "fajar";
  html.style.setProperty("--vt-x", `${x}px`);
  html.style.setProperty("--vt-y", `${y}px`);
  window.dispatchEvent(new CustomEvent("zavora:world", { detail: { x, y, world: next } }));

  const glowEl = makeGlow(next, x, y);
  const vt = document.startViewTransition(() => {
    flushSync(write);
    document.body.append(glowEl);
    glowEl.style.viewTransitionName = "world-fx";
    wakeContent(x, y, next, maxDist);
  });
  running = vt;

  const anims: Animation[] = [];
  const stage = async () => {
    await vt.ready;
    const tl = timeline(maxDist);
    const frames = dark ? [...tl].reverse().map((f, i, a) => ({ ...f, t: i / (a.length - 1) })) : tl;
    const duration = dark ? 1120 : 1280;
    const base = { duration, easing: "linear", fill: "both" as const };
    const top = dark ? "::view-transition-old(root)" : "::view-transition-new(root)";
    anims.push(html.animate(frames.map((f) => ({ clipPath: clipShape(x, y, f), offset: f.t })), { ...base, pseudoElement: top }));

    anims.push(
      html.animate(
        frames.map((f) => {
          const progress = dark ? 1 - f.t : f.t;
          const opacity = progress < 0.18 ? progress / 0.18 : progress > 0.84 ? (1 - progress) / 0.16 : 1;
          return { transform: `scale(${(f.s / 100).toFixed(3)}) rotate(${f.spin.toFixed(3)}rad)`, opacity, offset: f.t };
        }),
        { ...base, pseudoElement: "::view-transition-new(world-fx)" },
      ),
    );

    // kedalaman: dunia lama terdorong menjauh, dunia baru mengendap ke tempatnya
    const ease = { duration, easing: "cubic-bezier(.3,0,0,1)", fill: "both" as const };
    anims.push(html.animate([{ transform: "scale(1)" }, { transform: `scale(${dark ? 0.95 : 1.08})` }], { ...ease, pseudoElement: "::view-transition-old(root)" }));
    anims.push(html.animate([{ transform: `scale(${dark ? 1.07 : 1.05})` }, { transform: "scale(1)" }], { ...ease, pseudoElement: "::view-transition-new(root)" }));
    await vt.finished;
  };

  stage()
    .catch(() => {})
    .finally(() => {
      anims.forEach((a) => a.cancel());
      glowEl.remove();
      if (running === vt) {
        running = null;
        delete html.dataset.vt;
      }
    });
}
