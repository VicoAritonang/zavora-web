import type { Metadata } from "next";
import { AppShell } from "@/components/shell/AppShell";
import { Markas } from "@/features/rekrut/Markas";

export const metadata: Metadata = { title: "Markas Ketua", description: "Terima kartu kreator yang ingin bergabung ke Crew-mu." };

export default function MarkasPage() {
  return (
    <AppShell>
      <Markas />
    </AppShell>
  );
}
