import { useId, type ReactNode } from "react";
import { SYMBOL_BOTTOM, SYMBOL_TOP } from "@/components/brand/Brand";
import { cn } from "@/lib/utils";
import type { Bendera as BenderaSpec, Emblem, Shape } from "./identitas";

const SHAPE: Record<Shape, string> = {
  persegi: "M0 0 H150 V100 H0 Z",
  segitiga: "M0 0 L150 50 L0 100 Z",
  layang: "M0 0 H150 L116 50 L150 100 H0 Z",
  panji: "M0 0 H110 V100 L55 80 L0 100 Z",
  gelombang: "M0 0 H132 Q150 25 136 50 Q122 75 150 100 H0 Z",
};

/** Titik pusat lambang: digeser untuk bentuk yang meruncing. */
const CENTER: Record<Shape, [number, number]> = { persegi: [75, 50], segitiga: [48, 50], layang: [62, 50], panji: [55, 44], gelombang: [66, 50] };

/** Lambang digambar di kotak 40 × 40, berpusat di (20, 20). */
export function EmblemShape({ id, color }: { id: Emblem; color: string }) {
  const stroke = { fill: "none", stroke: color, strokeWidth: 3.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  const map: Record<Emblem, ReactNode> = {
    bintang: <path d="M20 3 L24.7 14.6 L37 15.5 L27.6 23.4 L30.5 35.5 L20 28.9 L9.5 35.5 L12.4 23.4 L3 15.5 L15.3 14.6 Z" fill={color} />,
    bulan: <path d="M24 3 A17 17 0 1 0 37 28 A13.5 13.5 0 1 1 24 3 Z" fill={color} />,
    gunung: <path d="M2 34 L15 11 L21 21 L27 13 L38 34 Z M12.5 15.5 L15 11 L17.6 15.6 Z" fill={color} />,
    ombak: <path d="M3 14 q4.25 -5 8.5 0 t8.5 0 t8.5 0 t8.5 0 M3 23 q4.25 -5 8.5 0 t8.5 0 t8.5 0 t8.5 0 M3 32 q4.25 -5 8.5 0 t8.5 0 t8.5 0 t8.5 0" {...stroke} />,
    kuas: (
      <g>
        <path d="M33 4 L18 22" {...stroke} strokeWidth={4} />
        <path d="M17 20 Q9 20 8 28 Q7 34 3 36 Q14 38 19 32 Q22 28 20 23 Z" fill={color} />
      </g>
    ),
    pena: <path d="M20 3 L30 18 L22 36 H18 L10 18 Z M20 20 V30" fill={color} stroke={color} strokeWidth={1} />,
    nada: (
      <g fill={color}>
        <ellipse cx={13} cy={30} rx={7} ry={5.5} transform="rotate(-20 13 30)" />
        <path d="M18.5 29 V5 Q28 7 32 15 Q27 12 21.5 12 V29 Z" />
      </g>
    ),
    kaset: (
      <g>
        <rect x={3} y={8} width={34} height={24} rx={3} fill={color} />
        <circle cx={13} cy={19} r={4} fill="none" stroke="#000" strokeOpacity={0.35} strokeWidth={2.5} />
        <circle cx={27} cy={19} r={4} fill="none" stroke="#000" strokeOpacity={0.35} strokeWidth={2.5} />
        <path d="M10 32 L13 26 H27 L30 32 Z" fill="#000" opacity={0.25} />
      </g>
    ),
    stik: (
      <g>
        <path d="M10 12 H30 Q38 12 38 24 Q38 33 32 32 L27 27 H13 L8 32 Q2 33 2 24 Q2 12 10 12 Z" fill={color} />
        <path d="M11 17 V25 M7 21 H15" stroke="#000" strokeOpacity={0.35} strokeWidth={2.4} strokeLinecap="round" />
        <circle cx={28} cy={19} r={2} fill="#000" opacity={0.35} />
        <circle cx={32} cy={23} r={2} fill="#000" opacity={0.35} />
      </g>
    ),
    kamera: (
      <g>
        <path d="M4 13 H12 L15 8 H25 L28 13 H36 V33 H4 Z" fill={color} />
        <circle cx={20} cy={22} r={7} fill="none" stroke="#000" strokeOpacity={0.35} strokeWidth={3} />
      </g>
    ),
    gedung: <path d="M3 19 L20 5 L37 19 H32 V35 H24 V25 H16 V35 H8 V19 Z" fill={color} />,
    kawung: (
      <g fill={color}>
        <ellipse cx={20} cy={10} rx={5.5} ry={8} />
        <ellipse cx={20} cy={30} rx={5.5} ry={8} />
        <ellipse cx={10} cy={20} rx={8} ry={5.5} />
        <ellipse cx={30} cy={20} rx={8} ry={5.5} />
      </g>
    ),
    daun: (
      <g>
        <path d="M6 34 Q4 10 34 5 Q36 30 6 34 Z" fill={color} />
        <path d="M8 32 L28 11" stroke="#000" strokeOpacity={0.3} strokeWidth={2} />
      </g>
    ),
    api: <path d="M20 3 Q30 14 29 23 Q32 20 31 15 Q37 22 35 29 Q32 37 20 37 Q8 37 6 28 Q5 20 13 14 Q13 20 16 22 Q14 12 20 3 Z" fill={color} />,
    mata: (
      <g>
        <path d="M2 20 Q20 2 38 20 Q20 38 2 20 Z" fill={color} />
        <circle cx={20} cy={20} r={6.5} fill="#000" opacity={0.4} />
      </g>
    ),
    zavora: (
      <g transform="translate(0 0) scale(0.4)" fill={color}>
        <path d={SYMBOL_BOTTOM} opacity={0.7} />
        <path d={SYMBOL_TOP} />
      </g>
    ),
  };
  return <>{map[id]}</>;
}

function Pattern({ spec }: { spec: BenderaSpec }) {
  const [a, b, c] = spec.warna;
  switch (spec.pola) {
    case "polos":
      return <rect width={150} height={100} fill={a} />;
    case "dua":
      return (
        <>
          <rect width={150} height={50} fill={a} />
          <rect y={50} width={150} height={50} fill={b} />
        </>
      );
    case "tiga":
      return (
        <>
          <rect width={150} height={34} fill={a} />
          <rect y={33} width={150} height={34} fill={b} />
          <rect y={66} width={150} height={34} fill={c} />
        </>
      );
    case "diagonal":
      return (
        <>
          <rect width={150} height={100} fill={a} />
          <path d="M0 100 L0 74 L118 0 H150 V6 L32 100 Z" fill={b} />
          <path d="M28 100 L150 22 V34 L46 100 Z" fill={c} />
        </>
      );
    case "lingkar":
      return (
        <>
          <rect width={150} height={100} fill={a} />
          <circle cx={62} cy={50} r={34} fill={b} />
          <circle cx={62} cy={50} r={40} fill="none" stroke={c} strokeWidth={4} />
        </>
      );
    case "kawung":
      return (
        <>
          <rect width={150} height={100} fill={a} />
          {Array.from({ length: 24 }, (_, i) => {
            const x = 12 + (i % 6) * 25;
            const y = 12 + Math.floor(i / 6) * 25;
            return (
              <g key={i} fill={b} opacity={0.55}>
                <ellipse cx={x} cy={y - 6} rx={3.4} ry={5.5} />
                <ellipse cx={x} cy={y + 6} rx={3.4} ry={5.5} />
                <ellipse cx={x - 6} cy={y} rx={5.5} ry={3.4} />
                <ellipse cx={x + 6} cy={y} rx={5.5} ry={3.4} />
                <circle cx={x} cy={y} r={1.6} fill={c} />
              </g>
            );
          })}
        </>
      );
    case "chevron":
      return (
        <>
          <rect width={150} height={100} fill={a} />
          <path d="M0 0 L60 50 L0 100 Z" fill={b} />
          <path d="M0 18 L38 50 L0 82 Z" fill={c} />
        </>
      );
    case "kotak":
      return (
        <>
          <rect width={150} height={100} fill={a} />
          {Array.from({ length: 48 }, (_, i) => {
            const x = (i % 12) * 12.5;
            const y = Math.floor(i / 12) * 25;
            return (i + Math.floor(i / 12)) % 2 ? <rect key={i} x={x} y={y} width={12.5} height={25} fill={b} opacity={0.5} /> : null;
          })}
          <rect y={88} width={150} height={12} fill={c} />
        </>
      );
  }
}

/** Bendera Ruang. `pole` menambah tiang; `wave` mengibarkannya. */
export function Bendera({ spec, className, pole, wave = true, title }: { spec: BenderaSpec; className?: string; pole?: boolean; wave?: boolean; title?: string }) {
  const id = useId().replace(/:/g, "");
  const [cx, cy] = CENTER[spec.bentuk];
  const flag = (
    <g className={wave ? "bendera-wave" : undefined}>
      <clipPath id={`b${id}`}>
        <path d={SHAPE[spec.bentuk]} />
      </clipPath>
      <g clipPath={`url(#b${id})`}>
        <Pattern spec={spec} />
        <rect width={150} height={100} fill={`url(#s${id})`} />
      </g>
      <linearGradient id={`s${id}`} x1="0" x2="1">
        <stop offset="0" stopColor="#000" stopOpacity="0.12" />
        <stop offset="0.35" stopColor="#fff" stopOpacity="0.12" />
        <stop offset="0.6" stopColor="#000" stopOpacity="0.08" />
        <stop offset="1" stopColor="#fff" stopOpacity="0.1" />
      </linearGradient>
      <g transform={`translate(${cx - 20} ${cy - 20})`}>
        <EmblemShape id={spec.lambang} color={spec.warnaLambang} />
      </g>
    </g>
  );
  return (
    <svg viewBox={pole ? "-14 -10 170 150" : "0 0 150 100"} className={cn("overflow-visible", className)} role={title ? "img" : undefined} aria-label={title} aria-hidden={title ? undefined : true}>
      {pole && (
        <>
          <rect x={-9} y={-6} width={6} height={150} rx={3} fill="#8a8f9e" />
          <circle cx={-6} cy={-8} r={5} fill="#d8b98a" />
        </>
      )}
      {flag}
    </svg>
  );
}
