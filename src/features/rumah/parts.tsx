"use client";

import { motion, type MotionValue } from "motion/react";
import { useId, type ReactNode } from "react";
import { rng } from "@/lib/utils";
import { FLOORS, SKINS, WALLS, type DeskKind, type FloorId, type Penghuni, type TimeOfDay, type ViewId, type WallId } from "./config";

/*
 * Bagian-bagian ruangan dalam satu sistem koordinat 1000 × 625 (16:10).
 * Ruangan digambar seperti diorama: dinding belakang, dua dinding samping
 * yang menyempit, langit-langit, dan lantai berperspektif ke satu titik hilang.
 */

export const W = 1000;
export const H = 625;
export const BACK = { x0: 130, x1: 870, y0: 70, y1: 455 };

/** Posisi kotak HTML di atas kanvas, dalam persen. */
export const box = (x: number, y: number, w: number, h: number) => ({ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%`, width: `${(w / W) * 100}%`, height: `${(h / H) * 100}%` });

/** x di garis dasar dinding belakang → x di tepi bawah kanvas, mengikuti perspektif lantai. */
const toFloorTop = (xb: number) => 500 + (xb - 500) * ((BACK.x1 - BACK.x0) / W);

export function mix(a: string, b: string, t: number) {
  const p = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
  const [r1, g1, b1] = p(a);
  const [r2, g2, b2] = p(b);
  const c = (x: number, y: number) => Math.round(x + (y - x) * t).toString(16).padStart(2, "0");
  return `#${c(r1, r2)}${c(g1, g2)}${c(b1, b2)}`;
}

const SKY: Record<TimeOfDay, [string, string]> = {
  pagi: ["#ffd6a5", "#bfe0ff"],
  siang: ["#74bdf7", "#dff2ff"],
  senja: ["#3d2c6e", "#ff9466"],
  malam: ["#070b26", "#2a3170"],
};

export const TINT: Record<TimeOfDay, [string, number]> = {
  pagi: ["#ffe1bd", 0.2],
  siang: ["#ffffff", 0],
  senja: ["#ff9a70", 0.26],
  malam: ["#1f1c52", 0.58],
};

const dark = (tod: TimeOfDay) => tod === "malam" || tod === "senja";

// ── Kerangka ruangan ───────────────────────────────────────────────

function Floor({ id, kind }: { id: string; kind: FloorId }) {
  const f = FLOORS[kind];
  const pts = `${BACK.x0},${BACK.y1} ${BACK.x1},${BACK.y1} ${W},${H} 0,${H}`;
  const r = rng(kind.length * 97);
  const rays = Array.from({ length: 31 }, (_, i) => -550 + i * 70);
  const rows = [478, 506, 540, 580];
  return (
    <g>
      <clipPath id={id}>
        <polygon points={pts} />
      </clipPath>
      <polygon points={pts} fill={f.base} />
      <g clipPath={`url(#${id})`} stroke={f.line} fill="none">
        {(kind === "kayu" || kind === "tikar" || kind === "ubin") &&
          rays.map((xb) => <line key={xb} x1={xb} y1={H} x2={toFloorTop(xb)} y2={BACK.y1} strokeWidth={kind === "kayu" ? 2 : 1.2} opacity={kind === "tikar" ? 0.5 : 0.55} />)}
        {(kind === "tikar" || kind === "ubin" || kind === "beton") && rows.map((y) => <line key={y} x1={0} x2={W} y1={y} y2={y} strokeWidth={1.2} opacity={kind === "beton" ? 0.35 : 0.5} />)}
        {kind === "kayu" &&
          rows.flatMap((y, ri) =>
            rays.filter((_, i) => (i + ri) % 3 === 0).map((xb) => {
              const t = (y - BACK.y1) / (H - BACK.y1);
              const x = toFloorTop(xb) + (xb - toFloorTop(xb)) * t;
              return <line key={`${y}-${xb}`} x1={x} x2={x + 26 + t * 30} y1={y} y2={y} strokeWidth={1.4} opacity={0.45} />;
            }),
          )}
        {kind === "teraso" &&
          Array.from({ length: 260 }, (_, i) => {
            const y = BACK.y1 + r() * (H - BACK.y1);
            const x = r() * W;
            const palette = ["#b78f6a", "#7d8b78", "#d7a189", "#5d5a63", "#ffffff"];
            return <ellipse key={i} cx={x} cy={y} rx={2 + r() * 4} ry={1.4 + r() * 2} fill={palette[i % palette.length]} stroke="none" opacity={0.7} />;
          })}
        {kind === "ubin" &&
          rows.map((y, ri) => rays.filter((_, i) => (i + ri) % 2 === 0).map((xb) => {
            const t = (y - BACK.y1 + 14) / (H - BACK.y1);
            const x = toFloorTop(xb) + (xb - toFloorTop(xb)) * t;
            return <path key={`${y}-${xb}`} d={`M${x} ${y - 10} l${10 + t * 8} 6 l-${10 + t * 8} 6 l-${10 + t * 8} -6 Z`} fill="#8c3f2f" stroke="none" opacity={0.55} />;
          }))}
      </g>
      {/* cahaya jatuh di lantai */}
      <polygon points={pts} fill={`url(#${id}-fade)`} />
      <linearGradient id={`${id}-fade`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0" stopColor="#000" stopOpacity="0.16" />
        <stop offset="0.4" stopColor="#000" stopOpacity="0" />
      </linearGradient>
    </g>
  );
}

/** Dinding, langit-langit, lantai, dan pintu ke ruangan sebelah. */
export function RoomShell({ wall, floor, doors = [true, true], children }: { wall: WallId; floor: FloorId; doors?: [boolean, boolean]; children?: ReactNode }) {
  const id = useId().replace(/:/g, "");
  const w = WALLS[wall];
  const isBata = wall === "bata";
  const isKayu = wall === "kayu";
  return (
    <g>
      <rect x={0} y={0} width={W} height={H} fill={w.side} />
      <polygon points={`0,0 ${W},0 ${BACK.x1},${BACK.y0} ${BACK.x0},${BACK.y0}`} fill={mix(w.back, "#ffffff", 0.35)} />
      <polygon points={`0,0 ${BACK.x0},${BACK.y0} ${BACK.x0},${BACK.y1} 0,${H}`} fill={w.side} />
      <polygon points={`${W},0 ${BACK.x1},${BACK.y0} ${BACK.x1},${BACK.y1} ${W},${H}`} fill={mix(w.side, "#000000", 0.05)} />
      <rect x={BACK.x0} y={BACK.y0} width={BACK.x1 - BACK.x0} height={BACK.y1 - BACK.y0} fill={w.back} />
      {isBata && (
        <g stroke={w.trim} strokeWidth={2} opacity={0.5}>
          {Array.from({ length: 15 }, (_, i) => BACK.y0 + 26 * (i + 1)).map((y, i) => (
            <g key={y}>
              <line x1={BACK.x0} x2={BACK.x1} y1={y} y2={y} />
              {Array.from({ length: 13 }, (_, j) => BACK.x0 + 58 * j + (i % 2 ? 29 : 0)).map((x) => <line key={x} x1={x} x2={x} y1={y - 26} y2={y} />)}
            </g>
          ))}
        </g>
      )}
      {isKayu && (
        <g stroke={w.trim} strokeWidth={2} opacity={0.45}>
          {Array.from({ length: 18 }, (_, i) => BACK.x0 + 42 * (i + 1)).map((x) => <line key={x} x1={x} x2={x} y1={BACK.y0} y2={BACK.y1} />)}
        </g>
      )}
      {/* lis atas & plint */}
      <rect x={BACK.x0} y={BACK.y0} width={BACK.x1 - BACK.x0} height={6} fill={w.trim} opacity={0.6} />
      <rect x={BACK.x0} y={BACK.y1 - 12} width={BACK.x1 - BACK.x0} height={12} fill={w.trim} />
      {/* pintu di dinding samping: lorong ke ruangan sebelah */}
      {doors[0] && <polygon points={`22,236 92,262 92,478 22,540`} fill={mix(w.side, "#000000", 0.32)} />}
      {doors[0] && <polygon points={`22,236 92,262 92,478 22,540`} fill="none" stroke={w.trim} strokeWidth={5} />}
      {doors[1] && <polygon points={`978,236 908,262 908,478 978,540`} fill={mix(w.side, "#000000", 0.36)} />}
      {doors[1] && <polygon points={`978,236 908,262 908,478 978,540`} fill="none" stroke={w.trim} strokeWidth={5} />}
      <Floor id={`f${id}`} kind={floor} />
      {children}
    </g>
  );
}

// ── Jendela & pemandangan ──────────────────────────────────────────

function Scenery({ view, tod }: { view: ViewId; tod: TimeOfDay }) {
  const night = tod === "malam";
  const r = rng(view.length * 31);
  const city = night ? "#1a1d3a" : tod === "senja" ? "#4a3560" : "#6d7fa3";
  const lit = night || tod === "senja";
  const green = night ? "#1d3a2c" : tod === "senja" ? "#5d5a3a" : "#5fa35a";
  return (
    <g>
      {(view === "kota" || view === "hujan") &&
        [
          [-60, 40, 80],
          [-24, 34, 112],
          [10, 30, 70],
          [36, 44, 128],
          [78, 28, 90],
          [104, 40, 140],
          [142, 30, 84],
          [170, 42, 118],
          [210, 36, 76],
          [244, 30, 104],
        ].map(([x, w, h]) => (
          <g key={x}>
            <rect x={x} y={200 - h} width={w} height={h} fill={view === "hujan" ? mix(city, "#9aa4b8", 0.35) : city} />
            {Array.from({ length: Math.floor(h / 18) }, (_, j) => (
              <rect key={j} x={x + 6 + (j % 2) * (w / 2 - 4)} y={200 - h + 8 + j * 16} width={6} height={7} fill={lit && r() > 0.35 ? "#ffd36b" : "#c8d6ec"} opacity={lit ? 0.95 : 0.45} />
            ))}
          </g>
        ))}
      {view === "sawah" && (
        <g>
          <path d="M-60 120 Q40 80 120 110 T300 100 V200 H-60 Z" fill={mix(green, "#000000", 0.18)} />
          {[130, 148, 166, 184].map((y, i) => (
            <path key={y} d={`M-60 ${y} Q60 ${y - 14} 140 ${y} T300 ${y - 4} V200 H-60 Z`} fill={mix(green, "#ffffff", i * 0.06)} stroke={mix(green, "#ffffff", 0.35)} strokeWidth={1} />
          ))}
          <path d="M150 128 v-34" stroke="#4b3826" strokeWidth={3} />
          <path d="M150 94 q-16 -4 -24 6 M150 94 q16 -4 24 6 M150 94 q-10 -12 -22 -10 M150 94 q10 -12 22 -10" stroke={mix(green, "#000000", 0.3)} strokeWidth={4} fill="none" strokeLinecap="round" />
          <path d="M40 132 l14 -12 l14 12 v10 h-28 Z" fill="#7a5332" />
        </g>
      )}
      {view === "pantai" && (
        <g>
          <rect x={-60} y={118} width={360} height={82} fill={night ? "#101a44" : tod === "senja" ? "#8a4f6e" : "#3f8fd0"} />
          {[128, 140, 154, 170].map((y) => (
            <path key={y} d={`M-60 ${y} q20 -4 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0`} stroke="#ffffff" strokeOpacity={0.35} fill="none" />
          ))}
          <path d="M-60 186 Q100 170 300 188 V200 H-60 Z" fill={night ? "#3a3448" : "#ecd3a0"} />
          <path d="M60 128 l10 -16 l2 16 Z M70 112 v16" fill={night ? "#0b0f26" : "#3b2a20"} stroke={night ? "#0b0f26" : "#3b2a20"} strokeWidth={1.5} />
        </g>
      )}
      {view === "gunung" && (
        <g>
          <path d="M-60 170 L40 70 L90 110 L140 60 L260 170 Z" fill={night ? "#1d2350" : tod === "senja" ? "#5a3a6e" : "#7b8fb5"} />
          <path d="M120 78 L140 60 L160 80 L148 76 L140 84 L132 76 Z" fill="#ffffff" opacity={night ? 0.35 : 0.85} />
          <rect x={-60} y={140} width={360} height={14} fill="#ffffff" opacity={0.25} />
          <path d="M-60 200 V160 Q60 140 160 162 T300 156 V200 Z" fill={green} />
          {Array.from({ length: 9 }, (_, i) => (
            <path key={i} d={`M${-40 + i * 34} ${176 - (i % 3) * 4} l8 -20 l8 20 Z`} fill={mix(green, "#000000", 0.35)} />
          ))}
        </g>
      )}
      {view === "hujan" && (
        <g className="rumah-rain" stroke="#dbe6ff" strokeWidth={1.4} strokeLinecap="round" opacity={0.75}>
          {Array.from({ length: 34 }, (_, i) => {
            const x = -40 + ((i * 53) % 320);
            const y = (i * 37) % 200;
            return <line key={i} x1={x} y1={y} x2={x - 3} y2={y + 14} style={{ animationDelay: `${(i % 7) * -0.1}s` }} />;
          })}
        </g>
      )}
    </g>
  );
}

function Celestial({ tod, view }: { tod: TimeOfDay; view: ViewId }) {
  if (view === "hujan") return null;
  if (tod === "malam")
    return (
      <g>
        {[
          [30, 30],
          [80, 18],
          [140, 40],
          [170, 14],
          [110, 62],
          [20, 80],
        ].map(([x, y], i) => (
          <circle key={i} cx={x} cy={y} r={1.6} fill="#fff" className="rumah-twinkle" style={{ animationDelay: `${i * 0.4}s` }} />
        ))}
        <circle cx={150} cy={48} r={14} fill="#fff6d8" />
        <circle cx={157} cy={43} r={12} fill={SKY.malam[0]} />
      </g>
    );
  const pos = tod === "pagi" ? [40, 70, 16] : tod === "siang" ? [150, 34, 14] : [100, 112, 26];
  const col = tod === "senja" ? "#ffb36b" : "#fff3c4";
  return (
    <g>
      <circle cx={pos[0]} cy={pos[1]} r={pos[2] * 2.2} fill={col} opacity={0.25} />
      <circle cx={pos[0]} cy={pos[1]} r={pos[2]} fill={col} />
    </g>
  );
}

/** Jendela dengan langit sesuai jam, pemandangan pilihan, dan tirai. */
export function Window({ x, y, w, h, view, tod, trim, curtain, par }: { x: number; y: number; w: number; h: number; view: ViewId; tod: TimeOfDay; trim: string; curtain: number; par?: MotionValue<number> }) {
  const id = useId().replace(/:/g, "");
  const sky = view === "hujan" ? (["#5b6478", "#9aa4b8"] as const) : SKY[tod];
  return (
    <g>
      <defs>
        <linearGradient id={`s${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={sky[0]} />
          <stop offset="1" stopColor={sky[1]} />
        </linearGradient>
        <clipPath id={`c${id}`}>
          <rect x={x} y={y} width={w} height={h} />
        </clipPath>
      </defs>
      <rect x={x - 10} y={y - 10} width={w + 20} height={h + 20} rx={4} fill={trim} />
      <rect x={x} y={y} width={w} height={h} fill={`url(#s${id})`} />
      <g clipPath={`url(#c${id})`}>
        <g transform={`translate(${x} ${y}) scale(${w / 200} ${h / 200})`}>
          <Celestial tod={tod} view={view} />
          <motion.g style={par ? { x: par } : undefined}>
            <Scenery view={view} tod={tod} />
          </motion.g>
        </g>
        {/* pantulan kaca */}
        <path d={`M${x + w * 0.1} ${y + h} L${x + w * 0.45} ${y} H${x + w * 0.55} L${x + w * 0.2} ${y + h} Z`} fill="#fff" opacity={0.12} />
      </g>
      <g stroke={trim} strokeWidth={7}>
        <line x1={x + w / 2} x2={x + w / 2} y1={y} y2={y + h} />
        <line x1={x} x2={x + w} y1={y + h * 0.42} y2={y + h * 0.42} />
      </g>
      <rect x={x - 22} y={y + h + 6} width={w + 44} height={12} rx={3} fill={mix(trim, "#000000", 0.12)} />
      {/* tirai */}
      <g fill={`hsl(${curtain} 55% 80%)`} opacity={0.95}>
        <path d={`M${x - 34} ${y - 22} H${x + 22} Q${x + 8} ${y + h * 0.5} ${x + 26} ${y + h + 4} H${x - 34} Z`} />
        <path d={`M${x + w + 34} ${y - 22} H${x + w - 22} Q${x + w - 8} ${y + h * 0.5} ${x + w - 26} ${y + h + 4} H${x + w + 34} Z`} />
      </g>
      <g stroke={`hsl(${curtain} 45% 70%)`} strokeWidth={2} fill="none" opacity={0.8}>
        <path d={`M${x - 20} ${y - 18} Q${x - 10} ${y + h * 0.5} ${x - 14} ${y + h}`} />
        <path d={`M${x + w + 20} ${y - 18} Q${x + w + 10} ${y + h * 0.5} ${x + w + 14} ${y + h}`} />
      </g>
      <rect x={x - 44} y={y - 28} width={w + 88} height={7} rx={3.5} fill="#5b4636" />
    </g>
  );
}

// ── Perabot ────────────────────────────────────────────────────────

export function Shadow({ cx, cy, rx, ry = rx * 0.18, o = 0.16 }: { cx: number; cy: number; rx: number; ry?: number; o?: number }) {
  return <ellipse cx={cx} cy={cy} rx={rx} ry={ry} fill="#000" opacity={o} />;
}

export function Plant({ x, y, s = 1, par }: { x: number; y: number; s?: number; par?: MotionValue<number> }) {
  return (
    <motion.g style={par ? { x: par } : undefined}>
      <g transform={`translate(${x} ${y}) scale(${s})`}>
        <Shadow cx={0} cy={4} rx={46} />
        <g className="rumah-swing">
          {[
            [-30, -150, -60],
            [24, -170, 40],
            [-4, -196, -6],
            [40, -120, 70],
            [-46, -110, -80],
          ].map(([lx, ly, rot], i) => (
            <g key={i}>
              <path d={`M0 -60 Q${lx * 0.4} ${ly * 0.5} ${lx} ${ly}`} stroke="#3b6b3a" strokeWidth={4} fill="none" />
              <ellipse cx={lx} cy={ly} rx={30} ry={18} transform={`rotate(${rot} ${lx} ${ly})`} fill={i % 2 ? "#3f8a4a" : "#4e9e58"} />
              <path d={`M${lx - 18} ${ly} L${lx + 18} ${ly}`} transform={`rotate(${rot} ${lx} ${ly})`} stroke="#2f6b37" strokeWidth={2} />
            </g>
          ))}
        </g>
        <path d="M-34 -64 H34 L26 0 H-26 Z" fill="#c8734f" />
        <rect x={-38} y={-70} width={76} height={12} rx={4} fill="#b0603f" />
      </g>
    </motion.g>
  );
}

/** Bulu kucing: oren, hitam, abu, belang tiga; 9 = Kucing Kosmik (toko). */
const COATS: [string, string, string][] = [
  ["#e8964a", "#c9732f", "#d98238"],
  ["#2b2833", "#4a4656", "#24212b"],
  ["#a7a4ae", "#7f7c88", "#94919c"],
  ["#f4ede3", "#e0873c", "#3a3440"],
];

export function Cat({ x, y, s = 1, flip, coat = 0 }: { x: number; y: number; s?: number; flip?: boolean; coat?: number }) {
  const cosmic = coat === 9;
  const [body, stripe, tail] = cosmic ? ["#2a1d6b", "#8f6bff", "#3b2a8f"] : COATS[coat % COATS.length];
  return (
    <g transform={`translate(${x} ${y}) scale(${flip ? -s : s} ${s})`}>
      <Shadow cx={0} cy={6} rx={42} o={0.12} />
      <g className="rumah-breathe">
        <ellipse cx={0} cy={-14} rx={38} ry={20} fill={body} />
        {coat === 3 ? (
          <>
            <ellipse cx={-14} cy={-22} rx={12} ry={8} fill={stripe} />
            <ellipse cx={12} cy={-10} rx={10} ry={7} fill={tail} />
          </>
        ) : (
          <path d="M-30 -22 q10 -6 20 0 M-12 -30 q10 -6 20 0 M8 -28 q10 -6 20 0" stroke={stripe} strokeWidth={4} fill="none" strokeLinecap="round" />
        )}
        {cosmic && (
          <g className="rumah-twinkle">
            {[[-20, -18], [-4, -8], [10, -22], [24, -12], [-28, -8]].map(([sx, sy], i) => <circle key={i} cx={sx} cy={sy} r={1.6} fill="#fff" />)}
          </g>
        )}
        <circle cx={30} cy={-20} r={16} fill={body} />
        <path d="M20 -32 l4 -14 l9 10 Z M34 -34 l8 -12 l3 14 Z" fill={body} />
        <path d="M24 -20 q3 2 6 0 M34 -20 q3 2 6 0" stroke={cosmic ? "#c9b8ff" : coat === 1 ? "#f2c46d" : "#5a3417"} strokeWidth={1.8} fill="none" strokeLinecap="round" />
        <ellipse cx={33} cy={-13} rx={2} ry={1.4} fill="#c2554b" />
      </g>
      <path className="rumah-tail" d="M-36 -10 q-26 6 -20 -18" stroke={tail} strokeWidth={9} fill="none" strokeLinecap="round" />
      <text x={44} y={-40} fontSize={14} fill="#8a7cc2" className="rumah-twinkle">z</text>
    </g>
  );
}

export function Bookshelf({ x, y, w = 110, h = 240, hue }: { x: number; y: number; w?: number; h?: number; hue: number }) {
  const r = rng(hue + 5);
  const rows = 4;
  return (
    <g>
      <Shadow cx={x + w / 2} cy={y + h + 2} rx={w * 0.6} />
      <rect x={x} y={y} width={w} height={h} fill="#7a5332" rx={3} />
      <rect x={x + 6} y={y + 6} width={w - 12} height={h - 12} fill="#5c3d24" />
      {Array.from({ length: rows }, (_, i) => {
        const sy = y + 6 + ((h - 12) / rows) * (i + 1);
        let cx = x + 10;
        const books: ReactNode[] = [];
        while (cx < x + w - 18) {
          const bw = 7 + r() * 9;
          const bh = ((h - 12) / rows) * (0.55 + r() * 0.35);
          const tilt = r() > 0.9;
          books.push(<rect key={cx} x={cx} y={sy - bh} width={bw} height={bh} fill={`hsl(${(hue + r() * 140) % 360} ${40 + r() * 30}% ${45 + r() * 25}%)`} transform={tilt ? `rotate(-12 ${cx} ${sy})` : undefined} />);
          cx += bw + 1.5;
        }
        return (
          <g key={i}>
            {books}
            <rect x={x + 6} y={sy} width={w - 12} height={5} fill="#7a5332" />
          </g>
        );
      })}
    </g>
  );
}

export function PendantLamp({ x, on }: { x: number; on: boolean }) {
  return (
    <g className="rumah-swing">
      <line x1={x} y1={0} x2={x} y2={92} stroke="#2b2730" strokeWidth={2} />
      <path d={`M${x - 34} 128 Q${x} 74 ${x + 34} 128 Z`} fill="#2f2b3a" />
      <ellipse cx={x} cy={128} rx={34} ry={6} fill={on ? "#ffe6a6" : "#57506a"} />
    </g>
  );
}

export function StringLights({ on }: { on: boolean }) {
  const pts = Array.from({ length: 15 }, (_, i) => {
    const t = i / 14;
    const x = BACK.x0 + 20 + t * (BACK.x1 - BACK.x0 - 40);
    const y = 96 + Math.sin(t * Math.PI * 3) ** 2 * 22;
    return [x, y] as const;
  });
  return (
    <g>
      <path d={`M${pts.map(([x, y]) => `${x} ${y}`).join(" L")}`} stroke="#4b4456" strokeWidth={1.5} fill="none" />
      {pts.map(([x, y], i) => (
        <g key={i} className={on ? "rumah-twinkle" : undefined} style={{ animationDelay: `${(i % 5) * 0.45}s` }}>
          {on && <circle cx={x} cy={y + 6} r={9} fill={["#ffd36b", "#ff9ec4", "#a7d8ff", "#c9b8ff"][i % 4]} opacity={0.35} />}
          <circle cx={x} cy={y + 6} r={4} fill={on ? ["#ffd36b", "#ff9ec4", "#a7d8ff", "#c9b8ff"][i % 4] : "#cfc8d8"} />
        </g>
      ))}
    </g>
  );
}

export function Neon({ x, y, text, hue }: { x: number; y: number; text: string; hue: number }) {
  const col = `hsl(${hue} 95% 70%)`;
  const label = text.trim().slice(0, 22) || "berkarya";
  const w = Math.max(120, label.length * 15 + 40);
  return (
    <g className="rumah-neon">
      <rect x={x - w / 2} y={y - 32} width={w} height={60} rx={14} fill="#140f22" opacity={0.85} />
      <text x={x} y={y + 8} textAnchor="middle" fontSize={26} fontFamily="var(--font-fraunces), Georgia, serif" fontStyle="italic" fill={col} style={{ filter: `drop-shadow(0 0 6px ${col}) drop-shadow(0 0 14px ${col})` }}>
        {label}
      </text>
    </g>
  );
}

export function Rug({ cx, cy, hue }: { cx: number; cy: number; hue: number }) {
  return (
    <g>
      <ellipse cx={cx} cy={cy} rx={270} ry={52} fill={`hsl(${hue} 40% 62%)`} />
      <ellipse cx={cx} cy={cy} rx={232} ry={42} fill="none" stroke={`hsl(${hue} 45% 78%)`} strokeWidth={6} strokeDasharray="2 10" />
      <ellipse cx={cx} cy={cy} rx={150} ry={26} fill={`hsl(${(hue + 30) % 360} 45% 70%)`} opacity={0.8} />
    </g>
  );
}

// ── Penghuni ───────────────────────────────────────────────────────

const shirt = (p: Penghuni, l = 56) => `hsl(${p.baju} 55% ${l}%)`;

/** Kepala dilihat dari belakang: rambut menutup hampir semuanya. */
function HeadBack({ p, cx, cy }: { p: Penghuni; cx: number; cy: number }) {
  const skin = SKINS[p.kulit] ?? SKINS[0];
  const hair = p.warnaRambut;
  const hijab = p.rambut === "hijab";
  return (
    <g>
      {!hijab && <ellipse cx={cx - 26} cy={cy + 4} rx={6} ry={9} fill={skin} />}
      {!hijab && <ellipse cx={cx + 26} cy={cy + 4} rx={6} ry={9} fill={skin} />}
      {hijab ? (
        <path d={`M${cx - 34} ${cy + 46} Q${cx - 38} ${cy - 34} ${cx} ${cy - 32} Q${cx + 38} ${cy - 34} ${cx + 34} ${cy + 46} Q${cx} ${cy + 60} ${cx - 34} ${cy + 46} Z`} fill={`hsl(${(p.baju + 190) % 360} 35% 62%)`} />
      ) : (
        <circle cx={cx} cy={cy} r={27} fill={p.rambut === "botak" ? skin : hair} />
      )}
      {p.rambut === "panjang" && <path d={`M${cx - 27} ${cy} Q${cx - 30} ${cy + 52} ${cx - 16} ${cy + 64} H${cx + 16} Q${cx + 30} ${cy + 52} ${cx + 27} ${cy} Z`} fill={hair} />}
      {p.rambut === "keriting" &&
        [-24, -12, 0, 12, 24, -18, 18, -6, 6].map((dx, i) => <circle key={i} cx={cx + dx} cy={cy - 14 + (i > 4 ? 16 : 0) + Math.abs(dx) * 0.3} r={12} fill={hair} />)}
      {p.rambut === "kuncir" && (
        <g className="rumah-swing">
          <circle cx={cx} cy={cy + 22} r={5} fill={`hsl(${p.baju} 70% 60%)`} />
          <ellipse cx={cx} cy={cy + 44} rx={10} ry={20} fill={hair} />
        </g>
      )}
      {p.rambut === "botak" && <ellipse cx={cx - 8} cy={cy - 12} rx={8} ry={5} fill="#fff" opacity={0.25} />}
      {p.aksesori === "headphone" && (
        <g>
          <path d={`M${cx - 29} ${cy + 4} Q${cx} ${cy - 46} ${cx + 29} ${cy + 4}`} stroke="#2b2735" strokeWidth={6} fill="none" />
          <rect x={cx - 37} y={cy - 6} width={13} height={22} rx={5} fill={`hsl(${p.baju} 60% 50%)`} />
          <rect x={cx + 24} y={cy - 6} width={13} height={22} rx={5} fill={`hsl(${p.baju} 60% 50%)`} />
        </g>
      )}
      {p.aksesori === "kacamata" && !hijab && (
        <g stroke="#2b2735" strokeWidth={2.4}>
          <line x1={cx - 28} y1={cy + 1} x2={cx - 36} y2={cy + 3} />
          <line x1={cx + 28} y1={cy + 1} x2={cx + 36} y2={cy + 3} />
        </g>
      )}
      {p.aksesori === "topi" && (
        <g>
          <path d={`M${cx - 28} ${cy - 2} Q${cx} ${cy - 50} ${cx + 28} ${cy - 2} Z`} fill={`hsl(${(p.baju + 40) % 360} 60% 55%)`} />
          <rect x={cx - 29} y={cy - 6} width={58} height={9} rx={4} fill={`hsl(${(p.baju + 40) % 360} 50% 45%)`} />
          <circle cx={cx} cy={cy - 30} r={7} fill="#fff" />
        </g>
      )}
    </g>
  );
}

/** Penghuni duduk di kursi, membelakangi kita, menghadap layar. */
export function WorkerBack({ p, x, y, working }: { p: Penghuni; x: number; y: number; working: boolean }) {
  const skin = SKINS[p.kulit] ?? SKINS[0];
  return (
    <g>
      <Shadow cx={x} cy={y + 150} rx={70} o={0.18} />
      {/* kursi: roda & tiang */}
      <g stroke="#2b2735" strokeWidth={5} strokeLinecap="round">
        <line x1={x} y1={y + 112} x2={x} y2={y + 140} />
        <line x1={x - 36} y1={y + 146} x2={x + 36} y2={y + 146} />
      </g>
      <circle cx={x - 38} cy={y + 148} r={5} fill="#2b2735" />
      <circle cx={x + 38} cy={y + 148} r={5} fill="#2b2735" />
      <g className={working ? "rumah-bob" : undefined}>
        <rect x={x - 6} y={y - 30} width={12} height={16} fill={skin} />
        {/* bahu & punggung */}
        <path d={`M${x - 52} ${y + 60} Q${x - 54} ${y - 16} ${x} ${y - 18} Q${x + 54} ${y - 16} ${x + 52} ${y + 60} Z`} fill={shirt(p)} />
        <g className={working ? "rumah-type-l" : undefined}>
          <ellipse cx={x - 54} cy={y + 18} rx={13} ry={22} fill={shirt(p, 50)} />
        </g>
        <g className={working ? "rumah-type-r" : undefined}>
          <ellipse cx={x + 54} cy={y + 18} rx={13} ry={22} fill={shirt(p, 50)} />
        </g>
        <HeadBack p={p} cx={x} cy={y - 50} />
      </g>
      {/* sandaran kursi menutup punggung bawah */}
      <rect x={x - 58} y={y + 30} width={116} height={86} rx={22} fill="#3a3547" />
      <rect x={x - 46} y={y + 40} width={92} height={60} rx={16} fill="#48425a" />
    </g>
  );
}

/** Penghuni duduk santai menghadap kita sambil memegang cangkir. */
export function LoungerFront({ p, x, y }: { p: Penghuni; x: number; y: number }) {
  const skin = SKINS[p.kulit] ?? SKINS[0];
  const hair = p.warnaRambut;
  const hijab = p.rambut === "hijab";
  return (
    <g className="rumah-breathe">
      {/* kaki bersila di atas dudukan */}
      <path d={`M${x - 44} ${y + 70} Q${x} ${y + 92} ${x + 44} ${y + 70} L${x + 40} ${y + 50} H${x - 40} Z`} fill={`hsl(${(p.baju + 200) % 360} 25% 35%)`} />
      <path d={`M${x - 40} ${y + 60} Q${x - 48} ${y + 4} ${x} ${y} Q${x + 48} ${y + 4} ${x + 40} ${y + 60} Z`} fill={shirt(p)} />
      {/* tangan & cangkir */}
      <path d={`M${x - 36} ${y + 18} Q${x - 30} ${y + 48} ${x - 6} ${y + 44}`} stroke={shirt(p, 50)} strokeWidth={14} fill="none" strokeLinecap="round" />
      <path d={`M${x + 36} ${y + 18} Q${x + 30} ${y + 48} ${x + 8} ${y + 44}`} stroke={shirt(p, 50)} strokeWidth={14} fill="none" strokeLinecap="round" />
      <rect x={x - 10} y={y + 26} width={22} height={22} rx={4} fill="#f4efe6" />
      <path d={`M${x + 12} ${y + 31} q8 0 8 7 t-8 7`} stroke="#f4efe6" strokeWidth={3.5} fill="none" />
      <g className="rumah-steam" fill="none" stroke="#fff" strokeOpacity={0.7} strokeWidth={2} strokeLinecap="round">
        <path d={`M${x - 2} ${y + 20} q-4 -7 0 -14 t0 -14`} />
      </g>
      <rect x={x - 6} y={y - 16} width={12} height={18} fill={skin} />
      {/* kepala */}
      {hijab ? (
        <path d={`M${x - 32} ${y + 10} Q${x - 36} ${y - 76} ${x} ${y - 78} Q${x + 36} ${y - 76} ${x + 32} ${y + 10} Q${x} ${y + 22} ${x - 32} ${y + 10} Z`} fill={`hsl(${(p.baju + 190) % 360} 35% 62%)`} />
      ) : (
        p.rambut !== "botak" && <circle cx={x} cy={y - 44} r={30} fill={hair} />
      )}
      {p.rambut === "panjang" && <path d={`M${x - 30} ${y - 44} Q${x - 34} ${y + 4} ${x - 22} ${y + 10} H${x + 22} Q${x + 34} ${y + 4} ${x + 30} ${y - 44} Z`} fill={hair} />}
      {p.rambut === "keriting" && [-26, -14, 0, 14, 26].map((dx) => <circle key={dx} cx={x + dx} cy={y - 66 + Math.abs(dx) * 0.4} r={13} fill={hair} />)}
      <circle cx={x} cy={y - 38} r={24} fill={skin} />
      {p.rambut !== "botak" && !hijab && <path d={`M${x - 25} ${y - 44} Q${x - 10} ${y - 70} ${x + 25} ${y - 46} Q${x + 10} ${y - 56} ${x - 25} ${y - 44} Z`} fill={hair} />}
      {p.rambut === "kuncir" && <ellipse cx={x + 30} cy={y - 50} rx={9} ry={14} fill={hair} transform={`rotate(30 ${x + 30} ${y - 50})`} />}
      {/* wajah: mata terpejam santai, senyum */}
      <path d={`M${x - 12} ${y - 38} q4 3 8 0 M${x + 4} ${y - 38} q4 3 8 0`} stroke="#3b2a20" strokeWidth={2.2} fill="none" strokeLinecap="round" />
      <path d={`M${x - 6} ${y - 26} q6 5 12 0`} stroke="#3b2a20" strokeWidth={2.2} fill="none" strokeLinecap="round" />
      <ellipse cx={x - 15} cy={y - 30} rx={4} ry={2.5} fill="#ff8a8a" opacity={0.45} />
      <ellipse cx={x + 15} cy={y - 30} rx={4} ry={2.5} fill="#ff8a8a" opacity={0.45} />
      {p.aksesori === "kacamata" && (
        <g stroke="#2b2735" strokeWidth={2.2} fill="none">
          <circle cx={x - 9} cy={y - 38} r={7} />
          <circle cx={x + 9} cy={y - 38} r={7} />
          <line x1={x - 2} y1={y - 38} x2={x + 2} y2={y - 38} />
        </g>
      )}
      {p.aksesori === "headphone" && (
        <g>
          <path d={`M${x - 30} ${y - 40} Q${x} ${y - 92} ${x + 30} ${y - 40}`} stroke="#2b2735" strokeWidth={6} fill="none" />
          <rect x={x - 38} y={y - 50} width={12} height={22} rx={5} fill={`hsl(${p.baju} 60% 50%)`} />
          <rect x={x + 26} y={y - 50} width={12} height={22} rx={5} fill={`hsl(${p.baju} 60% 50%)`} />
        </g>
      )}
      {p.aksesori === "topi" && (
        <g>
          <path d={`M${x - 27} ${y - 50} Q${x} ${y - 96} ${x + 27} ${y - 50} Z`} fill={`hsl(${(p.baju + 40) % 360} 60% 55%)`} />
          <rect x={x - 28} y={y - 54} width={56} height={9} rx={4} fill={`hsl(${(p.baju + 40) % 360} 50% 45%)`} />
          <circle cx={x} cy={y - 78} r={7} fill="#fff" />
        </g>
      )}
    </g>
  );
}

// ── Meja kerja per craft ───────────────────────────────────────────

function Screen({ x, y, w, h, kind, on, hue }: { x: number; y: number; w: number; h: number; kind: DeskKind; on: boolean; hue: number }) {
  const glow = on ? "#1b1830" : "#111018";
  return (
    <g>
      <rect x={x - 7} y={y - 7} width={w + 14} height={h + 14} rx={6} fill="#24212e" />
      <rect x={x} y={y} width={w} height={h} rx={2} fill={glow} />
      {on && (
        <g>
          {kind === "kode" &&
            [0, 1, 2, 3, 4, 5, 6].map((i) => (
              <rect key={i} className="rumah-line" style={{ animationDelay: `${i * 0.3}s` }} x={x + 8 + (i % 3) * 10} y={y + 9 + i * 10} width={20 + ((i * 37) % 50)} height={4} rx={2} fill={["#c9b8ff", "#5fd3a2", "#f2c46d", "#7cc4ff"][i % 4]} />
            ))}
          {kind === "musik" && (
            <g>
              {[0, 1, 2, 3].map((i) => (
                <rect key={i} x={x + 6} y={y + 8 + i * 17} width={w - 12} height={12} rx={2} fill={`hsl(${(hue + i * 50) % 360} 60% 45%)`} opacity={0.6} />
              ))}
              <rect className="rumah-line" x={x + 6} y={y + 6} width={2} height={h - 12} fill="#fff" style={{ animationDuration: "4s" }} />
            </g>
          )}
          {kind === "gambar" && (
            <g>
              <rect x={x + 6} y={y + 6} width={w - 12} height={h - 12} fill="#f6f1e7" />
              <path className="rumah-line" d={`M${x + 20} ${y + h - 18} q${w * 0.2} -${h * 0.6} ${w * 0.4} -${h * 0.3} t${w * 0.3} -${h * 0.2}`} stroke={`hsl(${hue} 60% 45%)`} strokeWidth={3} fill="none" />
              <circle cx={x + w * 0.62} cy={y + h * 0.4} r={h * 0.16} fill={`hsl(${hue} 70% 75%)`} opacity={0.7} />
            </g>
          )}
          {kind === "tulis" &&
            [0, 1, 2, 3, 4, 5].map((i) => <rect key={i} className="rumah-line" style={{ animationDelay: `${i * 0.4}s` }} x={x + 10} y={y + 10 + i * 10} width={w - 20 - (i === 5 ? 40 : (i * 13) % 24)} height={3.5} rx={1.5} fill="#e6e2f0" />)}
          {kind === "foto" &&
            [0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={x + 8 + (i % 3) * ((w - 16) / 3)} y={y + 8 + Math.floor(i / 3) * ((h - 16) / 2)} width={(w - 16) / 3 - 4} height={(h - 16) / 2 - 4} fill={`hsl(${(hue + i * 30) % 360} 45% ${45 + (i % 2) * 15}%)`} />)}
          {kind === "rancang" && (
            <g stroke="#7cc4ff" strokeWidth={1.5} fill="none">
              <rect x={x + 10} y={y + 10} width={w - 20} height={h - 20} fill="#10284a" />
              <path className="rumah-line" d={`M${x + 20} ${y + h - 20} V${y + 30} L${x + w / 2} ${y + 16} L${x + w - 20} ${y + 30} V${y + h - 20} Z M${x + w / 2} ${y + 16} V${y + h - 20}`} />
            </g>
          )}
          <rect className="rumah-blink" x={x + w - 16} y={y + h - 14} width={6} height={9} fill="#fff" opacity={0.8} />
        </g>
      )}
    </g>
  );
}

/** Meja kerja sesuai craft. `on` = layar & lampu menyala (pemilik sedang bekerja). */
export function Desk({ kind, on, hue, tod }: { kind: DeskKind; on: boolean; hue: number; tod: TimeOfDay }) {
  const top = 372;
  const lampOn = on || dark(tod);
  return (
    <g>
      <Shadow cx={490} cy={482} rx={190} o={0.14} />
      {/* kaki & permukaan */}
      <rect x={322} y={top + 10} width={10} height={100} fill="#5c3d24" />
      <rect x={648} y={top + 10} width={10} height={100} fill="#5c3d24" />
      <rect x={570} y={top + 14} width={84} height={70} rx={3} fill="#8a6443" />
      <rect x={578} y={top + 26} width={68} height={4} fill="#5c3d24" />
      <rect x={578} y={top + 52} width={68} height={4} fill="#5c3d24" />
      <rect x={312} y={top} width={356} height={16} rx={3} fill="#9b7350" />
      {/* lampu meja */}
      <g>
        <path d="M352 372 v-6 h18 v6 Z" fill="#2f2b3a" />
        <path d="M361 366 L346 318 L376 296" stroke="#2f2b3a" strokeWidth={4} fill="none" />
        <path d="M368 284 l26 10 l-14 22 Z" fill={`hsl(${hue} 50% 45%)`} />
        {lampOn && <path d="M382 312 L360 372 H430 Z" fill="#ffe6a6" opacity={0.28} />}
      </g>
      {/* layar utama */}
      {kind === "tulis" ? (
        <g>
          <path d="M420 368 L436 300 H540 L556 368 Z" fill="#2a2734" />
          <Screen x={442} y={306} w={92} h={56} kind="tulis" on={on} hue={hue} />
          {[0, 1, 2].map((i) => <rect key={i} x={600} y={354 - i * 9} width={50 - i * 6} height={8} rx={1.5} fill={`hsl(${(hue + i * 60) % 360} 40% 55%)`} />)}
        </g>
      ) : (
        <g>
          <rect x={482} y={350} width={16} height={22} fill="#24212e" />
          <rect x={462} y={366} width={56} height={6} rx={2} fill="#24212e" />
          <Screen x={414} y={262} w={152} h={88} kind={kind} on={on} hue={hue} />
        </g>
      )}
      {kind === "kode" && (
        <g>
          <rect x={580} y={346} width={12} height={26} fill="#24212e" />
          <Screen x={570} y={274} w={74} h={68} kind="kode" on={on} hue={hue + 60} />
        </g>
      )}
      {kind === "musik" && (
        <g>
          <rect x={386} y={300} width={22} height={72} rx={4} fill="#2a2734" />
          <circle cx={397} cy={322} r={7} fill="#4a4560" />
          <circle cx={397} cy={350} r={9} fill="#4a4560" />
          <rect x={574} y={300} width={22} height={72} rx={4} fill="#2a2734" />
          <circle cx={585} cy={322} r={7} fill="#4a4560" />
          <circle cx={585} cy={350} r={9} fill="#4a4560" />
          <rect x={430} y={362} width={120} height={10} rx={2} fill="#f4f2ee" />
          {Array.from({ length: 10 }, (_, i) => <rect key={i} x={434 + i * 12} y={362} width={5} height={6} fill="#1e1b26" />)}
        </g>
      )}
      {kind === "gambar" && (
        <g>
          <rect x={436} y={362} width={110} height={10} rx={3} fill="#2a2734" />
          <path d="M556 360 l30 -18" stroke="#ece6f8" strokeWidth={4} strokeLinecap="round" />
          <rect x={600} y={340} width={18} height={32} rx={3} fill="#c8734f" />
          {[0, 1, 2].map((i) => <line key={i} x1={604 + i * 5} y1={340} x2={600 + i * 8} y2={318} stroke={`hsl(${(hue + i * 80) % 360} 60% 50%)`} strokeWidth={3} strokeLinecap="round" />)}
        </g>
      )}
      {kind === "foto" && (
        <g>
          <rect x={596} y={344} width={44} height={28} rx={5} fill="#2a2734" />
          <circle cx={618} cy={358} r={10} fill="#4a4560" />
          <circle cx={618} cy={358} r={5} fill="#7cc4ff" opacity={0.7} />
          <rect x={600} y={338} width={12} height={7} rx={2} fill="#2a2734" />
        </g>
      )}
      {kind === "rancang" && (
        <g>
          <rect x={592} y={338} width={50} height={34} fill="#efe6d6" stroke="#b9a98a" />
          <path d="M592 338 l25 -16 l25 16" fill="#e4d6bc" stroke="#b9a98a" />
          <rect x={604} y={352} width={9} height={20} fill="#b9a98a" />
        </g>
      )}
      {kind !== "musik" && kind !== "gambar" && <rect x={444} y={364} width={92} height={8} rx={2} fill="#3a3547" />}
      {/* cangkir */}
      <rect x={340} y={350} width={18} height={22} rx={3} fill={`hsl(${(hue + 160) % 360} 45% 70%)`} />
      {on && (
        <g className="rumah-steam" fill="none" stroke="#fff" strokeOpacity={0.75} strokeWidth={2} strokeLinecap="round">
          <path d="M349 346 q-4 -7 0 -14 t0 -14" />
        </g>
      )}
    </g>
  );
}
