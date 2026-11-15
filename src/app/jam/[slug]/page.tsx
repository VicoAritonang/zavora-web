import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/shell/AppShell";
import { findJam, jams } from "@/lib/data/community";
import { JamView } from "@/features/jam/JamView";

export function generateStaticParams() {
  return jams.map((j) => ({ slug: j.slug }));
}

export async function generateMetadata({ params }: PageProps<"/jam/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const j = findJam(slug);
  return j ? { title: `Trend #${j.number} · ${j.theme}`, description: j.brief } : {};
}

export default async function JamPage({ params }: PageProps<"/jam/[slug]">) {
  const { slug } = await params;
  if (!findJam(slug)) notFound();
  return (
    <AppShell>
      <JamView slug={slug} />
    </AppShell>
  );
}
