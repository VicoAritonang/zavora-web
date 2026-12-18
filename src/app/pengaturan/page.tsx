import type { Metadata } from "next";
import { AppShell } from "@/components/shell/AppShell";
import { Pengaturan } from "@/features/pengaturan/Pengaturan";

export const metadata: Metadata = { title: "Pengaturan", robots: { index: false } };

export default function PengaturanPage() {
  return (
    <AppShell>
      <Pengaturan />
    </AppShell>
  );
}
