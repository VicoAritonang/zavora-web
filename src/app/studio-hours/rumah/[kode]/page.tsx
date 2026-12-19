import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { RumahMuat } from "@/features/studio/Muat";
import { KODE_RE } from "@/lib/studio/protocol";

export const metadata: Metadata = {
  title: "Rumah · Studio Hours",
  description: "Belajar bareng teman: meja belajar, meja kerja, obrolan, dan timer bersama.",
  robots: { index: false },
};

export default async function RumahPage({ params }: { params: Promise<{ kode: string }> }) {
  const { kode } = await params;
  if (!KODE_RE.test(kode)) notFound();
  return <RumahMuat kode={kode} />;
}
