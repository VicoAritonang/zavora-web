import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/shell/AppShell";
import { findRuang, ruang } from "@/lib/data/community";
import { RuangView } from "@/features/ruang/RuangView";

export function generateStaticParams() {
  return ruang.map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({ params }: PageProps<"/ruang/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const r = findRuang(slug);
  return r ? { title: `Ruang ${r.name}`, description: r.description } : {};
}

export default async function RuangPage({ params }: PageProps<"/ruang/[slug]">) {
  const { slug } = await params;
  if (!findRuang(slug)) notFound();
  return (
    <AppShell>
      <RuangView slug={slug} />
    </AppShell>
  );
}
