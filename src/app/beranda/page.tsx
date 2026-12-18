import type { Metadata } from "next";
import { AppShell } from "@/components/shell/AppShell";
import { FirstSteps, RailFooter } from "@/components/shell/Rail";
import { Saku } from "@/features/saku/Saku";
import { findCreator } from "@/lib/data/creators";
import { getCreatorByHandle, listRecentKarya } from "@/lib/db/repo";
import { BerandaView } from "./BerandaView";

export const metadata: Metadata = { title: "Beranda" };

/** Unggahan baru masuk feed paling lambat satu menit kemudian (cache bertag "feed"). */
export const revalidate = 60;

export default async function BerandaPage() {
  // Karya seed sudah dibundel; dari database cukup unggahan kreator.
  const fresh = (await listRecentKarya(24, "")).filter((k) => k.id.startsWith("u-"));
  const unknown = [...new Set(fresh.map((k) => k.owner))].filter((h) => !findCreator(h));
  const owners = (await Promise.all(unknown.map((h) => getCreatorByHandle(h)))).filter((c) => c !== null);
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
      <BerandaView fresh={fresh.filter((k) => findCreator(k.owner) || owners.some((c) => c.handle === k.owner))} owners={owners} />
    </AppShell>
  );
}
