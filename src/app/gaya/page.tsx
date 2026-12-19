import type { Metadata } from "next";
import { Suspense } from "react";
import { AppShell } from "@/components/shell/AppShell";
import { GayaView, type KartuGaya } from "@/features/tata/GayaView";
import { seedDoc } from "@/features/tata/presets";
import { findCreator } from "@/lib/data/creators";
import { karya, karyaBy } from "@/lib/data/karya";
import { galeriGaya } from "@/lib/db/profil";

export const revalidate = 600;
export const metadata: Metadata = { title: "Galeri Gaya", description: "Tata letak profil kreator Zavora yang bisa ditiru dan diubah." };

const CONTOH = ["raka", "dita", "sekar", "bima", "nadia"];

export default async function GayaPage() {
  const populer = await galeriGaya();
  const contoh: KartuGaya[] = CONTOH.flatMap((h) => {
    const c = findCreator(h);
    const doc = c ? seedDoc(c, karyaBy(h), karya) : null;
    return doc && !populer.some((p) => p.handle === h) ? [{ handle: h, doc, jumlah: 0 }] : [];
  });
  return (
    <AppShell>
      <Suspense>
        <GayaView list={[...populer.filter((p) => findCreator(p.handle)), ...contoh]} />
      </Suspense>
    </AppShell>
  );
}
