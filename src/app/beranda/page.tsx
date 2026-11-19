import type { Metadata } from "next";
import { AppShell } from "@/components/shell/AppShell";
import { FirstSteps, RailFooter } from "@/components/shell/Rail";
import { Saku } from "@/features/saku/Saku";
import { BerandaView } from "./BerandaView";

export const metadata: Metadata = { title: "Beranda" };

export default function BerandaPage() {
  return (
    <AppShell
      rail={
        <>
          <FirstSteps />
          <Saku />
          <RailFooter />
        </>
      }
    >
      <BerandaView />
    </AppShell>
  );
}
