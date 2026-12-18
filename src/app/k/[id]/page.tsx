import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/shell/AppShell";
import { RegisterData } from "@/components/global/RegisterData";
import { getKarya, karya } from "@/lib/data/karya";
import { findCreator } from "@/lib/data/creators";
import { getCreatorByHandle, getKaryaById } from "@/lib/db/repo";
import { KaryaDetail } from "@/features/karya/KaryaDetail";

/** Karya seed diprerender; karya unggahan dirender saat diminta lalu dicache (ISR). */
export const revalidate = 300;

export function generateStaticParams() {
  return karya.map((k) => ({ id: k.id }));
}

/** Katalog dulu (tanpa query), database untuk karya unggahan. */
async function load(id: string) {
  const k = getKarya(id) ?? (await getKaryaById(id));
  if (!k) return null;
  const owner = findCreator(k.owner) ?? (await getCreatorByHandle(k.owner));
  return { k, owner };
}

export async function generateMetadata({ params }: PageProps<"/k/[id]">): Promise<Metadata> {
  const { id } = await params;
  const data = await load(id);
  if (!data) return {};
  const title = `${data.k.title} oleh ${data.owner?.name ?? `@${data.k.owner}`}`;
  // Pratinjau tautan: gambar katalog statis, atau kartu OG bertanda air hasil Lambda (P0-6).
  const image = !data.k.media?.img ? null : getKarya(id) ? `/mock/${id}-1280.webp` : `/api/og/k/${id}`;
  return {
    title,
    description: data.k.description,
    openGraph: { title, description: data.k.description, type: "article", url: `/k/${id}`, ...(image ? { images: [{ url: image, width: 1200, height: 630, alt: data.k.media?.alt ?? data.k.title }] } : {}) },
    twitter: { card: image ? "summary_large_image" : "summary", title, description: data.k.description, ...(image ? { images: [image] } : {}) },
  };
}

export default async function KaryaPage({ params }: PageProps<"/k/[id]">) {
  const { id } = await params;
  const data = await load(id);
  if (!data) notFound();
  const fromDb = !getKarya(id);
  return (
    <AppShell>
      {fromDb && <RegisterData karya={[data.k]} creators={data.owner ? [data.owner] : []} />}
      <KaryaDetail id={data.k.id} />
    </AppShell>
  );
}
