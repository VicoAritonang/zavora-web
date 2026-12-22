import { memo } from "react";
import { rng } from "@/lib/utils";
import type { MotifId } from "./types";

/**
 * Sampul proyek yang digambar, untuk proyek yang tidak punya gambar.
 * Pemiliknya memilih motif yang menggambarkan cara kerjanya, bukan hiasan
 * acak: graf untuk pengetahuan yang terhubung, alir untuk pipeline, dst.
 */

const f = (n: number) => n.toFixed(1);

function Graf() {
  const r = rng(12);
  const titik = Array.from({ length: 17 }, (_, i) => {
    const a = i * 2.4;
    const j = 26 + Math.sqrt(i) * 52;
    return { x: 300 + Math.cos(a) * j * 1.25, y: 170 + Math.sin(a) * j * 0.72, r: i ? 5 + r() * 8 : 21 };
  });
  return (
    <>
      <g stroke="#fff" strokeOpacity={0.45} strokeWidth={1.5}>
        {titik.slice(1).map((t, i) => {
          const ke = titik[i < 6 ? 0 : i - 5];
          return <line key={i} className="mp-alir" strokeDasharray="5 7" x1={f(t.x)} y1={f(t.y)} x2={f(ke.x)} y2={f(ke.y)} style={{ animationDelay: `${i * -0.3}s` }} />;
        })}
      </g>
      {titik.map((t, i) => <circle key={i} className="mp-denyut" cx={f(t.x)} cy={f(t.y)} r={f(t.r)} fill="#fff" fillOpacity={i ? 0.85 : 1} style={{ animationDelay: `${i * -0.42}s` }} />)}
    </>
  );
}

function Alir() {
  return (
    <>
      {[84, 142, 200, 258].map((y, i) => (
        <g key={y}>
          <path className="mp-alir" d={`M-20 ${y}C140 ${y} 160 ${170 + (i - 1.5) * 10} 300 ${170 + (i - 1.5) * 10}S470 ${y} 620 ${y}`} fill="none" stroke="#fff" strokeOpacity={0.6} strokeWidth={2} strokeDasharray="14 10" style={{ animationDelay: `${i * -0.5}s` }} />
          <circle cx={70 + i * 14} cy={y} r={7} fill="#fff" /><rect x={500 - i * 12} y={y - 9} width={34} height={18} rx={5} fill="#fff" fillOpacity={0.9} />
        </g>
      ))}
      <rect className="mp-denyut" x={258} y={128} width={84} height={84} rx={20} fill="#fff" /><path d="M284 170l12 12l22 -24" stroke="var(--mp)" strokeWidth={7} fill="none" strokeLinecap="round" strokeLinejoin="round" />
    </>
  );
}

function Perisai() {
  return (
    <>
      {[150, 118, 86].map((r, i) => <circle key={r} className="mp-riak" cx={300} cy={166} r={r} fill="none" stroke="#fff" strokeOpacity={0.34} strokeWidth={1.5} style={{ animationDelay: `${i * -1.1}s` }} />)}
      <path d="M300 74L368 98V160C368 208 338 238 300 256C262 238 232 208 232 160V98Z" fill="#fff" />
      <path d="M268 164l23 23l42 -46" stroke="var(--mp)" strokeWidth={13} fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <rect className="mp-pindai" x={214} y={160} width={172} height={3} rx={1.5} fill="#fff" fillOpacity={0.9} />
      {[60, 110, 490, 540].map((x, i) => <rect key={x} className="mp-denyut" x={x - 22} y={90 + i * 34} width={44} height={11} rx={5.5} fill="#fff" fillOpacity={0.55} style={{ animationDelay: `${i * -0.8}s` }} />)}
    </>
  );
}

function Data() {
  const v = [46, 82, 64, 118, 96, 150, 128, 182, 164];
  return (
    <>
      {v.map((h, i) => <rect key={i} className="mp-tumbuh" x={128 + i * 40} y={262 - h} width={24} height={h} rx={6} fill="#fff" fillOpacity={0.35 + i * 0.07} style={{ animationDelay: `${i * -0.35}s` }} />)}
      <path d={`M${v.map((h, i) => `${140 + i * 40} ${240 - h}`).join("L")}`} fill="none" stroke="#fff" strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" />
      {v.map((h, i) => <circle key={i} cx={140 + i * 40} cy={240 - h} r={5} fill="#fff" />)}
    </>
  );
}

