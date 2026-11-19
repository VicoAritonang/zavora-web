"use client";

import { Bendera } from "./Bendera";
import { useHydrateIdentitas, useIdentitas } from "./store";

/** Bendera kecil sebuah Ruang, mengikuti identitas yang diatur host. */
export function RuangFlag({ slug, className, wave = false }: { slug: string; className?: string; wave?: boolean }) {
  useHydrateIdentitas();
  const id = useIdentitas(slug);
  return <Bendera spec={id.bendera} className={className} wave={wave} />;
}

