import type { Metadata } from "next";
import { AppShell } from "@/components/shell/AppShell";
import { PengaturanTautan } from "@/features/pengaturan/Pengaturan";

export const metadata: Metadata = { title: "Halaman tautan", robots: { index: false } };

export default function PengaturanTautanPage() {
  return (
    <AppShell>
      <PengaturanTautan />
    </AppShell>
  );
}
