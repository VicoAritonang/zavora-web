import type { Metadata } from "next";
import { Suspense } from "react";
import { AppShell } from "@/components/shell/AppShell";
import { Composer } from "@/features/composer/Composer";

export const metadata: Metadata = { title: "Buat" };

export default function BuatPage() {
  return (
    <AppShell>
      <Suspense fallback={<div className="skeleton h-96 rounded-[var(--radius-lg)]" />}>
        <Composer />
      </Suspense>
    </AppShell>
  );
}
