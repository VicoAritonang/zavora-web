"use client";

import type { ReactNode } from "react";
import { rng } from "@/lib/utils";
import type { Elemen, RuangId } from "@/features/tata/types";
import type { DecorId } from "./config";
import { Bookshelf, Cat, Neon, Shadow } from "./parts";

/**
 * Katalog benda rumah. Setiap benda digambar di titik asal (0,0) = dasar
 * tengahnya, jadi bisa dipindah, diperbesar, dan dibalik sebagai satu
 * elemen. Benda gratis berid pendek ("tanaman"); benda toko berawalan
 * "benda-" dan hanya bisa dipasang bila dimiliki.
 */

export interface GambarProps {
  hue: number;
  varian: number;
  teks: string;
  /** lampu menyala (malam, atau pemilik sedang bekerja) */
  nyala: boolean;
}

export interface BendaDef {
  id: string;
  label: string;
  kelompok: "tanaman" | "perabot" | "lampu" | "dinding" | "hewan" | "langka";
  lapis: "belakang" | "depan";
  /** kotak kira-kira di atas titik jangkar: lebar, tinggi (untuk sorotan & area klik) */
  box: [number, number];
  warna: boolean;
  varian?: string[];
  teks?: boolean;
  /** cahaya yang dipancarkan saat menyala: [dx, dy, radius] relatif jangkar */
  cahaya?: [number, number, number];
  gambar: (p: GambarProps) => ReactNode;
}

const hsl = (h: number, s: number, l: number) => `hsl(${Math.round(h) % 360} ${s}% ${l}%)`;

function Pot({ hue, w = 34 }: { hue: number; w?: number }) {
  return (
    <>
      <path d={`M${-w} -64 H${w} L${w - 8} 0 H${-w + 8} Z`} fill={hsl(hue, 45, 55)} />
      <rect x={-w - 4} y={-70} width={w * 2 + 8} height={12} rx={4} fill={hsl(hue, 45, 45)} />
    </>
  );
}

const PLANT_LEAVES: [number, number, number][] = [[-30, -150, -60], [24, -170, 40], [-4, -196, -6], [40, -120, 70], [-46, -110, -80]];

