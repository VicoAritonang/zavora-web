"use client";

import { memo, useEffect, useMemo, useRef, type ReactNode } from "react";
import type { TrendVibe } from "@/lib/core/types";
import { rng } from "@/lib/utils";

/**
 * Pemandangan di belakang halaman, satu untuk tiap suasana Trend. Semua warna
 * dari token --dn-* (lihat palet.ts), jadi satu gambar punya versi siang dan
 * malam. Tiga kedalaman bergeser mengikuti kursor dan gulir (--px, --py).
 */

const W = 1600;
const H = 900;
const TAU = Math.PI * 2;
const f = (n: number) => n.toFixed(1);

function Lapis({ dalam, children }: { dalam: number; children: ReactNode }) {
  return <g className="dn-lapis" style={{ ["--dalam" as string]: dalam }}>{children}</g>;
}

/** Garis bukit halus dari beberapa gelombang sinus, ditutup sampai dasar gambar. */
function bukit(seed: number, dasar: number, tinggi: number, runcing = 0) {
  const r = rng(seed);
  const w = Array.from({ length: 4 }, (_, i) => ({ k: (i + 1) * (0.7 + r() * 0.7), p: r() * TAU, a: 1 / (i + 1) }));
  let d = `M-60 ${H + 40}`;
  for (let x = -60; x <= W + 60; x += runcing ? 40 : 26) {
    let y = 0;
    for (const g of w) y += Math.sin((x / W) * TAU * g.k + g.p) * g.a;
    const acak = runcing ? (r() - 0.5) * runcing : 0;
    d += `L${x} ${f(dasar - (y * 0.5 + 0.5) * tinggi + acak)}`;
  }
  return `${d}L${W + 60} ${H + 40}Z`;
}

/** Deret gedung: jalur siluet dan daftar jendela yang menyala. */
function kota(seed: number, dasar: number, min: number, maks: number, lebar: [number, number], rasio: number) {
  const r = rng(seed);
  let x = -20;
  let d = `M-20 ${H + 40}`;
  const jendela: { x: number; y: number; w: number; h: number; k: boolean }[] = [];
  while (x < W + 20) {
    const w = lebar[0] + r() * (lebar[1] - lebar[0]);
    const y = dasar - (min + r() ** 1.6 * (maks - min));
    const topi = r();
    d += `L${f(x)} ${f(y)}`;
    if (topi > 0.8) d += `L${f(x + w * 0.45)} ${f(y)}L${f(x + w * 0.5)} ${f(y - 34)}L${f(x + w * 0.55)} ${f(y)}`;
    else if (topi > 0.6) d += `L${f(x + w * 0.25)} ${f(y)}L${f(x + w * 0.25)} ${f(y - 14)}L${f(x + w * 0.75)} ${f(y - 14)}L${f(x + w * 0.75)} ${f(y)}`;
    d += `L${f(x + w)} ${f(y)}`;
    for (let jy = y + 14; jy < dasar + 40; jy += 19) for (let jx = x + 9; jx < x + w - 10; jx += 15) if (r() < rasio) jendela.push({ x: jx, y: jy, w: 6, h: 9, k: r() < 0.12 });
    x += w + (r() < 0.3 ? 8 : 0);
  }
  return { d: `${d}L${W + 20} ${H + 40}Z`, jendela };
}

function Jendela({ isi }: { isi: { x: number; y: number; w: number; h: number; k: boolean }[] }) {
  return (
    <g className="dn-jendela">
      {isi.map((j, i) => <rect key={i} x={f(j.x)} y={f(j.y)} width={j.w} height={j.h} rx={1} className={j.k ? "dn-kedip" : undefined} style={j.k ? { animationDelay: `${(i % 11) * -1.3}s` } : undefined} />)}
    </g>
  );
}

