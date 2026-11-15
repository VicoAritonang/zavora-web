import type { Metadata } from "next";
import { AppShell } from "@/components/shell/AppShell";
import { TrendsIndex } from "@/features/trends/TrendsIndex";

export const metadata: Metadata = { title: "Trends", description: "Satu tema tiap bulan untuk semua craft, dengan klasemen, piala bertema, dan suasananya sendiri." };

export default function JamIndex() {
  return (
    <AppShell>
      <TrendsIndex />
    </AppShell>
  );
}
