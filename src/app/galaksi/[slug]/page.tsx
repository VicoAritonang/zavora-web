import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { RegisterData } from "@/components/global/RegisterData";
import { LangitView } from "@/features/langit/LangitView";
import { GALAXY_THEMES } from "@/lib/galaksi/types";
import { getLangit } from "@/lib/langit/repo";

/**
 * Galaksi satu komunitas = satu rute, satu cache (tag langit:<slug>).
 * Alamat lama per tema (/galaksi/solarpunk) diarahkan ke daftar yang
 * tersaring menurut suasana itu.
 */
export const revalidate = 60;

const TEMA = new Set<string>(GALAXY_THEMES);

/** Tidak dipanggang saat build: build tidak punya database, jadi langitnya akan kosong. Dirender saat pertama dibuka, lalu di-cache. */
export function generateStaticParams(): { slug: string }[] {
  return [];
}

export async function generateMetadata({ params }: PageProps<"/galaksi/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const l = TEMA.has(slug) ? null : await getLangit(slug);
  return l ? { title: `${l.nama}, langit ${l.ruangNama}`, description: l.kalimat } : {};
}

export default async function LangitPage({ params }: PageProps<"/galaksi/[slug]">) {
  const { slug } = await params;
  if (TEMA.has(slug)) redirect(`/galaksi?tema=${slug}`);
  const l = await getLangit(slug);
  if (!l) notFound();
  return (
    <>
      <RegisterData karya={l.karya} creators={l.kreator} />
      <Suspense fallback={<div className="fixed inset-0 bg-[#05040c]" />}>
        <LangitView data={l} />
      </Suspense>
    </>
  );
}