function Hujan() {
  const jauh = useMemo(() => kota(11, 690, 90, 330, [46, 108], 0.05), []);
  const dekat = useMemo(() => kota(29, 800, 40, 190, [70, 160], 0.13), []);
  const atap = useMemo(() => {
    const r = rng(5);
    return Array.from({ length: 9 }, (_, i) => ({ x: i * 200 - 60 + r() * 50, w: 170 + r() * 90, y: 806 + r() * 34, n: r() < 0.6 }));
  }, []);
  return (
    <>
      <g className="dn-awan" fill="var(--dn-tengah)">
        {[[180, 74, 1], [620, 40, 1.4], [1130, 82, 1.1], [1480, 44, 1.3]].map(([x, y, k], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${k})`} opacity={0.75}>
            <g className="dn-hanyut" style={{ animationDuration: `${38 + i * 9}s` }}>
              <ellipse rx={170} ry={40} /><ellipse cx={-70} cy={-26} rx={82} ry={44} /><ellipse cx={40} cy={-38} rx={100} ry={54} /><ellipse cx={118} cy={-14} rx={68} ry={34} />
            </g>
          </g>
        ))}
      </g>
      <Lapis dalam={0.35}><path d={jauh.d} fill="var(--dn-jauh)" /><Jendela isi={jauh.jendela} /></Lapis>
      <Lapis dalam={0.7}><path d={dekat.d} fill="var(--dn-tengah)" /><Jendela isi={dekat.jendela} /></Lapis>
      <Lapis dalam={1.15}>
        {/* kampung di depan: atap pelana, tiang listrik, dan kabelnya */}
        {atap.map((a, i) => (
          <g key={i} fill="var(--dn-dekat)">
            <path d={`M${f(a.x - 14)} ${f(a.y + 34)}L${f(a.x + a.w * 0.5)} ${f(a.y - 22)}L${f(a.x + a.w + 14)} ${f(a.y + 34)}Z`} />
            <rect x={f(a.x)} y={f(a.y + 32)} width={f(a.w)} height={120} />
            {a.n && <rect className="dn-lampu" x={f(a.x + a.w * 0.42)} y={f(a.y + 46)} width={26} height={20} rx={2} />}
          </g>
        ))}
        <g stroke="var(--dn-dekat)" fill="none" strokeWidth={5}>
          {[230, 760, 1330].map((x) => <path key={x} d={`M${x} 900V598M${x - 42} 626H${x + 42}M${x - 30} 654H${x + 30}`} />)}
        </g>
        <g stroke="var(--dn-dekat)" fill="none" strokeWidth={1.6}>
          {[626, 654].map((y, i) => <path key={y} d={`M-40 ${y + 8}Q90 ${y + 46} ${230 - i * 6} ${y}Q495 ${y + 70} ${760 - i * 6} ${y}Q1045 ${y + 74} ${1330 - i * 6} ${y}Q1500 ${y + 44} 1660 ${y + 6}`} />)}
        </g>
        {/* tiga burung berteduh di kabel */}
        <g fill="var(--dn-dekat)">{[470, 496, 1010].map((x) => <path key={x} d={`M${x} 690q-7 -15 5 -18q9 -2 10 7l7 3l-7 2q-3 8 -15 6z`} />)}</g>
      </Lapis>
      <rect x={-60} y={862} width={W + 120} height={80} fill="var(--dn-genangan, var(--dn-dekat))" opacity={0.5} />
    </>
  );
}

function cabang(r: () => number, x: number, y: number, a: number, p: number, t: number, out: string[], ujung: [number, number][]) {
  const x2 = x + Math.cos(a) * p;
  const y2 = y + Math.sin(a) * p;
  const mx = (x + x2) / 2 + (r() - 0.5) * p * 0.4;
  const my = (y + y2) / 2 + (r() - 0.5) * p * 0.3;
  out.push(`<path d="M${f(x)} ${f(y)}Q${f(mx)} ${f(my)} ${f(x2)} ${f(y2)}" stroke-width="${f(t)}"/>`);
  if (p < 26 || t < 0.9) return void ujung.push([x2, y2]);
  const n = r() < 0.3 ? 3 : 2;
  for (let i = 0; i < n; i++) cabang(r, x2, y2, a + (i - (n - 1) / 2) * (0.75 + r() * 0.35) + (r() - 0.5) * 0.35, p * (0.66 + r() * 0.16), t * 0.62, out, ujung);
}

function pohon(seed: number, x: number, y: number, tinggi: number, tebal: number, condong = 0) {
  const out: string[] = [];
  const ujung: [number, number][] = [];
  cabang(rng(seed), x, y, -Math.PI / 2 + condong, tinggi, tebal, out, ujung);
  return { html: out.join(""), ujung };
}

function Seram() {
  const kiri = useMemo(() => pohon(7, 120, 860, 190, 30, 0.16), []);
  const kanan = useMemo(() => pohon(23, 1490, 850, 220, 34, -0.2), []);
  const nisan = useMemo(() => {
    const r = rng(9);
    return Array.from({ length: 13 }, (_, i) => ({ x: 280 + i * 92 + r() * 36, y: 812 + Math.sin(i * 1.3) * 14, t: 34 + r() * 26, m: (r() - 0.5) * 16, j: r() < 0.5 }));
  }, []);
  return (
    <>
      <g className="dn-bulan" transform="translate(1180 210)">
        <circle r={190} fill="var(--dn-cahaya)" opacity={0.07} /><circle r={142} fill="var(--dn-cahaya)" opacity={0.1} />
        <circle r={104} fill="var(--dn-cahaya)" opacity="var(--dn-bulan-o)" />
        <g fill="var(--dn-langit-2)" opacity={0.28}><circle cx={-36} cy={-28} r={20} /><circle cx={30} cy={12} r={28} /><circle cx={-22} cy={44} r={13} /><circle cx={44} cy={-46} r={11} /></g>
      </g>
      <Lapis dalam={0.35}><path d={bukit(3, 760, 120)} fill="var(--dn-jauh)" /></Lapis>
      <Lapis dalam={0.65}>
        <path d={bukit(17, 822, 90)} fill="var(--dn-tengah)" />
        {/* joglo kosong yang lampunya masih menyala */}
        <g transform="translate(560 640)" fill="var(--dn-tengah)">
          <path d="M-190 84L-104 36L-58 -34H58L104 36L190 84Z" /><path d="M-64 -34L0 -58L64 -34Z" /><rect x={-150} y={82} width={300} height={90} />
          <rect className="dn-lampu dn-goyah" x={-96} y={104} width={30} height={38} /><rect className="dn-lampu dn-goyah" x={64} y={104} width={30} height={38} style={{ animationDelay: "-1.7s" }} />
          <path d="M-20 172V108H20V172Z" fill="var(--dn-dekat)" />
        </g>
      </Lapis>
      <g className="dn-kabut">
        {[[300, 770, 520], [980, 800, 640], [1440, 760, 420]].map(([x, y, r], i) => <ellipse key={i} className="dn-hanyut" style={{ animationDuration: `${26 + i * 8}s` }} cx={x} cy={y} rx={r} ry={46} fill="var(--dn-fx-1)" opacity={0.09} />)}
      </g>
      <Lapis dalam={1.1}>
        <path d={bukit(41, 872, 44)} fill="var(--dn-dekat)" />
        {nisan.map((n, i) => (
          <g key={i} transform={`translate(${f(n.x)} ${f(n.y)}) rotate(${f(n.m)})`} fill="var(--dn-dekat)">
            {n.j ? <path d={`M-15 60V${f(-n.t + 14)}Q0 ${f(-n.t - 10)} 15 ${f(-n.t + 14)}V60Z`} /> : <path d={`M-5 60V${f(-n.t)}H5V60ZM-17 ${f(-n.t + 16)}H17V${f(-n.t + 25)}H-17Z`} />}
          </g>
        ))}
        {[kiri, kanan].map((p, i) => <g key={i} className="dn-angin" style={{ transformOrigin: `${i ? 1490 : 120}px 860px` }} stroke="var(--dn-dekat)" fill="none" strokeLinecap="round" dangerouslySetInnerHTML={{ __html: p.html }} />)}
        {/* pasang-pasang mata yang sesekali berkedip di kegelapan */}
        {[[210, 742], [1392, 720], [1290, 838], [402, 846]].map(([x, y], i) => (
          <g key={i} className="dn-mata" style={{ animationDelay: `${i * -2.3}s` }} fill="var(--dn-fx-2)"><ellipse cx={x - 8} cy={y} rx={4.6} ry={3.2} /><ellipse cx={x + 8} cy={y} rx={4.6} ry={3.2} /></g>
        ))}
        {/* labu di pagar */}
        {[[760, 852, 1], [1130, 860, 0.8]].map(([x, y, k], i) => (
          <g key={i} transform={`translate(${x} ${y}) scale(${k})`}>
            <g fill="var(--dn-labu, var(--dn-fx-1))" opacity={0.85}><ellipse cx={-17} rx={18} ry={24} /><ellipse cx={17} rx={18} ry={24} /><ellipse rx={19} ry={26} /></g>
            <path d="M-3 -24q-2 -12 8 -16l4 5q-6 3 -5 11z" fill="var(--dn-dekat)" />
            <path className="dn-goyah" d="M-19 -4l8 -10l6 10zM19 -4l-8 -10l-6 10zM-20 6q20 16 40 0l-6 9l-6 -5l-5 6l-6 -6l-6 5z" fill="var(--dn-bg)" />
          </g>
        ))}
      </Lapis>
    </>
  );
}

function Gugur() {
  const ketapang = useMemo(() => pohon(12, 1400, 880, 210, 38, -0.12), []);
  const daun = useMemo(() => {
    const r = rng(77);
    return ketapang.ujung.flatMap(([x, y]) => Array.from({ length: 5 }, () => ({ x: x + (r() - 0.5) * 78, y: y + (r() - 0.5) * 44, u: 11 + r() * 15, a: Math.round(r() * 180), c: 1 + Math.floor(r() * 3) })));
  }, [ketapang]);
  const jatuh = useMemo(() => {
    const r = rng(31);
    return Array.from({ length: 90 }, () => ({ x: r() * W, y: 862 + r() * 34, u: 7 + r() * 11, a: Math.round((r() - 0.5) * 50), c: 1 + Math.floor(r() * 3) }));
  }, []);
  return (
    <>
      <g className="dn-bulan" transform="translate(420 360)"><circle r={250} fill="var(--dn-cahaya)" opacity={0.08} /><circle r={170} fill="var(--dn-cahaya)" opacity={0.12} /><circle r={96} fill="var(--dn-cahaya)" opacity="var(--dn-bulan-o)" /></g>
      {/* burung pulang */}
      <g className="dn-hanyut" style={{ animationDuration: "44s" }} stroke="var(--dn-dekat)" strokeWidth={3} fill="none" strokeLinecap="round">
        {[[620, 220, 1], [668, 246, 0.8], [574, 252, 0.8], [716, 268, 0.65], [530, 280, 0.65]].map(([x, y, k], i) => <path key={i} d="M-18 -6Q-8 -12 0 0Q8 -12 18 -6" transform={`translate(${x} ${y}) scale(${k})`} />)}
      </g>
      <Lapis dalam={0.3}><path d={bukit(8, 700, 190)} fill="var(--dn-jauh)" /></Lapis>
      <Lapis dalam={0.6}>
        <path d={bukit(19, 800, 150)} fill="var(--dn-tengah)" />
        {/* sekolah kecil di lereng, tempat ketapang biasanya tumbuh */}
        <g transform="translate(820 692)" fill="var(--dn-dekat)" opacity={0.75}><path d="M-124 10L-98 -26H98L124 10Z" /><rect x={-108} y={8} width={216} height={62} />{[-84, -44, 24, 64].map((x) => <rect key={x} className="dn-lampu" x={x} y={24} width={22} height={18} />)}<path d="M-150 72V-60" stroke="var(--dn-dekat)" strokeWidth={4} /><path className="dn-kibar" d="M-150 -60H-112V-36H-150Z" fill="var(--dn-fx-1)" style={{ transformOrigin: "-150px -48px" }} /></g>
      </Lapis>
      <Lapis dalam={1.1}>
        <path d={bukit(53, 884, 50)} fill="var(--dn-dekat)" />
        <g className="dn-angin" style={{ transformOrigin: "1400px 880px" }}>
          <g stroke="var(--dn-dekat)" fill="none" strokeLinecap="round" dangerouslySetInnerHTML={{ __html: ketapang.html }} />
          <g opacity="var(--dn-daun-o)">{daun.map((d, i) => <ellipse key={i} cx={f(d.x)} cy={f(d.y)} rx={f(d.u)} ry={f(d.u * 0.52)} transform={`rotate(${d.a} ${f(d.x)} ${f(d.y)})`} fill={`var(--dn-fx-${d.c})`} />)}</g>
        </g>
        <g opacity="var(--dn-daun-o)">{jatuh.map((d, i) => <ellipse key={i} cx={f(d.x)} cy={f(d.y)} rx={f(d.u)} ry={f(d.u * 0.4)} transform={`rotate(${d.a} ${f(d.x)} ${f(d.y)})`} fill={`var(--dn-fx-${d.c})`} />)}</g>
      </Lapis>
    </>
  );
}

function Orang({ x, y, k = 1, balik = false }: { x: number; y: number; k?: number; balik?: boolean }) {
  return <path transform={`translate(${x} ${y}) scale(${balik ? -k : k} ${k})`} d="M0 -34a7 7 0 1 1 .1 0M-3 -30L4 -28L14 -42L19 -39L8 -20L7 -2L18 8L14 14L0 4L-4 16L-12 14L-7 -6Z" />;
}

function Merdeka() {
  const sinar = useMemo(() => Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * TAU; const b = a + TAU / 36; return `M0 0L${f(Math.cos(a) * 1500)} ${f(Math.sin(a) * 1500)}L${f(Math.cos(b) * 1500)} ${f(Math.sin(b) * 1500)}Z`; }).join(""), []);
  const rumah = useMemo(() => {
    const r = rng(14);
    return Array.from({ length: 10 }, (_, i) => ({ x: i * 172 - 30 + r() * 40, y: 776 + r() * 34, w: 96 + r() * 44 }));
  }, []);
  return (
    <>
      <g transform="translate(800 720)"><path className="dn-sinar" d={sinar} fill="var(--dn-cahaya)" opacity="var(--dn-sinar-o)" /></g>
      <Lapis dalam={0.3}><path d={bukit(21, 730, 210)} fill="var(--dn-jauh)" /></Lapis>
      <Lapis dalam={0.65}>
        <path d={bukit(6, 830, 110)} fill="var(--dn-tengah)" />
        {rumah.map((h, i) => (
          <g key={i} transform={`translate(${f(h.x)} ${f(h.y)})`}>
            <g fill="var(--dn-tengah)" stroke="var(--dn-jauh)" strokeWidth={2}><path d={`M-12 0L${f(h.w / 2)} -42L${f(h.w + 12)} 0Z`} /><rect width={f(h.w)} height={90} /></g>
            <rect className="dn-lampu" x={f(h.w * 0.2)} y={18} width={18} height={18} />
            <path d={`M${f(h.w + 18)} 80V-56`} stroke="var(--dn-dekat)" strokeWidth={3} />
            <g className="dn-kibar" style={{ transformOrigin: `${f(h.w + 18)}px -44px`, animationDelay: `${i * -0.37}s` }} opacity="var(--dn-daun-o)"><rect x={f(h.w + 18)} y={-56} width={36} height={12} fill="#e8283c" /><rect x={f(h.w + 18)} y={-44} width={36} height={12} fill="#fbf7f0" /></g>
          </g>
        ))}
      </Lapis>
      <Lapis dalam={1.1}>
        <path d={bukit(47, 880, 40)} fill="var(--dn-dekat)" />
        {/* panjat pinang */}
        <g fill="var(--dn-dekat)">
          <rect x={1376} y={330} width={13} height={540} />
          <ellipse cx={1382} cy={344} rx={92} ry={17} fill="none" stroke="var(--dn-dekat)" strokeWidth={7} />
          <path d="M1382 330L1300 346M1382 330L1464 346" stroke="var(--dn-dekat)" strokeWidth={3} />
          <Orang x={1376} y={560} k={1.25} /><Orang x={1392} y={630} k={1.35} balik /><Orang x={1372} y={706} k={1.45} /><Orang x={1396} y={786} k={1.5} balik />
          {[1256, 1288, 1470, 1508, 1546].map((x, i) => <path key={x} transform={`translate(${x} ${848 + (i % 2) * 8}) scale(1.3)`} d="M0 -34a7 7 0 1 1 .1 0M-7 -30H7L16 -52L20 -50L11 -22L8 18H-8L-11 -22L-20 -50L-16 -52Z" />)}
        </g>
        <g opacity="var(--dn-daun-o)">{["--dn-fx-1", "--dn-fx-3", "--dn-fx-2", "--dn-fx-1", "--dn-fx-3"].map((w, i) => <g key={i} className="dn-ayun" style={{ transformOrigin: `${1300 + i * 41}px 356px`, animationDelay: `${i * -0.6}s` }}><path d={`M${1300 + i * 41} 354v22`} stroke="var(--dn-dekat)" strokeWidth={2} /><rect x={1288 + i * 41} y={376} width={24} height={20} rx={3} fill={`var(${w})`} /></g>)}</g>
      </Lapis>
    </>
  );
}

function gunung(seed: number, dasar: number, puncak: [number, number][], lebar: number) {
  const r = rng(seed);
  return puncak.map(([x, y]) => {
    const t = dasar - y;
    const salju = y + t * 0.34;
    const w = lebar * (t / 420);
    const zig = Array.from({ length: 7 }, (_, i) => { const u = i / 6; const xx = x - w * 0.34 + w * 0.68 * u; return `L${f(xx)} ${f(salju + (i % 2 ? 26 : -8) + r() * 12)}`; }).join("");
    return { d: `M${f(x - w)} ${H + 40}L${f(x)} ${y}L${f(x + w)} ${H + 40}Z`, topi: `M${x} ${y}L${f(x - w * 0.31 * 1.05)} ${f(salju)}${zig}Z` };
  });
}

function Salju() {
  const g = useMemo(() => gunung(4, 900, [[250, 380], [640, 470], [1080, 340], [1440, 440]], 520), []);
  const cemara = useMemo(() => {
    const r = rng(61);
    return Array.from({ length: 34 }, (_, i) => ({ x: i * 50 - 20 + r() * 26, y: 846 + r() * 34, k: 0.6 + r() * 1.05 })).filter((p) => p.x < 560 || p.x > 860);
  }, []);
  return (
    <>
      <g className="dn-aurora"><path d="M-80 260C220 60 420 330 760 170S1300 40 1700 220V60C1300 -90 1080 80 760 30S240 -60 -80 110Z" fill="var(--dn-fx-2)" /><path d="M-80 330C300 190 520 380 900 230S1400 170 1700 300V190C1400 60 1200 160 900 120S300 70 -80 200Z" fill="var(--dn-fx-3)" style={{ animationDelay: "-7s" }} /></g>
      <Lapis dalam={0.25}>{g.map((x, i) => <g key={i}><path d={x.d} fill={i % 2 ? "var(--dn-jauh)" : "var(--dn-tengah)"} opacity={0.9} /><path d={x.topi} fill="var(--dn-putih)" /></g>)}</Lapis>
      <Lapis dalam={0.6}>
        <path d={bukit(9, 842, 90)} fill="var(--dn-putih-2)" />
        <g transform="translate(700 742)">
          <path d="M-86 6L0 -62L86 6L70 14L0 -40L-70 14Z" fill="var(--dn-putih)" /><path d="M-66 10L0 -42L66 10V84H-66Z" fill="var(--dn-dekat)" />
          <rect className="dn-lampu" x={-42} y={26} width={26} height={24} /><rect className="dn-lampu" x={18} y={26} width={26} height={24} /><path d="M-10 84V44H10V84Z" fill="var(--dn-tengah)" />
          <rect x={34} y={-52} width={15} height={34} fill="var(--dn-dekat)" />
          {[0, 1, 2].map((i) => <circle key={i} className="dn-asap" cx={41} cy={-62} r={9} fill="var(--dn-putih)" style={{ animationDelay: `${i * -1.7}s` }} />)}
        </g>
      </Lapis>
      <Lapis dalam={1.1}>
        {cemara.map((p, i) => (
          <g key={i} transform={`translate(${f(p.x)} ${f(p.y)}) scale(${f(p.k)})`}>
            <path d="M-4 0H4V22H-4ZM0 -118L26 -70H15L38 -34H22L48 6H-48L-22 -34H-38L-15 -70H-26Z" fill="var(--dn-dekat)" />
            <path d="M0 -118L17 -86L6 -92L-2 -84L-14 -90ZM-15 -70L-26 -52L-10 -60L4 -50L20 -60L26 -54L15 -70L4 -64ZM-22 -34L-36 -12L-16 -24L2 -12L22 -24L36 -14L22 -34L4 -27Z" fill="var(--dn-putih)" opacity={0.9} />
          </g>
        ))}
        <path d={bukit(37, 896, 40)} fill="var(--dn-putih)" />
        {/* manusia salju */}
        <g transform="translate(1230 838)"><circle cy={6} r={34} fill="var(--dn-putih)" /><circle cy={-38} r={24} fill="var(--dn-putih)" /><circle cy={-70} r={16} fill="var(--dn-putih)" /><path d="M-15 -56Q0 -48 15 -56L16 -50Q0 -42 -16 -50ZM8 -52L18 -30L10 -28L3 -48Z" fill="var(--dn-aksen-salju)" /><path d="M0 -70L18 -66L0 -64Z" fill="#ff9a4a" /><g fill="var(--dn-dekat)"><circle cx={-6} cy={-75} r={2.2} /><circle cx={6} cy={-75} r={2.2} /><circle cy={-42} r={2.4} /><circle cy={-32} r={2.4} /><path d="M-19 -82H19V-86H12V-104H-12V-86H-19Z" /></g><path d="M-22 -42L-54 -62M22 -42L52 -66" stroke="var(--dn-dekat)" strokeWidth={3} /></g>
      </Lapis>
    </>
  );
}

function KembangApi() {
  const jauh = useMemo(() => kota(43, 720, 70, 260, [40, 92], 0.1), []);
  const dekat = useMemo(() => kota(71, 840, 60, 250, [58, 130], 0.24), []);
  const bintang = useMemo(() => {
    const r = rng(2);
    return Array.from({ length: 80 }, () => ({ x: r() * W, y: r() * 420, r: 0.7 + r() * 1.3, k: r() < 0.2 }));
  }, []);
  return (
    <>
      <g className="dn-bintang" fill="var(--dn-ink)">{bintang.map((b, i) => <circle key={i} cx={f(b.x)} cy={f(b.y)} r={f(b.r)} className={b.k ? "dn-kedip" : undefined} style={b.k ? { animationDelay: `${(i % 9) * -0.7}s` } : undefined} opacity={0.6} />)}</g>
      <Lapis dalam={0.3}><path d={jauh.d} fill="var(--dn-jauh)" /><Jendela isi={jauh.jendela} /></Lapis>
      <Lapis dalam={0.55}>
        {/* Monas, puncaknya menyala */}
        <g transform="translate(1210 0)"><path d="M-70 860L-46 742H46L70 860Z" fill="var(--dn-tengah)" /><path d="M-92 742H92L64 716H-64Z" fill="var(--dn-tengah)" /><path d="M-19 718L-8 350H8L19 718Z" fill="var(--dn-tengah)" /><path d="M-24 352H24L16 336H-16Z" fill="var(--dn-tengah)" /><path className="dn-goyah" d="M0 288C14 306 18 318 12 330C8 338 -8 338 -12 330C-18 318 -12 306 0 288Z" fill="var(--dn-fx-1)" /><circle cy={318} r={60} fill="var(--dn-fx-1)" opacity={0.12} /></g>
      </Lapis>
      <Lapis dalam={0.9}><path d={dekat.d} fill="var(--dn-tengah)" /><Jendela isi={dekat.jendela} /></Lapis>
      <Lapis dalam={1.15}>
        <rect x={-60} y={846} width={W + 120} height={90} fill="var(--dn-dekat)" />
        <g className="dn-pantul">{Array.from({ length: 34 }, (_, i) => <rect key={i} x={i * 48 + ((i * 37) % 23)} y={856 + ((i * 13) % 26)} width={18 + ((i * 7) % 22)} height={2.4} rx={1.2} fill={`var(--dn-fx-${1 + (i % 3)})`} opacity={0.4} style={{ animationDelay: `${(i % 8) * -0.5}s` }} />)}</g>
      </Lapis>
    </>
  );
}

const ISI: Record<TrendVibe, () => ReactNode> = { hujan: Hujan, seram: Seram, gugur: Gugur, merdeka: Merdeka, salju: Salju, "kembang-api": KembangApi };

export const Pemandangan = memo(function Pemandangan({ vibe }: { vibe: TrendVibe }) {
  const root = useRef<HTMLDivElement>(null);
  const Isi = ISI[vibe];
  // paralaks: hanya dua variabel CSS yang ditulis, dan hanya saat ada yang bergerak
  useEffect(() => {
    const el = root.current;
    if (!el || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let tx = 0, x = 0, y = 0, raf = 0;
    const jalan = () => {
      const ty = -Math.min(window.scrollY, 2600) * 0.026;
      x += (tx - x) * 0.09;
      y += (ty - y) * 0.12;
      el.style.setProperty("--px", x.toFixed(2));
      el.style.setProperty("--py", y.toFixed(2));
      raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.05 ? requestAnimationFrame(jalan) : 0;
    };
    const picu = () => { if (!raf) raf = requestAnimationFrame(jalan); };
    const gerak = (e: PointerEvent) => { if (e.pointerType === "mouse") { tx = (0.5 - e.clientX / window.innerWidth) * 26; picu(); } };
    window.addEventListener("pointermove", gerak, { passive: true });
    window.addEventListener("scroll", picu, { passive: true });
    picu();
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("pointermove", gerak);
      window.removeEventListener("scroll", picu);
    };
  }, []);
  return (
    <div ref={root} aria-hidden className="world dn-dunia" data-vibe={vibe}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMax slice" className="absolute inset-0 h-full w-full">
        <Isi />
      </svg>
      <div className="dn-tirai" />
    </div>
  );
});
