import type { Metadata } from "next";
import { AppShell } from "@/components/shell/AppShell";
import { TokoView } from "@/features/toko/TokoView";
import { stokPublik } from "@/lib/db/toko";

export const revalidate = 60;
export const metadata: Metadata = { title: "Toko", description: "Barang langka bernomor seri untuk profil dan rumah kreator di Zavora." };

export default async function TokoPage() {
  const stok = await stokPublik();
  return (
    <AppShell>
      <TokoView stok={stok} />
    </AppShell>
  );
}
