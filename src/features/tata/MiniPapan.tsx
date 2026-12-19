"use client";

import { bottom } from "./grid";
import { FONTS, JENIS, type ProfilDoc } from "./types";

/**
 * Pratinjau skematis sebuah tata letak: blok sebagai kotak berwarna tema,
 * seperti denah base. Dipakai di lembar Tiru dan Galeri Gaya.
 */
export function MiniPapan({ doc, className }: { doc: ProfilDoc; className?: string }) {
  const rows = Math.max(12, bottom(doc.blok));
  const t = doc.tema;
  return (
    <svg viewBox={`0 0 120 ${rows * 2.4}`} className={className ?? "block h-auto w-full"} style={{ background: t.warna.bg }} role="img" aria-label={`Denah ${doc.blok.length} blok`}>
      {doc.blok.map((b) => {
        const x = b.x * 10 + 1;
        const y = b.y * 2.4 + 1;
        const w = b.w * 10 - 2;
        const h = b.h * 2.4 - 2;
        const accent = b.jenis === "identitas" || b.jenis === "hiasan" || b.jenis === "favorit";
        return (
          <g key={b.id}>
            <rect x={x} y={y} width={w} height={h} rx={Math.min(3, t.radius / 6)} fill={b.gaya.latar ?? (b.jenis === "rumah" ? "#1a1430" : t.warna.surface)} stroke={t.warna.line} strokeWidth={t.kartu === "brutal" ? 0.8 : 0.3} />
            {accent && <rect x={x + 2} y={y + 2} width={Math.min(14, w - 4)} height={2.2} rx={1} fill={t.warna.accent} />}
            {h > 6 && w > 18 && (
              <text x={x + 2} y={y + h - 2} fontSize={2.6} fill={b.gaya.tinta ?? t.warna.muted} style={{ fontFamily: FONTS[t.huruf.isi].css }}>
                {JENIS[b.jenis].label}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}
