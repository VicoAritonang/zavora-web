import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { RegisterData } from "@/components/global/RegisterData";
import { getGalaxy } from "@/lib/galaksi/repo";
import { seedGalaxies } from "@/lib/galaksi/seed";
import { GalaxyClient } from "./GalaxyClient";

/**
 * Satu galaksi = satu rute, satu cache (tag galaksi:<slug>), satu Canvas,
 * satu modul tema. Galaksi lain tidak ikut dimuat atau dihitung ulang.
 */
export const revalidate = 120;

export function generateStaticParams() {
  return seedGalaxies.filter((g) => g.status === "live").map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: PageProps<"/galaksi/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const data = await getGalaxy(slug);
  return data ? { title: `Galaksi ${data.galaxy.name}`, description: `${data.galaxy.tagline}. ${data.galaxy.description}` } : {};
}

export default async function GalaxyPage({ params }: PageProps<"/galaksi/[slug]">) {
  const { slug } = await params;
  const data = await getGalaxy(slug);
  if (!data) notFound();
  return (
    <>
      <RegisterData karya={data.karya} />
      <Suspense fallback={<div className="fixed inset-0 bg-[#04020a]" />}>
        <GalaxyClient data={data} />
      </Suspense>
    </>
  );
}
