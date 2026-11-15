"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { KaryaTile } from "@/components/karya/KaryaTile";
import { WebGLGate } from "@/components/three/WebGLGate";
import { PLANETS, layoutOrbits } from "@/features/galaksi/planets";
import { karya } from "@/lib/data/karya";

function Loading() {
  return <div className="fixed inset-0 flex items-center justify-center bg-[#04020a] text-sm text-white/50">Menyalakan planet-planet rasa…</div>;
}

const Galaksi = dynamic(() => import("@/features/galaksi/Galaksi").then((m) => m.Galaksi), { ssr: false, loading: Loading });

/** Padanan 2D Galaksi: planet yang sama, sebagai kelompok karya (urut dari yang paling kuat rasanya). */
function GalaksiFallback() {
  const orbits = layoutOrbits(karya);
  const groups = PLANETS.map((p) => ({
    p,
    list: karya.filter((k) => orbits.get(k.id)?.planet === p).sort((a, b) => orbits.get(b.id)!.affinity - orbits.get(a.id)!.affinity),
  }));
  return (
    <div data-theme="dark" className="min-h-dvh bg-[#04020a] px-4 pb-16 pt-6 text-paper sm:px-8">
      <header className="mx-auto flex max-w-6xl items-center gap-3">
        <Link href="/jelajah" className="inline-flex h-10 items-center gap-2 rounded-full bg-white/10 px-3.5 text-sm font-semibold hover:bg-white/20">
          <ArrowLeft className="h-4 w-4" /> Jelajah
        </Link>
        <div>
          <h1 className="font-display text-2xl">Galaksi Karya</h1>
          <p className="text-[12.5px] text-white/55">Perangkatmu belum mendukung 3D, jadi planet rasa ditampilkan sebagai kelompok. Isinya sama.</p>
        </div>
      </header>
      <div className="mx-auto mt-8 max-w-6xl space-y-12">
        {groups.map(({ p, list }) => (
          <section key={p.id}>
            <div className="flex items-center gap-4">
              <span aria-hidden className="h-12 w-12 shrink-0 rounded-full" style={{ background: `radial-gradient(circle at 32% 30%, ${p.colors[2]}, ${p.colors[1]} 45%, ${p.colors[0]})`, boxShadow: `0 0 28px ${p.atmo}66` }} />
              <div>
                <h2 className="font-display text-2xl italic">
                  Planet {p.name} · {list.length} karya
                </h2>
                <p className="text-[12.5px] uppercase tracking-[0.16em] text-white/45">{p.vibe}</p>
              </div>
            </div>
            <p className="mt-3 max-w-2xl text-[14px] text-white/60">{p.line}</p>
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
