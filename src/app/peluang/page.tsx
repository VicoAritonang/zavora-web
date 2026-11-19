import type { Metadata } from "next";
import { AppShell } from "@/components/shell/AppShell";
import { PapanRekrut } from "@/features/rekrut/PapanRekrut";

export const metadata: Metadata = { title: "Peluang", description: "Kumpulkan crew atau isi kursi yang kosong. Kirim kartu kreator: karya sebagai bukti, bukan CV." };

export default function PeluangIndex() {
  return (
    <AppShell>
      <PapanRekrut />
    </AppShell>
  );
}