export const BENDA: BendaDef[] = [
  {
    id: "tanaman",
    label: "Tanaman",
    kelompok: "tanaman",
    lapis: "depan",
    box: [120, 220],
    warna: true,
    varian: ["Monstera", "Kaktus", "Lidah mertua"],
    gambar: ({ hue, varian }) => (
      <>
        <Shadow cx={0} cy={4} rx={46} />
        <g className="rumah-swing">
          {varian === 1 ? (
            <g fill="#4f8f4f">
              <rect x={-14} y={-170} width={28} height={110} rx={14} />
              <rect x={-44} y={-140} width={20} height={56} rx={10} />
              <rect x={24} y={-150} width={20} height={64} rx={10} />
              <rect x={-30} y={-104} width={20} height={10} fill="#4f8f4f" />
              <rect x={10} y={-104} width={20} height={10} fill="#4f8f4f" />
              <circle cx={0} cy={-176} r={7} fill="#ff8fb1" />
            </g>
          ) : varian === 2 ? (
            <g>
              {[-22, -8, 6, 20].map((x, i) => (
                <path key={x} d={`M${x} -60 Q${x - 6 + i * 3} -140 ${x + (i - 1.5) * 8} ${-180 - (i % 2) * 20} Q${x + 10} -120 ${x + 10} -60 Z`} fill={i % 2 ? "#3f7a45" : "#5c9a52"} stroke="#c9d87a" strokeWidth={2} />
              ))}
            </g>
          ) : (
            PLANT_LEAVES.map(([lx, ly, rot], i) => (
              <g key={i}>
                <path d={`M0 -60 Q${lx * 0.4} ${ly * 0.5} ${lx} ${ly}`} stroke="#3b6b3a" strokeWidth={4} fill="none" />
                <ellipse cx={lx} cy={ly} rx={30} ry={18} transform={`rotate(${rot} ${lx} ${ly})`} fill={i % 2 ? "#3f8a4a" : "#4e9e58"} />
              </g>
            ))
          )}
        </g>
        <Pot hue={hue} />
      </>
    ),
  },
  {
    id: "tanaman-gantung",
    label: "Tanaman gantung",
    kelompok: "tanaman",
    lapis: "depan",
    box: [110, 200],
    warna: true,
    gambar: ({ hue }) => (
      <g className="rumah-swing">
        <path d="M0 -600 V-150 M-30 -150 L0 -200 L30 -150" stroke="#6b5a4a" strokeWidth={2} fill="none" />
        <path d="M-34 -150 H34 L24 -112 H-24 Z" fill={hsl(hue, 40, 60)} />
        {[-28, -12, 6, 22].map((x, i) => (
          <path key={x} d={`M${x} -118 q${(i % 2 ? 1 : -1) * 14} 50 ${(i % 2 ? 1 : -1) * 4} ${90 + i * 12}`} stroke="#3f8a4a" strokeWidth={4} fill="none" strokeLinecap="round" />
        ))}
        {[-34, -14, 12, 30].map((x, i) => <ellipse key={x} cx={x} cy={-60 + i * 14} rx={9} ry={6} fill="#4e9e58" />)}
      </g>
    ),
  },
  {
    id: "kucing",
    label: "Kucing",
    kelompok: "hewan",
    lapis: "depan",
    box: [110, 70],
    warna: false,
    varian: ["Oren", "Hitam", "Abu", "Belang tiga"],
    gambar: ({ varian }) => <Cat x={0} y={0} coat={varian} />,
  },
  {
    id: "rak-buku",
    label: "Rak buku",
    kelompok: "perabot",
    lapis: "belakang",
    box: [120, 246],
    warna: true,
    varian: ["Tinggi", "Pendek"],
    gambar: ({ hue, varian }) => (varian === 1 ? <Bookshelf x={-70} y={-130} w={140} h={130} hue={hue} /> : <Bookshelf x={-55} y={-240} hue={hue} />),
  },
  {
    id: "karpet",
    label: "Karpet",
    kelompok: "perabot",
    lapis: "belakang",
    box: [540, 104],
    warna: true,
    varian: ["Bulat bermotif", "Oval polos", "Persegi garis"],
    gambar: ({ hue, varian }) =>
      varian === 1 ? (
        <ellipse cx={0} cy={-34} rx={200} ry={34} fill={hsl(hue, 40, 62)} opacity={0.9} />
      ) : varian === 2 ? (
        <g>
          <path d="M-220 -8 L-170 -96 H170 L220 -8 Z" fill={hsl(hue, 40, 58)} />
          {[0, 1, 2, 3].map((i) => <path key={i} d={`M${-210 + i * 6} ${-20 - i * 20} H${210 - i * 6}`} stroke={hsl(hue + 30, 50, 75)} strokeWidth={5} />)}
        </g>
      ) : (
        <g>
          <ellipse cx={0} cy={-52} rx={270} ry={52} fill={hsl(hue, 40, 62)} />
          <ellipse cx={0} cy={-52} rx={232} ry={42} fill="none" stroke={hsl(hue, 45, 78)} strokeWidth={6} strokeDasharray="2 10" />
          <ellipse cx={0} cy={-52} rx={150} ry={26} fill={hsl(hue + 30, 45, 70)} opacity={0.8} />
        </g>
      ),
  },
  {
    id: "neon",
    label: "Papan neon",
    kelompok: "dinding",
    lapis: "belakang",
    box: [260, 64],
    warna: true,
    teks: true,
    gambar: ({ hue, teks }) => <Neon x={0} y={-28} text={teks} hue={hue} />,
  },
  {
    id: "poster",
    label: "Poster",
    kelompok: "dinding",
    lapis: "belakang",
    box: [100, 132],
    warna: true,
    varian: ["Sidik Jari", "Poligon", "Bulan"],
    gambar: ({ hue, varian }) => (
      <g>
        <rect x={-48} y={-128} width={96} height={128} fill="#fff" />
        <rect x={-42} y={-122} width={84} height={116} fill={hsl(hue, 70, 85)} />
        {varian === 1 ? (
          <g>
            <path d="M-30 -20 L0 -100 L30 -20 Z" fill={hsl(hue, 80, 60)} />
            <path d="M-10 -20 L14 -70 L36 -20 Z" fill={hsl(hue + 40, 80, 65)} opacity={0.85} />
          </g>
        ) : varian === 2 ? (
          <g>
            <circle cx={0} cy={-70} r={26} fill={hsl(hue + 30, 80, 92)} />
            <circle cx={10} cy={-76} r={22} fill={hsl(hue, 70, 85)} />
          </g>
        ) : (
          <g>
            <ellipse cx={10} cy={-80} rx={42} ry={22} fill={hsl(hue, 90, 72)} opacity={0.8} transform="rotate(-24 10 -80)" />
            <ellipse cx={-8} cy={-50} rx={36} ry={18} fill={hsl(hue + 30, 85, 70)} opacity={0.6} transform="rotate(-24 -8 -50)" />
          </g>
        )}
      </g>
    ),
  },
  {
    id: "lukisan",
    label: "Lukisan poligon",
    kelompok: "dinding",
    lapis: "belakang",
    box: [150, 110],
    warna: true,
    gambar: ({ hue }) => {
      const r = rng(hue * 13 + 7);
      return (
        <g>
          <rect x={-74} y={-110} width={148} height={110} fill="#2b2730" />
          <rect x={-66} y={-102} width={132} height={94} fill={hsl(hue, 30, 92)} />
          {Array.from({ length: 9 }, (_, i) => {
            const x = -66 + (i % 3) * 44;
            const y = -102 + Math.floor(i / 3) * 31;
            return <path key={i} d={`M${x} ${y} L${x + 44} ${y + (r() > 0.5 ? 31 : 0)} L${x + (r() > 0.5 ? 44 : 0)} ${y + 31} Z`} fill={hsl(hue + r() * 80, 60 + r() * 20, 55 + r() * 25)} />;
          })}
        </g>
      );
    },
  },
  {
    id: "jam",
    label: "Jam dinding",
    kelompok: "dinding",
    lapis: "belakang",
    box: [80, 80],
    warna: true,
    gambar: ({ hue }) => (
      <g>
        <circle cx={0} cy={-38} r={38} fill={hsl(hue, 40, 40)} />
        <circle cx={0} cy={-38} r={31} fill="#fbf6ea" />
        {Array.from({ length: 12 }, (_, i) => {
          const a = (i / 12) * Math.PI * 2;
          return <circle key={i} cx={(Math.sin(a) * 25).toFixed(1)} cy={(-38 - Math.cos(a) * 25).toFixed(1)} r={i % 3 ? 1.4 : 2.4} fill="#3b3646" />;
        })}
        <line x1={0} y1={-38} x2={0} y2={-58} stroke="#3b3646" strokeWidth={3} strokeLinecap="round" className="rumah-jam-menit" />
        <line x1={0} y1={-38} x2={13} y2={-38} stroke="#3b3646" strokeWidth={4} strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: "lampu-gantung",
    label: "Lampu gantung",
    kelompok: "lampu",
    lapis: "depan",
    box: [80, 60],
    warna: true,
    cahaya: [0, 30, 220],
    gambar: ({ hue, nyala }) => (
      <g className="rumah-swing">
        <line x1={0} y1={-700} x2={0} y2={-36} stroke="#2b2730" strokeWidth={2} />
        <path d="M-34 0 Q0 -54 34 0 Z" fill={hsl(hue, 18, 22)} />
        <ellipse cx={0} cy={0} rx={34} ry={6} fill={nyala ? "#ffe6a6" : "#57506a"} />
      </g>
    ),
  },
  {
    id: "lampu-lantai",
    label: "Lampu lantai",
    kelompok: "lampu",
    lapis: "depan",
    box: [90, 250],
    warna: true,
    cahaya: [0, -200, 160],
    gambar: ({ hue, nyala }) => (
      <g>
        <Shadow cx={0} cy={2} rx={34} />
        <rect x={-22} y={-8} width={44} height={8} rx={4} fill="#2b2730" />
        <rect x={-3} y={-210} width={6} height={204} fill="#2b2730" />
        <path d="M-40 -170 L-26 -240 H26 L40 -170 Z" fill={nyala ? hsl(hue, 70, 82) : hsl(hue, 30, 55)} />
      </g>
    ),
  },
  {
    id: "untaian",
    label: "Untaian lampu",
    kelompok: "lampu",
    lapis: "belakang",
    box: [660, 50],
    warna: false,
    gambar: ({ nyala }) => {
      const pts = Array.from({ length: 15 }, (_, i) => {
        const t = i / 14;
        return [-330 + t * 660, -34 + Math.sin(t * Math.PI * 3) ** 2 * 22] as const;
      });
      return (
        <g>
          <path d={`M${pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L")}`} stroke="#4b4456" strokeWidth={1.5} fill="none" />
          {pts.map(([x, y], i) => (
            <g key={i} className={nyala ? "rumah-twinkle" : undefined} style={{ animationDelay: `${(i % 5) * 0.45}s` }}>
              {nyala && <circle cx={x.toFixed(1)} cy={(y + 6).toFixed(1)} r={9} fill={["#ffd36b", "#ff9ec4", "#a7d8ff", "#c9b8ff"][i % 4]} opacity={0.35} />}
              <circle cx={x.toFixed(1)} cy={(y + 6).toFixed(1)} r={4} fill={nyala ? ["#ffd36b", "#ff9ec4", "#a7d8ff", "#c9b8ff"][i % 4] : "#cfc8d8"} />
            </g>
          ))}
        </g>
      );
    },
  },
  {
    id: "gitar",
    label: "Gitar",
    kelompok: "perabot",
    lapis: "depan",
    box: [80, 230],
    warna: true,
    gambar: ({ hue }) => (
      <g transform="rotate(-12)">
        <Shadow cx={0} cy={2} rx={34} />
        <rect x={-5} y={-226} width={10} height={140} fill="#3b2a20" />
        <rect x={-9} y={-236} width={18} height={18} rx={3} fill="#2b1d16" />
        <ellipse cx={0} cy={-62} rx={40} ry={46} fill={hsl(hue, 55, 50)} />
        <ellipse cx={0} cy={-110} rx={30} ry={30} fill={hsl(hue, 55, 50)} />
        <circle cx={0} cy={-88} r={11} fill="#1e1612" />
        <rect x={-14} y={-38} width={28} height={6} rx={2} fill="#2b1d16" />
      </g>
    ),
  },
  {
    id: "pemutar-piringan",
    label: "Pemutar piringan",
    kelompok: "perabot",
    lapis: "depan",
    box: [150, 140],
    warna: true,
    gambar: ({ hue }) => (
      <g>
        <Shadow cx={0} cy={2} rx={70} />
        <rect x={-70} y={-96} width={140} height={96} rx={6} fill={hsl(hue, 25, 38)} />
        <rect x={-62} y={-88} width={124} height={22} rx={3} fill={hsl(hue, 25, 30)} />
        <rect x={-72} y={-112} width={144} height={18} rx={4} fill="#2b2730" />
        <g transform="translate(-10 -114) scale(1 0.3)">
          <g className="rumah-spin">
            <circle r={44} fill="#141219" />
            <circle r={30} fill="none" stroke="#2c2836" strokeWidth={2} />
            <circle r={12} fill={hsl(hue + 40, 70, 60)} />
          </g>
        </g>
        <path d="M48 -118 L30 -110" stroke="#c9c4d6" strokeWidth={3} strokeLinecap="round" />
      </g>
    ),
  },
  {
    id: "kursi",
    label: "Kursi baca",
    kelompok: "perabot",
    lapis: "depan",
    box: [160, 150],
    warna: true,
    gambar: ({ hue }) => (
      <g>
        <Shadow cx={0} cy={2} rx={80} o={0.2} />
        <rect x={-62} y={-150} width={124} height={96} rx={34} fill={hsl(hue, 35, 45)} />
        <rect x={-70} y={-70} width={140} height={46} rx={16} fill={hsl(hue, 38, 54)} />
        <rect x={-80} y={-100} width={30} height={78} rx={14} fill={hsl(hue, 35, 40)} />
        <rect x={50} y={-100} width={30} height={78} rx={14} fill={hsl(hue, 35, 40)} />
        <rect x={-60} y={-24} width={8} height={24} fill="#3b2a20" />
        <rect x={52} y={-24} width={8} height={24} fill="#3b2a20" />
      </g>
    ),
  },
  {
    id: "tumpukan-buku",
    label: "Tumpukan buku",
    kelompok: "perabot",
    lapis: "depan",
    box: [90, 80],
    warna: true,
    gambar: ({ hue }) => (
      <g>
        <Shadow cx={0} cy={2} rx={44} />
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={-40 + (i % 2) * 6} y={-18 - i * 17} width={78 - i * 6} height={16} rx={2} fill={hsl(hue + i * 40, 45, 50 + i * 5)} transform={i === 3 ? `rotate(-6 0 ${-18 - i * 17})` : undefined} />
        ))}
      </g>
    ),
  },
  // ── langka (toko) ──────────────────────────────────────────────────
  {
    id: "benda-lampu-lava",
    label: "Lampu Lava",
    kelompok: "langka",
    lapis: "depan",
    box: [60, 150],
    warna: true,
    cahaya: [0, -80, 120],
    gambar: ({ hue }) => (
      <g>
        <Shadow cx={0} cy={2} rx={28} />
        <path d="M-24 0 L-16 -26 H16 L24 0 Z" fill="#c9c4d6" />
        <path d="M-16 -26 L-22 -120 H22 L16 -26 Z" fill={hsl(hue + 180, 60, 25)} opacity={0.85} />
        <g className="rumah-lava">
          <ellipse cx={-4} cy={-60} rx={10} ry={14} fill={hsl(hue, 90, 60)} />
          <ellipse cx={6} cy={-92} rx={7} ry={10} fill={hsl(hue + 20, 90, 65)} />
        </g>
        <path d="M-22 -120 L-12 -140 H12 L22 -120 Z" fill="#c9c4d6" />
      </g>
    ),
  },
  {
    id: "benda-bola-disko",
    label: "Bola Disko",
    kelompok: "langka",
    lapis: "depan",
    box: [80, 80],
    warna: false,
    cahaya: [0, -36, 260],
    gambar: () => (
      <g>
        <line x1={0} y1={-700} x2={0} y2={-74} stroke="#2b2730" strokeWidth={2} />
        <g className="rumah-spin-slow">
          <circle cx={0} cy={-38} r={36} fill="#c9cbd6" />
          {Array.from({ length: 36 }, (_, i) => {
            const row = Math.floor(i / 6);
            const col = i % 6;
            return <rect key={i} x={-30 + col * 10} y={-70 + row * 10} width={9} height={9} fill={(row + col) % 3 ? "#e9ecf5" : "#8f96b0"} />;
          })}
        </g>
        <g className="rumah-twinkle">
          {[[-80, -20], [70, -60], [-50, 40], [90, 30]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r={3} fill="#fff" opacity={0.8} />)}
        </g>
      </g>
    ),
  },
  {
    id: "benda-piringan-emas",
    label: "Piringan Emas",
    kelompok: "langka",
    lapis: "belakang",
    box: [110, 140],
    warna: false,
    gambar: () => (
      <g>
        <rect x={-54} y={-138} width={108} height={138} fill="#1c1a22" />
        <rect x={-48} y={-132} width={96} height={126} fill="#2b2833" />
        <circle cx={0} cy={-80} r={38} fill="#e8b84a" />
        <circle cx={0} cy={-80} r={28} fill="none" stroke="#c99a2e" strokeWidth={2} />
        <circle cx={0} cy={-80} r={9} fill="#fff3c4" />
        <rect x={-32} y={-30} width={64} height={12} fill="#e8b84a" />
        <path d="M-30 -112 L-10 -96" stroke="#fff" strokeOpacity={0.55} strokeWidth={4} className="rumah-kilau" />
      </g>
    ),
  },
  {
    id: "benda-akuarium",
    label: "Akuarium",
    kelompok: "langka",
    lapis: "depan",
    box: [190, 190],
    warna: true,
    gambar: ({ hue }) => (
      <g>
        <Shadow cx={0} cy={2} rx={96} />
        <rect x={-90} y={-60} width={180} height={60} fill="#5c3d24" />
        <rect x={-86} y={-180} width={172} height={120} rx={6} fill={hsl(195, 70, 70)} opacity={0.75} />
        <rect x={-86} y={-84} width={172} height={24} fill="#d9c08e" opacity={0.9} />
        <path d="M-60 -84 q6 -40 -6 -60 M40 -84 q-8 -30 6 -56" stroke="#3f8a4a" strokeWidth={5} fill="none" strokeLinecap="round" />
        {[0, 1, 2].map((i) => (
          <g key={i} className="rumah-ikan" style={{ animationDelay: `${i * -2.3}s`, animationDuration: `${7 + i * 2}s` }}>
            <g transform={`translate(0 ${-150 + i * 22})`}>
              <ellipse cx={0} cy={0} rx={12} ry={7} fill={hsl(hue + i * 50, 90, 60)} />
              <path d="M10 0 l10 -7 v14 Z" fill={hsl(hue + i * 50, 90, 55)} />
              <circle cx={-6} cy={-2} r={1.6} fill="#1e1b26" />
            </g>
          </g>
        ))}
        <rect x={-90} y={-186} width={180} height={8} rx={3} fill="#2b2730" />
      </g>
    ),
  },
  {
    id: "benda-arkade",
    label: "Mesin Arkade",
    kelompok: "langka",
    lapis: "depan",
    box: [120, 270],
    warna: true,
    cahaya: [0, -190, 150],
    gambar: ({ hue }) => (
      <g>
        <Shadow cx={0} cy={2} rx={62} o={0.22} />
        <path d="M-56 0 V-200 L-46 -266 H46 L56 -200 V0 Z" fill={hsl(hue, 60, 35)} />
        <rect x={-42} y={-256} width={84} height={26} rx={4} fill={hsl(hue + 40, 90, 60)} className="rumah-neon" />
        <rect x={-40} y={-220} width={80} height={64} rx={4} fill="#0c0a1e" />
        <g className="rumah-twinkle">
          <rect x={-28} y={-206} width={10} height={10} fill={hsl(hue + 120, 90, 65)} />
          <rect x={6} y={-190} width={10} height={10} fill={hsl(hue + 200, 90, 65)} />
          <rect x={-8} y={-176} width={30} height={4} fill="#fff" />
        </g>
        <path d="M-50 -150 H50 L56 -120 H-56 Z" fill={hsl(hue, 50, 28)} />
        <circle cx={-20} cy={-136} r={6} fill="#ff4d6d" />
        <circle cx={14} cy={-136} r={6} fill="#ffd36b" />
        <rect x={-14} y={-90} width={28} height={36} rx={3} fill="#1e1b26" />
      </g>
    ),
  },
  {
    id: "benda-garuda-piksel",
    label: "Garuda Piksel",
    kelompok: "langka",
    lapis: "depan",
    box: [140, 170],
    warna: false,
    gambar: () => {
      // 14 × 12 piksel, digambar dari baris teks
      const rows = ["......##......", ".....####.....", "#....#..#....#", "##..######..##", "###.######.###", "##############", ".############.", "...########...", "....######....", "....##..##....", "...##....##...", "..##......##.."];
      return (
        <g>
          <Shadow cx={0} cy={2} rx={60} />
          <rect x={-46} y={-26} width={92} height={26} fill="#5c3d24" />
          <g transform="translate(-63 -170)">
            {rows.flatMap((row, y) => [...row].map((c, x) => (c === "#" ? <rect key={`${x}-${y}`} x={x * 9} y={y * 12} width={9} height={12} fill={y < 2 ? "#ffd36b" : (x + y) % 3 ? "#e8a317" : "#c47f10"} /> : null)))}
          </g>
        </g>
      );
    },
  },
  {
    id: "benda-bonsai-emas",
    label: "Bonsai Emas",
    kelompok: "langka",
    lapis: "depan",
    box: [150, 160],
    warna: false,
    gambar: () => (
      <g>
        <Shadow cx={0} cy={2} rx={60} />
        <path d="M-56 -30 H56 L44 0 H-44 Z" fill="#2b2730" />
        <path d="M-4 -30 C-6 -60 -30 -70 -20 -96 M0 -40 C10 -70 30 -80 22 -110" stroke="#5c3d24" strokeWidth={9} fill="none" strokeLinecap="round" />
        <g className="rumah-kilau">
          {[[-30, -104, 30], [24, -122, 34], [-4, -140, 26], [44, -96, 20]].map(([x, y, r], i) => (
            <ellipse key={i} cx={x} cy={y} rx={r} ry={r * 0.6} fill={i % 2 ? "#f2c14e" : "#e8a317"} />
          ))}
        </g>
      </g>
    ),
  },
  {
    id: "benda-kucing-kosmik",
    label: "Kucing Kosmik",
    kelompok: "langka",
    lapis: "depan",
    box: [110, 80],
    warna: false,
    cahaya: [0, -20, 90],
    gambar: () => <Cat x={0} y={0} coat={9} />,
  },
];

