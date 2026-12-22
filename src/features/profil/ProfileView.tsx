"use client";

import { Suspense } from "react";
import { ProfilTata } from "@/features/tata/ProfilTata";
import type { ProfilDoc } from "@/features/tata/types";
import type { Milik } from "@/features/toko/store";
import type { LinkPage } from "@/lib/core/links";
import type { KartuData } from "@/lib/kartu/types";

const NO_PAGES: LinkPage[] = [];

/**
 * Profil @handle: papan Tata Profil milik kreator itu (lihat features/tata).
 * Dokumen, koleksi, dan jumlah tiru dimuat di server (app/u/[handle]/page.tsx).
 */
export function ProfileView({ handle, linkPages = NO_PAGES, doc, milik, kartu, jumlahTiru }: { handle: string; linkPages?: LinkPage[]; doc: ProfilDoc; milik: Milik[]; kartu: KartuData[]; jumlahTiru: number }) {
  return (
    <Suspense>
      <ProfilTata handle={handle} serverDoc={doc} linkPages={linkPages} milik={milik} kartu={kartu} info={{ jumlah: jumlahTiru }} />
    </Suspense>
  );
}
