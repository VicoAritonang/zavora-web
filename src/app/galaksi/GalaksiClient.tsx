"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { KaryaTile } from "@/components/karya/KaryaTile";
import { WebGLGate } from "@/components/three/WebGLGate";
import { karya } from "@/lib/data/karya";
import { rasaLabel, topDims } from "@/lib/core/rasa";
import type { RasaDim } from "@/lib/core/types";

function Loading() {
  return <div className="fixed inset-0 flex items-center justify-center bg-[#05030b] text-sm text-white/50">Menyusun rasi bintang…</div>;
}

const Galaksi = dynamic(() => import("@/features/galaksi/Galaksi").then((m) => m.Galaksi), { ssr: false, loading: Loading });

/** Padanan 2D Galaksi: rasi yang sama, sebagai kelompok karya berdasarkan rasa dominan. */
function GalaksiFallback() {
  const groups = new Map<RasaDim, typeof karya>();
  for (const k of karya) {
    const d = topDims(k.rasa, 1)[0];
    groups.set(d, [...(groups.get(d) ?? []), k]);
  }
  return (
    <div data-theme="dark" className="min-h-dvh bg-[#05030b] px-4 pb-16 pt-6 text-paper sm:px-8">
      <header className="mx-auto flex max-w-6xl items-center gap-3">
        <Link href="/jelajah" className="inline-flex h-10 items-center gap-2 rounded-full bg-white/10 px-3.5 text-sm font-semibold hover:bg-white/20">
          <ArrowLeft className="h-4 w-4" /> Jelajah
        </Link>
        <div>
          <h1 className="font-display text-2xl">Galaksi Karya</h1>
          <p className="text-[12.5px] text-white/55">Perangkatmu belum mendukung 3D, jadi rasi ditampilkan sebagai kelompok. Isinya sama.</p>
        </div>
      </header>
      <div className="mx-auto mt-8 max-w-6xl space-y-10">
        {[...groups].sort((a, b) => b[1].length - a[1].length).map(([dim, list]) => (
          <section key={dim}>
            <h2 className="eyebrow text-lavender">Rasi {rasaLabel(dim)} · {list.length} karya</h2>
            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {list.map((k) => <KaryaTile key={k.id} karya={k} />)}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

export function GalaksiClient() {
  return (
    <WebGLGate fallback={<GalaksiFallback />} pending={<Loading />}>
      <Galaksi />
    </WebGLGate>
  );
}
