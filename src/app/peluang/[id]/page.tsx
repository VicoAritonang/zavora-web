import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/shell/AppShell";
import { findPeluang, peluang } from "@/lib/data/community";
import { PeluangView } from "@/features/peluang/PeluangView";

export function generateStaticParams() {
  return peluang.map((p) => ({ id: p.id }));
}

export async function generateMetadata({ params }: PageProps<"/peluang/[id]">): Promise<Metadata> {
  const { id } = await params;
  const p = findPeluang(id);
  return p ? { title: `${p.title} · ${p.org}`, description: p.description } : {};
}

export default async function PeluangPage({ params }: PageProps<"/peluang/[id]">) {
  const { id } = await params;
  if (!findPeluang(id)) notFound();
  return (
    <AppShell>
      <PeluangView id={id} />
    </AppShell>
  );
}
