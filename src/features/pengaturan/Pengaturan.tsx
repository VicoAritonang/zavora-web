"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowRight, AtSign, Link2, Orbit, UserRound } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { EmptyState, Eyebrow } from "@/components/ui/primitives";
import { TampilPrefs } from "@/features/langit/TampilPrefs";
import { LinkEditor } from "@/features/tautan/LinkEditor";
import { useSession } from "@/lib/stores/session";
import { AkunEditor } from "@/features/profil/AkunEditor";
import { HandleEditor } from "./HandleEditor";

/** Pengaturan butuh akun; tamu diajak masuk dulu. */
function Gate({ children }: { children: ReactNode }) {
  const user = useSession((s) => s.user);
  const signIn = useSession((s) => s.signIn);
  if (!user) return <EmptyState title="Masuk dulu" body="Pengaturan akun, @, dan halaman tautan hanya untuk pemilik akun." action={<Button onClick={signIn}>Masuk</Button>} />;
  return <>{children}</>;
}

function Section({ icon, title, body, children }: { icon: ReactNode; title: string; body: string; children: ReactNode }) {
  return (
    <section className="rounded-lg border border-line bg-surface p-5 sm:p-6">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-tint text-accent">{icon}</span>
        <div className="min-w-0 flex-1">
          <h2 className="heading-3">{title}</h2>
          <p className="mt-1 text-[14px] text-muted">{body}</p>
          <div className="mt-5">{children}</div>
        </div>
      </div>
    </section>
  );
}

export function Pengaturan() {
  const handle = useSession((s) => s.user?.handle);
  // formulir diisi ulang setelah AuthSync membawa data akun dari server
  const siap = useSession((s) => s.mode !== "unknown");
  return (
    <div className="mx-auto max-w-[760px]">
      <Eyebrow>Pengaturan</Eyebrow>
      <h1 className="mt-3 heading-1">Akunmu</h1>
      <div className="mt-8 space-y-5">
        <Gate>
          <Section icon={<AtSign className="h-4 w-4" />} title="@ nama pengguna" body="Alamat profilmu di zavora.id. Boleh diganti, identitas akunmu tetap sama.">
            <HandleEditor />
          </Section>
          <Section icon={<UserRound className="h-4 w-4" />} title="Data diri" body="Nama, bio, kota, dan craft yang tampil di profil dan kartumu.">
            <AkunEditor key={siap ? "siap" : "tunggu"} />
          </Section>
          <Section icon={<Link2 className="h-4 w-4" />} title="Halaman tautan" body="Link-in-bio untuk Instagram, TikTok, YouTube. Halaman utama tampil langsung di profilmu.">
            <Link href="/pengaturan/tautan" className="inline-flex items-center gap-1.5 text-[14px] font-semibold text-accent hover:underline">
              Atur halaman tautan <ArrowRight className="h-4 w-4" />
            </Link>
            {handle && <p className="mt-2 text-[13px] text-muted">Tautan bio utamamu: zavora.id/@{handle}</p>}
          </Section>
          <Section icon={<Orbit className="h-4 w-4" />} title="Karyamu di langit komunitas" body="Karya yang kamu terbitkan di sebuah Ruang otomatis menyala di langitnya. Matikan untuk Ruang yang tidak kamu inginkan.">
            <TampilPrefs />
          </Section>
        </Gate>
      </div>
    </div>
  );
}

export function PengaturanTautan() {
  return (
    <div className="mx-auto max-w-[1100px]">
      <Link href="/pengaturan" className="text-[13px] font-semibold text-muted hover:text-ink">← Pengaturan</Link>
      <h1 className="mt-3 heading-1">Halaman tautan</h1>
      <p className="mt-2 max-w-2xl text-[15px] text-muted">Buat beberapa halaman, masing-masing satu alamat untuk ditaruh di bio platform lain. Halaman utama tampil sebagai landing di profil @-mu.</p>
      <div className="mt-8">
        <Gate>
          <LinkEditor />
        </Gate>
      </div>
    </div>
  );
}
