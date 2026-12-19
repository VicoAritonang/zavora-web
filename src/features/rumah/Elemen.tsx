"use client";

import { useRef, type PointerEvent } from "react";
import type { Elemen, RuangId } from "@/features/tata/types";
import { bendaById } from "./benda";

/**
 * Lapisan benda di satu ruangan. Dua titik gambar per ruangan: "belakang"
 * (sebelum meja, sofa, dan perabot tetap) dan "depan" (paling akhir).
 * Saat ditata, benda bisa dipilih dan diseret dalam koordinat kanvas.
 */

export interface TataElemen {
  pilih: string | null;
  onPilih: (id: string | null) => void;
  onGeser: (id: string, x: number, y: number, selesai: boolean) => void;
}

function svgPoint(el: SVGGraphicsElement, clientX: number, clientY: number) {
  const svg = el.ownerSVGElement;
  const m = svg?.getScreenCTM();
  if (!svg || !m) return null;
  const p = new DOMPoint(clientX, clientY).matrixTransform(m.inverse());
  return { x: p.x, y: p.y };
}

function Satu({ e, nyala, motto, tata }: { e: Elemen; nyala: boolean; motto: string; tata?: TataElemen }) {
  const def = bendaById(e.benda);
  const drag = useRef<{ dx: number; dy: number; moved: boolean } | null>(null);
  if (!def) return null;
  const [w, h] = def.box;
  const picked = tata?.pilih === e.id;
  const onDown = (ev: PointerEvent<SVGGElement>) => {
    if (!tata) return;
    ev.stopPropagation();
    ev.preventDefault();
    tata.onPilih(e.id);
    const p = svgPoint(ev.currentTarget, ev.clientX, ev.clientY);
    if (!p) return;
    drag.current = { dx: p.x - e.x, dy: p.y - e.y, moved: false };
    ev.currentTarget.setPointerCapture(ev.pointerId);
  };
  const onMove = (ev: PointerEvent<SVGGElement>) => {
    if (!tata || !drag.current) return;
    const p = svgPoint(ev.currentTarget, ev.clientX, ev.clientY);
    if (!p) return;
    drag.current.moved = true;
    tata.onGeser(e.id, Math.round(Math.max(-60, Math.min(1060, p.x - drag.current.dx))), Math.round(Math.max(40, Math.min(700, p.y - drag.current.dy))), false);
  };
  const onUp = (ev: PointerEvent<SVGGElement>) => {
    if (!tata || !drag.current) return;
    if (drag.current.moved) tata.onGeser(e.id, e.x, e.y, true);
    drag.current = null;
    ev.currentTarget.releasePointerCapture(ev.pointerId);
  };
  return (
    <g
      transform={`translate(${e.x} ${e.y})`}
      onPointerDown={tata ? onDown : undefined}
      onPointerMove={tata ? onMove : undefined}
      onPointerUp={tata ? onUp : undefined}
      onPointerCancel={tata ? onUp : undefined}
      style={tata ? { cursor: picked ? "grabbing" : "grab", touchAction: "none" } : undefined}
      role={tata ? "button" : undefined}
      aria-label={tata ? `${def.label}${picked ? " (dipilih)" : ""}` : undefined}
    >
      <g transform={`scale(${e.flip ? -e.s : e.s} ${e.s})`}>
        {def.gambar({ hue: e.hue, varian: e.varian, teks: e.teks || motto, nyala })}
        {tata && <rect x={-w / 2 - 8} y={-h - 8} width={w + 16} height={h + 16} fill="transparent" className={picked ? "elemen-sorot" : undefined} rx={10} />}
      </g>
    </g>
  );
}

export function ElemenLayer({ items, ruang, lapis, nyala, motto, tata }: { items: Elemen[]; ruang: RuangId; lapis: "belakang" | "depan"; nyala: boolean; motto: string; tata?: TataElemen }) {
  // benda yang lebih dekat ke depan (y lebih besar) digambar belakangan
  const list = items.filter((e) => e.ruang === ruang && e.lapis === lapis).sort((a, b) => a.y - b.y);
  return (
    <g>
      {list.map((e) => <Satu key={e.id} e={e} nyala={nyala} motto={motto} tata={tata} />)}
    </g>
  );
}

/** Cahaya yang dipancarkan benda yang menyala, untuk lapisan pendar malam di Canvas. */
export function cahayaElemen(items: Elemen[], ruang: RuangId): [number, number, number][] {
  return items
    .filter((e) => e.ruang === ruang)
    .flatMap((e) => {
      const c = bendaById(e.benda)?.cahaya;
      return c ? [[e.x + c[0] * e.s * (e.flip ? -1 : 1), e.y + c[1] * e.s, c[2] * e.s] as [number, number, number]] : [];
    });
}
