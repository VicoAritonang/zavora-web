import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RegisterData } from "@/components/global/RegisterData";
import { AppShell } from "@/components/shell/AppShell";
import { LangitStudio } from "@/features/langit/LangitStudio";
import { findRuang, ruang } from "@/lib/data/community";
import { getLangit } from "@/lib/langit/repo";

export const revalidate = 60;

export function generateStaticParams() {
  return ruang.map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({ params }: PageProps<"/ruang/[slug]/planet">): Promise<Metadata> {
  const r = findRuang((await params).slug);
  return r ? { title: `Tata langit ${r.name}`, description: `Atur langit komunitas ${r.name} di Zavora.` } : {};
}

export default async function TataLangitPage({ params }: PageProps<"/ruang/[slug]/planet">) {
  const l = await getLangit((await params).slug);
  if (!l) notFound();
  return (
    <AppShell>
      <RegisterData karya={l.karya} creators={l.kreator} />
      <LangitStudio data={l} />
    </AppShell>
  );
}
