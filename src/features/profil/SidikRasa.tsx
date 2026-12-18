"use client";

import { memo, useEffect, useMemo, useState } from "react";
import { MorphPath } from "@/components/poligon/Penjelas";
import { circle, ngon, pathOf } from "@/components/poligon/geometry";
import { rasaLabel } from "@/lib/core/rasa";
import { RASA_DIMS } from "@/lib/core/types";
import { hashString } from "@/lib/utils";
import { facetField, facetFill, layerFill, signatureLayers, type Rasa12 } from "./art";

/**
 * Sidik Rasa: tanda tangan visual profil. Latar low-poly dari hue kreator,
 * di atasnya tiga lapis poligon 12 sisi dari rata-rata Spektrum Rasa
 * karyanya. Saat pertama tampil, poligon tumbuh dari lingkaran kecil.
 */

const W = 420;
const H = 360;
const CX = 230;
const CY = 182;
const R = 132;

function useDark() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const el = document.documentElement;
    const read = () => setDark(el.dataset.theme === "dark");
    read();
    const mo = new MutationObserver(read);
    mo.observe(el, { attributes: true, attributeFilter: ["data-theme"] });
    return () => mo.disconnect();
  }, []);
  return dark;
}

export const SidikRasa = memo(function SidikRasa({ handle, hue, rasa, className }: { handle: string; hue: number; rasa: Rasa12; className?: string }) {
  const dark = useDark();
  const facets = useMemo(() => facetField(hashString(handle), W, H, 9, 7), [handle]);
  const layers = useMemo(() => signatureLayers(rasa.values, CX, CY, R), [rasa]);
  // mulai dari lingkaran kecil, lalu berubah menjadi bentuk rasa
  const [grown, setGrown] = useState(false);
  useEffect(() => {
    const t = window.setTimeout(() => setGrown(true), 120);
    return () => window.clearTimeout(t);
  }, []);
  const seedShape = useMemo(() => circle(CX, CY, 18), []);
  const rings = useMemo(() => [1, 0.66, 0.33].map((k) => ngon(12, CX, CY, R * k)), []);

  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" className={className} role="img" aria-label={`Sidik Rasa: paling kuat ${rasa.top.map(rasaLabel).join(", ")}`}>
      {facets.map((f, i) => (
        <path key={i} d={pathOf(f.pts)} fill={facetFill(hue, f.shade, dark)} stroke={facetFill(hue, f.shade, dark)} strokeWidth={0.6} />
      ))}
      <g fill="none" stroke="currentColor" strokeWidth={0.8} opacity={dark ? 0.18 : 0.14}>
        {rings.map((r, i) => <path key={i} d={pathOf(r)} />)}
        {/* dibulatkan: Math.sin di server dan browser bisa beda di digit terakhir (hydration) */}
        {rings[0].map(([x, y], i) => <line key={i} x1={CX} y1={CY} x2={x.toFixed(1)} y2={y.toFixed(1)} />)}
      </g>
      {layers.map((poly, i) => (
        <MorphPath key={i} poly={grown ? poly : seedShape} duration={900 + i * 220} style={{ fill: layerFill(hue, i, dark), opacity: i === 0 ? 0.95 : 0.9 }} />
      ))}
      {rasa.top.map((d) => {
        const i = RASA_DIMS.indexOf(d);
        const a = -Math.PI / 2 + (i / 12) * Math.PI * 2;
        const rr = R * rasa.values[i] + 16;
        const x = CX + Math.cos(a) * rr;
        const y = CY + Math.sin(a) * rr;
        return (
          <g key={d} className="pg-labels" opacity={grown ? 1 : 0} style={{ transition: "opacity .6s .7s" }}>
            <circle cx={(CX + Math.cos(a) * (rr - 16)).toFixed(1)} cy={(CY + Math.sin(a) * (rr - 16)).toFixed(1)} r={3.2} fill="currentColor" />
            <text x={x.toFixed(1)} y={y.toFixed(1)} textAnchor={Math.cos(a) > 0.3 ? "start" : Math.cos(a) < -0.3 ? "end" : "middle"} dominantBaseline="middle" fontSize={12} fontWeight={700} fill="currentColor">
              {rasaLabel(d)}
            </text>
          </g>
        );
      })}
    </svg>
  );
});
