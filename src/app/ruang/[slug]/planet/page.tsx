import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/shell/AppShell";
import { findRuang, ruang } from "@/lib/data/community";
import { listGalaxies, planetsOfRuang } from "@/lib/galaksi/repo";
import { PlanetStudio } from "@/features/planet/PlanetStudio";

export const revalidate = 120;

export function generateStaticParams() {
  return ruang.map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({ params }: PageProps<"/ruang/[slug]/planet">): Promise<Metadata> {
  const { slug } = await params;
  const r = findRuang(slug);
  return r ? { title: `Planet ${r.name}`, description: `Planet komunitas ${r.name} di galaksi Zavora.` } : {};
}

export default async function PlanetPage({ params }: PageProps<"/ruang/[slug]/planet">) {
  const { slug } = await params;
  if (!findRuang(slug)) notFound();
  // Halaman publik hanya membawa planet yang mengorbit; draf dimuat klien untuk host.
  const [galaxies, planets] = await Promise.all([listGalaxies(), planetsOfRuang(slug)]);
  return (
    <AppShell>
      <PlanetStudio slug={slug} galaxies={galaxies} initial={planets.filter((p) => p.status === "live")} />
    </AppShell>
  );
}
