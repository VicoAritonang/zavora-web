import type { Metadata } from "next";
import { AppShell } from "@/components/shell/AppShell";
import { FirstSteps, JamRail, RailFooter, RuangRail } from "@/components/shell/Rail";
import { BerandaView } from "./BerandaView";

export const metadata: Metadata = { title: "Beranda" };

export default function BerandaPage() {
  return (
    <AppShell
      rail={
        <>
          <FirstSteps />
          <JamRail />
          <RuangRail />
          <RailFooter />
        </>
      }
    >
      <BerandaView />
    </AppShell>
  );
}
