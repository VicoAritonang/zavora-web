import type { Metadata } from "next";
import { Suspense } from "react";
import { RegisterData } from "@/components/global/RegisterData";
import { AppShell } from "@/components/shell/AppShell";
import { TurTombol } from "@/components/tur/TurTombol";
import { PetaLangit } from "@/features/langit/PetaLangit";
import { semuaLangit } from "@/lib/langit/repo";

export const revalidate = 60;
export const metadata: Metadata = {
  title: "Galaksi",
  description: "Setiap komunitas Zavora punya langitnya sendiri. Anggota menyalakan satu bintang sehari, meminta bantuan, dan menggambar rasi bersama.",
};

/** Daftar langit komunitas: 2D dan ringan (tanpa Three.js); scene 3D baru dimuat saat satu langit dibuka. */
export default async function GalaksiIndex() {
  const semua = await semuaLangit();
  // Kartu hanya butuh letak dan warna; kalimat dikirim untuk sinyal saja.
  const ringkas = semua.map((l) => ({ ...l, karya: [], kreator: [], bintang: l.bintang.map((b) => (b.jenis === "sinyal" ? b : { ...b, kalimat: "", bantu: [] })), rasi: l.rasi.map((r) => ({ ...r, ajakan: "", titik: r.titik.map((t) => ({ ...t, kalimat: "" })) })) }));
  return (
    <AppShell>
      <RegisterData creators={semua.flatMap((l) => l.kreator)} />
      <div className="mx-auto max-w-[1100px]">
        <div className="flex items-start justify-between gap-3">
          <h1 className="heading-1">Setiap komunitas punya langitnya.</h1>
          <TurTombol id="galaksi" />
        </div>
        <p className="mt-2 max-w-2xl text-[15px] text-muted">Satu titik cahaya adalah satu kabar dari satu orang. Masuk ke langit komunitasmu, nyalakan bintang hari ini, atau lanjutkan rasi yang sedang digambar bersama.</p>
        <Suspense fallback={<div className="min-h-[640px]" />}>
          <PetaLangit data={ringkas} dibuat={semua[0]?.bintang[0] ? Math.max(...semua.flatMap((l) => l.bintang.map((b) => Date.parse(b.dibuat)))) : 0} />
        </Suspense>
      </div>
    </AppShell>
  );
}
