import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/shell/AppShell";
import { getKarya, karya } from "@/lib/data/karya";
import { findCreator } from "@/lib/data/creators";
import { KaryaDetail } from "@/features/karya/KaryaDetail";

export function generateStaticParams() {
  return karya.map((k) => ({ id: k.id }));
}

export async function generateMetadata({ params }: PageProps<"/k/[id]">): Promise<Metadata> {
  const { id } = await params;
  const k = getKarya(id);
  if (!k) return {};
  return { title: `${k.title} oleh ${findCreator(k.owner)?.name}`, description: k.description };
}

export default async function KaryaPage({ params }: PageProps<"/k/[id]">) {
  const { id } = await params;
  const k = getKarya(id);
  if (!k) notFound();
  return (
    <AppShell>
      <KaryaDetail id={k.id} />
    </AppShell>
  );
}
