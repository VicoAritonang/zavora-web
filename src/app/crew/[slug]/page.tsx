import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/shell/AppShell";
import { crews, findCrew } from "@/lib/data/community";
import { CrewView } from "@/features/crew/CrewView";

export function generateStaticParams() {
  return crews.map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({ params }: PageProps<"/crew/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const c = findCrew(slug);
  return c ? { title: `Crew ${c.title}`, description: c.goal } : {};
}

export default async function CrewPage({ params }: PageProps<"/crew/[slug]">) {
  const { slug } = await params;
  if (!findCrew(slug)) notFound();
  return (
    <AppShell>
      <CrewView slug={slug} />
    </AppShell>
  );
}
