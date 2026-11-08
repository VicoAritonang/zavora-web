import type { Metadata } from "next";
import { AppShell } from "@/components/shell/AppShell";
import { FeedProvider } from "@/components/feed/FeedContext";
import { PertanyaanCard, SesiCard } from "@/components/feed/CommunityCards";
import { Eyebrow } from "@/components/ui/primitives";
import { Spotlight, Stagger, StaggerItem } from "@/components/ui/motion";
import { learnRequests, sesi } from "@/lib/data/community";

export const metadata: Metadata = { title: "Belajar", description: "Minta belajar, beri kritik, ikut sesi dengan mentor komunitas." };

const JALUR = [
  ["Dari nol ke ilustrasi karakter", "8 minggu · 24 karya komunitas · 4 Jam latihan", "nadia"],
  ["Lo-fi pertamamu, dari kamar kos", "4 minggu · stem terbuka · sesi mixing", "dita"],
  ["Godot untuk game jam", "6 minggu · devlog dari Jejak · Jam 48 jam", "bima"],
] as const;

export default function BelajarPage() {
  return (
    <AppShell>
      <div className="mx-auto max-w-[1100px]">
        <Eyebrow>Belajar</Eyebrow>
        <h1 className="mt-3 heading-1">Bagaimana kamu jadi lebih baik?</h1>
        <p className="mt-2 max-w-2xl text-[15px] text-muted">Belajar dari sesama kreator, dua arah. Minta belajar secara publik, tandai &ldquo;aku juga mau&rdquo;, dan mentor membuka sesi saat banyak yang menunggu.</p>

        <div className="mt-10 grid gap-8 lg:grid-cols-[1fr_360px]">
          <section>
            <h2 className="heading-2">Minta belajar</h2>
            <FeedProvider>
              <Stagger className="mt-4 space-y-4">
                {learnRequests.map((r) => <StaggerItem key={r.id}><PertanyaanCard r={r} /></StaggerItem>)}
              </Stagger>
            </FeedProvider>
          </section>
          <aside className="space-y-8">
            <section>
              <h2 className="heading-3">Sesi minggu ini</h2>
              <FeedProvider>
                <Stagger className="mt-3 space-y-3">{sesi.map((s) => <StaggerItem key={s.id}><SesiCard s={s} /></StaggerItem>)}</Stagger>
              </FeedProvider>
            </section>
            <section>
              <h2 className="heading-3">Jalur belajar</h2>
              <Stagger as="ul" className="mt-3 space-y-3">
                {JALUR.map(([t, d]) => (
                  <StaggerItem as="li" key={t}>
                    <Spotlight className="rounded-[var(--radius-lg)] bg-surface">
                      <div className="rounded-[var(--radius-lg)] border border-line p-4">
                        <p className="font-semibold">{t}</p>
                        <p className="mt-1 text-[13px] text-muted">{d}</p>
                      </div>
                    </Spotlight>
                  </StaggerItem>
                ))}
              </Stagger>
            </section>
            <section className="rounded-[var(--radius-lg)] border border-accent/25 bg-tint/50 p-5">
              <p className="heading-3">Kritik terstruktur</p>
              <p className="mt-2 text-[14px] text-muted">Berhasil · Bisa lebih baik · Satu saran. Penerima menandai &ldquo;Berguna&rdquo;, dan pemberi mendapat Signal per craft.</p>
            </section>
          </aside>
        </div>
      </div>
    </AppShell>
  );
}
