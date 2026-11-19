import type { Metadata } from "next";
import { AppShell } from "@/components/shell/AppShell";
import { BukaCrew } from "@/features/rekrut/BukaCrew";

export const metadata: Metadata = { title: "Kumpulkan Crew", description: "Kibarkan panji proyekmu dan buka kursi untuk kreator lain." };

export default function BukaCrewPage() {
  return (
    <AppShell>
      <BukaCrew />
    </AppShell>
  );
}
