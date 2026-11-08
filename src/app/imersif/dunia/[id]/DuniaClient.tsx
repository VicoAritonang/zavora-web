"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { Artwork } from "@/components/art/Artwork";
import { ZavoraSymbol } from "@/components/brand/Brand";
import { WebGLGate } from "@/components/three/WebGLGate";
import { manifest, roomArea } from "@/features/dunia/manifest";
import { findCreator } from "@/lib/data/creators";

function Loading() {
  return (
    <div className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-4 bg-[#0f0b1e] text-paper">
      <ZavoraSymbol className="h-14 w-14 motion-safe:animate-[breathe_2s_ease-in-out_infinite]" />
      <p className="text-sm text-white/60">Menyiapkan Rumah Tropis Dago…</p>
    </div>
  );
}

/** Bundel 3D di-lazy load: perangkat tanpa WebGL tidak pernah mengunduhnya. */
const Adventure = dynamic(() => import("@/features/dunia/Adventure").then((m) => m.Adventure), { ssr: false, loading: Loading });

/** Padanan 2D (plan/13 §5): denah, ruangan, dan catatan arsitek dari manifest yang sama. */
function DuniaFallback() {
  return (
    <div data-theme="dark" className="min-h-dvh bg-[#0f0b1e] text-paper">
      <div className="relative h-[42vh] min-h-[260px] overflow-hidden">
        <Artwork scene="house" seed={142} palette={["#f3ece2", "#c9a27e", "#6f8f72", "#2f3e46", "#e9c46a"]} ratio={16 / 10} fit="cover" className="h-full w-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-[#0f0b1e] to-transparent" />
        <Link href="/k/w-rumah-dago" className="absolute left-4 top-4 inline-flex h-10 items-center gap-2 rounded-full bg-black/40 px-3.5 text-sm font-semibold backdrop-blur">
          <ArrowLeft className="h-4 w-4" /> Keluar
        </Link>
      </div>
      <main id="konten" className="mx-auto -mt-16 max-w-4xl px-4 pb-16 sm:px-8">
        <h1 className="font-display text-4xl">{manifest.title}</h1>
        <p className="mt-1 text-white/60">oleh {findCreator(manifest.author)?.name} · 142 m² · Bandung</p>
        <p className="mt-4 rounded-2xl border border-white/10 bg-white/5 p-4 text-[14px] text-white/75">
          Perangkatmu belum mendukung 3D, jadi rumah ini ditampilkan sebagai denah dan catatan. Buka di laptop atau HP lain untuk berjalan di dalamnya.
        </p>
        <div className="mt-8 grid gap-8 md:grid-cols-[1.1fr_1fr]">
          <svg viewBox="-7.6 -5.6 15.2 13.2" className="w-full rounded-2xl bg-white/5 p-3" role="img" aria-label="Denah Rumah Tropis Dago">
            {manifest.rooms.map((r) => (
              <g key={r.id}>
                <rect x={r.rect[0]} y={r.rect[1]} width={r.rect[2] - r.rect[0]} height={r.rect[3] - r.rect[1]} fill={r.floor === "luar" ? "rgba(255,255,255,0.05)" : "rgba(201,184,255,0.16)"} stroke="rgba(255,255,255,0.55)" strokeWidth={0.06} />
                <text x={r.center[0]} y={r.center[1]} textAnchor="middle" fontSize={0.5} fill="#fbfaf7">{r.label}</text>
              </g>
            ))}
          </svg>
          <div>
            <h2 className="eyebrow text-lavender">Ruangan</h2>
            <ul className="mt-3 divide-y divide-white/10">
              {manifest.rooms.map((r) => (
                <li key={r.id} className="flex justify-between py-2 text-[14px]">
                  <span>{r.label}</span>
                  <span className="tabular text-white/60">{roomArea(r).toFixed(1).replace(".", ",")} m²</span>
                </li>
              ))}
            </ul>
            <h2 className="eyebrow mt-8 text-lavender">Catatan arsitek</h2>
            <ul className="mt-3 space-y-3">
              {manifest.hotspots.map((h) => (
                <li key={h.id} className="text-[14px]">
                  <b>{h.title}</b>
                  <p className="text-white/65">{h.body}</p>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </main>
    </div>
  );
}

export function DuniaClient() {
  return (
    <WebGLGate fallback={<DuniaFallback />} pending={<Loading />}>
      <Adventure />
    </WebGLGate>
  );
}
