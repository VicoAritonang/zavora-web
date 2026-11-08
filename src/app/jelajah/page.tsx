import type { Metadata } from "next";
import { Suspense } from "react";
import { AppShell } from "@/components/shell/AppShell";
import { JelajahView } from "@/features/jelajah/JelajahView";

export const metadata: Metadata = { title: "Jelajah", description: "Jelajahi karya kreator Indonesia berdasarkan craft, format, kota, dan rasa." };

export default function JelajahPage() {
  return (
    <AppShell>
      <Suspense fallback={<div className="skeleton h-96 rounded-[var(--radius-lg)]" />}>
        <JelajahView />
      </Suspense>
    </AppShell>
  );
}
