"use client";

import { useRouter } from "next/navigation";
import { Mail, Smartphone } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { ZavoraSymbol } from "@/components/brand/Brand";
import { DEMO_NAME } from "@/lib/data/creators";
import { executeIntent, gateCopy } from "@/lib/stores/intent";
import { useSession } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden>
      <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8Z" />
      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23Z" />
      <path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.1a11 11 0 0 0 0 9.9l3.7-2.8Z" />
      <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4Z" />
    </svg>
  );
}

/**
 * Soft-gate kontekstual (plan/04 M1.4, plan/05 §2).
 * Copy menyesuaikan niat. Di showcase semua pilihan langsung masuk sebagai
 * akun demo, lalu niat yang tertunda dijalankan di tempat.
 */
export function SoftGate() {
  const gate = useUI((s) => s.gate);
  const close = useUI((s) => s.closeGate);
  const signIn = useSession((s) => s.signIn);
  const toast = useUI((s) => s.toast);
  const copy = gate ? gateCopy(gate) : null;
  const router = useRouter();

  const go = () => {
    signIn();
    close();
    const { pendingIntent, setPendingIntent } = useSession.getState();
    try {
      sessionStorage.removeItem("zavora-intent");
    } catch {}
    if (pendingIntent) {
      executeIntent(pendingIntent);
      setPendingIntent(null);
    }
    toast({ title: `Masuk sebagai ${DEMO_NAME}`, tone: "success" });
    // Masuk dari landing: langsung ke rumahmu. Dari halaman lain: tetap di tempat.
    if (window.location.pathname === "/") router.push("/beranda");
  };

  return (
    <Sheet open={!!gate} onClose={close} label="Gabung ke Zavora">
      {copy && (
        <div className="relative px-6 pb-6 pt-8 sm:px-8 sm:pt-9">
          <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[radial-gradient(circle,var(--orb-b),transparent_65%)] blur-2xl" />
          <ZavoraSymbol className="relative h-10 w-10" />
          <h2 className="relative mt-5 text-[1.5rem] font-medium leading-tight tracking-[-0.025em] text-balance">{copy.title}</h2>
          <p className="relative mt-2 text-[15px] text-muted">{copy.body}</p>

          <div className="relative mt-7 space-y-2.5">
            <button
              type="button"
              data-autofocus
              onClick={go}
              className="flex h-12 w-full items-center justify-center gap-3 rounded-full border border-line-strong bg-surface text-[15px] font-semibold transition-colors hover:bg-sunken"
            >
              <GoogleMark /> Lanjut dengan Google
            </button>
            <button
              type="button"
              onClick={go}
              className="flex h-12 w-full items-center justify-center gap-3 rounded-full bg-ink text-[15px] font-semibold text-bg transition-opacity hover:opacity-90"
            >
              <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] fill-current" aria-hidden>
                <path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9a4.8 4.8 0 0 0-3.8-2c-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9a5 5 0 0 0-4.2 2.6c-1.8 3.1-.5 7.7 1.3 10.2.8 1.2 1.8 2.6 3.1 2.6 1.3-.1 1.7-.8 3.3-.8 1.5 0 2 .8 3.3.8 1.4 0 2.2-1.3 3-2.5a10 10 0 0 0 1.4-2.8 4.4 4.4 0 0 1-2.3-4.2ZM13.9 5.1a4.4 4.4 0 0 0 1-3.2 4.5 4.5 0 0 0-2.9 1.5 4.2 4.2 0 0 0-1 3.1 3.7 3.7 0 0 0 2.9-1.4Z" />
              </svg>
              Lanjut dengan Apple
            </button>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={go}
                className="flex h-12 items-center justify-center gap-2 rounded-full border border-line text-sm font-semibold transition-colors hover:bg-sunken"
              >
                <Mail className="h-4 w-4" /> Email
              </button>
              <button
                type="button"
                onClick={go}
                className="flex h-12 items-center justify-center gap-2 rounded-full border border-line text-sm font-semibold transition-colors hover:bg-sunken"
              >
                <Smartphone className="h-4 w-4" /> Nomor HP
              </button>
            </div>
          </div>

          <p className="relative mt-5 text-center text-sm text-muted">
            Sudah punya akun?{" "}
            <button type="button" onClick={go} className="quiet-link font-semibold text-accent">
              Masuk
            </button>
          </p>
          <div className="relative mt-6 border-t border-line pt-4 text-center text-[12.5px] text-muted">
            Mode demo: pilih cara apa saja, kamu langsung masuk sebagai {DEMO_NAME}.
          </div>
        </div>
      )}
    </Sheet>
  );
}
