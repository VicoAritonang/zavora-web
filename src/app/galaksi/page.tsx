import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/shell/AppShell";
import { Eyebrow } from "@/components/ui/primitives";
import { themePreview } from "@/features/galaksi/themes";
import { Penjelas } from "@/components/poligon/Penjelas";
import { galaksiScript } from "@/features/galaksi/penjelas";
import { listGalaxies } from "@/lib/galaksi/repo";

export const revalidate = 300;
export const metadata: Metadata = {
  title: "Galaksi",
  description: "Galaksi bertema yang dikurasi tim kreatif Zavora. Setiap planet adalah komunitas, setiap asteroid adalah kreator beserta karyanya.",
};

/** Daftar galaksi: 2D dan ringan (tanpa Three.js); scene baru dimuat saat satu galaksi dibuka. */
export default async function GalaksiIndex() {
  const galaxies = await listGalaxies();
  return (
    <AppShell>
      <div className="mx-auto max-w-[1100px]">
        <div className="grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_400px]">
          <div>
            <Eyebrow>Galaksi</Eyebrow>
            <h1 className="mt-3 heading-1">Satu tema, satu galaksi.</h1>
            <p className="mt-2 max-w-2xl text-[15px] text-muted">
              Setiap galaksi adalah tema yang dikurasi tim kreatif. Komunitas mendirikan planet di galaksi yang paling cocok dan memamerkan karya pilihannya; anggotanya mengorbit sebagai asteroid.
            </p>
          </div>
          <div className="rounded-lg border border-line bg-surface p-4">
            <Penjelas script={galaksiScript} compact />
          </div>
        </div>
        <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {galaxies.map((g) => {
            const look = themePreview(g.theme);
            return (
              <li key={g.slug}>
                <Link href={`/galaksi/${g.slug}`} data-theme="dark" className="group relative flex h-full min-h-56 flex-col overflow-hidden rounded-xl p-5 text-white transition-transform duration-300 hover:-translate-y-0.5" style={{ background: look.bg }}>
                  <span aria-hidden className="absolute -right-10 -top-10 h-40 w-40 rounded-full opacity-60 blur-2xl transition-opacity group-hover:opacity-90" style={{ background: look.glow }} />
                  <span aria-hidden className="absolute right-6 top-8 h-12 w-12 rounded-full" style={{ background: `radial-gradient(circle at 32% 30%, #fff, ${look.glow} 40%, ${look.accent})`, boxShadow: `0 0 30px ${look.glow}` }} />
                  <p className="relative text-[11px] font-semibold uppercase tracking-[0.18em] text-white/60">{g.planetCount} planet komunitas</p>
                  <h2 className="relative mt-auto font-display text-3xl italic leading-tight">{g.name}</h2>
                  <p className="relative mt-1 text-[14px] text-white/75">{g.tagline}</p>
                  {g.communities.length > 0 && <p className="relative mt-3 truncate text-[12px] text-white/50">{g.communities.join(" · ")}</p>}
                </Link>
              </li>
            );
          })}
        </ul>
        <p className="mt-8 text-[13px] text-muted">
          Host Ruang bisa mendirikan planet dari halaman Ruang-nya.{" "}
          <Link href="/ruang" className="font-semibold text-accent">
            Lihat Ruang →
          </Link>
        </p>
      </div>
    </AppShell>
  );
}
