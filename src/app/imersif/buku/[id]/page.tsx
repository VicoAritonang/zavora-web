import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { BukuEngine } from "@/features/buku/BukuEngine";
import { getKarya, karya } from "@/lib/data/karya";

export function generateStaticParams() {
  return karya.filter((k) => k.format === "buku").map((k) => ({ id: k.id }));
}

export async function generateMetadata({ params }: PageProps<"/imersif/buku/[id]">): Promise<Metadata> {
  const { id } = await params;
  return { title: `${getKarya(id)?.title ?? "Buku"} · Mode Buku` };
}

export default async function BukuPage({ params }: PageProps<"/imersif/buku/[id]">) {
  const { id } = await params;
  const k = getKarya(id);
  if (!k?.book) notFound();
  return <BukuEngine karya={k} />;
}