function Obrolan() {
  return (
    <>
      {[[110, 68, 210, 52, 0], [286, 138, 214, 66, 1], [140, 222, 176, 48, 0]].map(([x, y, w, h, k], i) => (
        <g key={i} className="mp-apung" style={{ animationDelay: `${i * -1.2}s` }}>
          <path d={`M${x + 18} ${y}h${w - 36}a18 18 0 0 1 18 18v${h - 36}a18 18 0 0 1 -18 18h${-(w - 36)}a18 18 0 0 1 -18 -18v${-(h - 36)}a18 18 0 0 1 18 -18z${k ? `M${x + w - 34} ${y + h - 2}l22 18l-2 -22z` : `M${x + 34} ${y + h - 2}l-22 18l2 -22z`}`} fill="#fff" fillOpacity={k ? 1 : 0.8} />
          <g fill="var(--mp)" fillOpacity={0.7}><rect x={x + 22} y={y + h / 2 - 9} width={w * 0.62} height={6} rx={3} /><rect x={x + 22} y={y + h / 2 + 4} width={w * 0.4} height={6} rx={3} /></g>
        </g>
      ))}
    </>
  );
}

function Orbit() {
  return (
    <g transform="translate(300 166)">
      {[70, 116, 162].map((r, i) => (
        <g key={r}>
          <ellipse rx={r * 1.35} ry={r * 0.72} fill="none" stroke="#fff" strokeOpacity={0.4} strokeWidth={1.5} />
          <g className="mp-putar" style={{ animationDuration: `${11 + i * 6}s`, animationDirection: i % 2 ? "reverse" : "normal" }}><circle cx={r * 0.98} r={9 + i * 3} fill="#fff" fillOpacity={0.92 - i * 0.1} /></g>
        </g>
      ))}
      <circle className="mp-denyut" r={31} fill="#fff" /><circle r={13} fill="var(--mp)" />
    </g>
  );
}

function Surya() {
  return (
    <>
      <circle cx={430} cy={96} r={44} fill="#fff" /><g className="mp-putar" style={{ transformOrigin: "430px 96px", animationDuration: "50s" }} stroke="#fff" strokeWidth={5} strokeLinecap="round" strokeOpacity={0.8}>{Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; return <line key={i} x1={f(430 + Math.cos(a) * 58)} y1={f(96 + Math.sin(a) * 58)} x2={f(430 + Math.cos(a) * 74)} y2={f(96 + Math.sin(a) * 74)} />; })}</g>
      {[0, 1].map((k) => (
        <g key={k} transform={`translate(${84 + k * 206} ${164 + k * 20}) skewX(-18)`}>
          <rect width={186} height={86} rx={5} fill="#fff" fillOpacity={0.92} />
          {Array.from({ length: 8 }, (_, i) => <rect key={i} className="mp-denyut" x={7 + (i % 4) * 44} y={7 + Math.floor(i / 4) * 38} width={40} height={34} rx={2} fill="var(--mp)" fillOpacity={0.72} style={{ animationDelay: `${(i + k * 3) * -0.4}s` }} />)}
        </g>
      ))}
    </>
  );
}

function Peta() {
  const r = rng(8);
  const titik = Array.from({ length: 120 }, () => [40 + r() * 520, 40 + r() * 230]).filter(([x, y]) => Math.sin(x / 62) + Math.cos(y / 38) > -0.25);
  return (
    <>
      <g fill="#fff" fillOpacity={0.42}>{titik.map(([x, y], i) => <circle key={i} cx={f(x)} cy={f(y)} r={3} />)}</g>
      <g fill="none" stroke="#fff" strokeWidth={2.4}>
        {["M150 208Q300 40 470 120", "M150 208Q250 120 360 226", "M150 208Q120 110 230 76"].map((d, i) => <path key={d} className="mp-alir" d={d} strokeDasharray="9 8" style={{ animationDelay: `${i * -0.7}s` }} />)}
      </g>
      {[[150, 208, 12], [470, 120, 8], [360, 226, 8], [230, 76, 8]].map(([x, y, q], i) => <circle key={i} className="mp-denyut" cx={x} cy={y} r={q} fill="#fff" style={{ animationDelay: `${i * -0.6}s` }} />)}
    </>
  );
}

const ISI: Record<MotifId, () => React.ReactNode> = { graf: Graf, alir: Alir, perisai: Perisai, data: Data, obrolan: Obrolan, orbit: Orbit, surya: Surya, peta: Peta };

export const MotifProyek = memo(function MotifProyek({ motif, warna, besar }: { motif: MotifId; warna: string; besar?: boolean }) {
  const Isi = ISI[motif];
  return (
    <svg viewBox="0 0 600 340" preserveAspectRatio={besar ? "xMidYMin slice" : "xMidYMid slice"} aria-hidden className="mp block h-full w-full" style={{ "--mp": warna, background: `radial-gradient(120% 130% at 82% 0%, color-mix(in oklab, ${warna} 74%, #ffffff), ${warna} 46%, color-mix(in oklab, ${warna} 58%, #000000))` } as React.CSSProperties}>
      <Isi />
    </svg>
  );
});
