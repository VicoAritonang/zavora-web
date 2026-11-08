import type { Metadata } from "next";
import { AppShell } from "@/components/shell/AppShell";
import { FeedProvider } from "@/components/feed/FeedContext";
import { PeluangCard } from "@/components/feed/CommunityCards";
import { Eyebrow } from "@/components/ui/primitives";
import { peluang } from "@/lib/data/community";

export const metadata: Metadata = { title: "Peluang", description: "Kerja, komisi, open call. Dinilai dari karya dan cara berpikir, bukan CV." };

export default function PeluangIndex() {
  return (
    <AppShell>
      <div className="mx-auto max-w-[1100px]">
        <Eyebrow>Peluang</Eyebrow>
        <h1 className="mt-3 heading-1">Bagaimana karyamu jadi penghidupan?</h1>
        <p className="mt-2 max-w-2xl text-[15px] text-muted">Alur <b className="text-ink">Lihat Lebih Dalam → Challenge → Trial → Kerja Bareng</b>. Perekrut melihat cara berpikirmu. Review buta tersedia: nama, foto, dan kampus disembunyikan sampai shortlist.</p>
        <FeedProvider>
          <div className="mt-8 grid gap-4 md:grid-cols-2">
            {peluang.map((p) => <PeluangCard key={p.id} p={p} />)}
          </div>
        </FeedProvider>
      </div>
    </AppShell>
  );
}