export const bendaById = (id: string) => BENDA.find((b) => b.id === id);
export const isTokoBenda = (id: string) => id.startsWith("benda-");

/** Tatanan bawaan dari daftar dekor lama: posisinya sama persis dengan gambar ruangan sebelumnya. */
const DEFAULT_POS: Record<RuangId, [DecorId, string, number, number, number, boolean, "belakang" | "depan", number][]> = {
  studio: [
    ["lampu-tumblr", "untaian", 500, 130, 1, false, "belakang", 0],
    ["poster", "poster", 588, 240, 1, false, "belakang", 0],
    ["neon", "neon", 350, 188, 1, false, "belakang", 0],
    ["rak-buku", "rak-buku", 205, 452, 1, false, "belakang", 0],
    ["karpet", "karpet", 490, 597, 1, false, "belakang", 0],
    ["kucing", "kucing", 760, 560, 0.9, true, "depan", 0],
    ["lampu-gantung", "lampu-gantung", 500, 128, 1, false, "depan", 0],
    ["tanaman", "tanaman", 930, 610, 1.05, false, "depan", 0],
  ],
  galeri: [
    ["karpet", "karpet", 500, 612, 1, false, "belakang", 0],
    ["kucing", "kucing", 560, 492, 0.6, false, "depan", 0],
    ["tanaman", "tanaman", 70, 612, 1.1, false, "depan", 0],
  ],
  piala: [
    ["lampu-tumblr", "untaian", 500, 130, 1, false, "depan", 0],
    ["tanaman", "tanaman", 70, 612, 1, false, "depan", 0],
    ["kucing", "kucing", 820, 575, 0.85, true, "depan", 0],
  ],
  tamu: [
    ["karpet", "karpet", 490, 594, 1, false, "belakang", 1],
    ["kucing", "kucing", 548, 448, 0.7, false, "depan", 0],
    ["lampu-gantung", "lampu-gantung", 430, 128, 1, false, "depan", 0],
    ["lampu-tumblr", "untaian", 500, 130, 1, false, "depan", 0],
    ["tanaman", "tanaman", 930, 612, 1, false, "depan", 0],
  ],
};

export function elemenBawaan(dekor: DecorId[], hue: number): Elemen[] {
  return (Object.keys(DEFAULT_POS) as RuangId[]).flatMap((ruang) =>
    DEFAULT_POS[ruang]
      .filter(([d]) => dekor.includes(d))
      .map(([, benda, x, y, s, flip, lapis, varian]) => ({ id: `${ruang}${benda}`.replace(/[^a-z0-9]/g, ""), ruang, benda, x, y, s, flip, hue, varian, lapis, ...(benda === "neon" ? { teks: "" } : {}) })),
  );
}
