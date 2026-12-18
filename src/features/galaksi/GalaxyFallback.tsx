"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { KaryaTile } from "@/components/karya/KaryaTile";
import { PlanetPreview } from "@/features/planet/PlanetPreview";
import { usePlanetsView } from "@/features/planet/store";
import { getKarya } from "@/lib/data/karya";
import type { GalaxyData } from "@/lib/galaksi/types";
import { themePreview } from "./themes";

/** Padanan 2D satu galaksi: planet yang sama, sebagai kelompok karya pilihan per komunitas. */
export function GalaxyFallback({ data }: { data: GalaxyData }) {
  const { galaxy } = data;
  const planets = usePlanetsView(data.planets, galaxy.slug, galaxy.maxPlanets);
  const look = themePreview(galaxy.theme);
  return (
    <div data-theme="dark" className="min-h-dvh px-4 pb-16 pt-6 text-paper sm:px-8" style={{ background: look.bg, backgroundAttachment: "fixed" }}>
      <header className="mx-auto flex max-w-6xl items-center gap-3">
        <Link href="/galaksi" className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-white/10 px-3.5 text-sm font-semibold hover:bg-white/20">
          <ArrowLeft className="h-4 w-4" /> Galaksi
        </Link>
        <div>
          <h1 className="font-display text-2xl">{galaxy.name}</h1>
          <p className="text-[12px] text-white/55">Perangkatmu belum mendukung 3D, jadi planet ditampilkan sebagai kelompok. Isinya sama.</p>
        </div>
      </header>
      <div className="mx-auto mt-8 max-w-6xl space-y-12">
        {planets.length === 0 && <p className="text-white/60">Belum ada komunitas yang mendirikan planet di galaksi ini.</p>}
        {[...planets]
          .sort((a, b) => a.slot - b.slot)
          .map((p) => (
            <section key={p.id}>
              <div className="flex items-center gap-4">
                <PlanetPreview look={p.look} size={48} />
                <div className="min-w-0">
                  <h2 className="font-display text-2xl italic">
                    Planet {p.name} · {p.showcase.length} karya
                  </h2>
                  <p className="text-[12px] uppercase tracking-[0.16em] text-white/45">
                    <Link href={`/ruang/${p.ruang}`} className="hover:text-white">{p.ruangName}</Link> · {p.asteroids} asteroid
                  </p>
                </div>
              </div>
              {p.line && <p className="mt-3 max-w-2xl text-[14px] text-white/60">{p.line}</p>}
              <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
                {p.showcase
                  .map((id) => getKarya(id))
                  .filter((k) => !!k)
                  .map((k) => <KaryaTile key={k!.id} karya={k!} />)}
              </div>
            </section>
          ))}
      </div>
    </div>
  );
}
