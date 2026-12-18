"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { registerCreator } from "@/lib/data/registry";
import { executeIntent } from "@/lib/stores/intent";
import { useSession, type Intent, type ServerMe } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";

const FAIL_COPY: Record<string, string> = {
  dibatalkan: "Masuk dibatalkan.",
  "sesi-kedaluwarsa": "Sesi masuk kedaluwarsa. Coba sekali lagi.",
  state: "Permintaan masuk tidak cocok. Coba sekali lagi.",
  google: "Google belum bisa memverifikasi akunmu. Coba lagi sebentar.",
};

/**
 * Sekali saat aplikasi dibuka: tanya server siapa yang masuk, isi store,
 * daftarkan profilnya ke katalog (avatar, nama), lalu jalankan niat yang
 * tertunda bila baru kembali dari Google (?masuk=1).
 */
export function AuthSync() {
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    let alive = true;
    fetch("/api/auth/me", { credentials: "same-origin" })
      .then((r) => (r.ok ? (r.json() as Promise<ServerMe>) : null))
      .then((me) => {
        if (!alive) return;
        if (!me) return useSession.setState({ mode: "demo" });
        useSession.getState().hydrate(me);
        const u = me.user;
        if (u) {
          registerCreator({
            handle: u.handle,
            name: u.name,
            crafts: u.crafts,
            city: u.city ?? "",
            bio: u.bio,
            statuses: [],
            signal: { minggu: 0, kritikBerguna: 0, proyekRilis: 0 },
            hue: u.hue,
            joined: new Date(u.createdAt).toLocaleDateString("id-ID", { month: "long", year: "numeric" }),
            isNew: true,
            tools: [],
            followers: 0,
            links: u.links,
            avatar: u.avatar ?? undefined,
          });
        }
        resumeAfterRedirect(me, router.replace);
      })
      .catch(() => alive && useSession.setState({ mode: "demo" }));

    const onError = (e: Event) => useUI.getState().toast({ title: (e as CustomEvent<string>).detail });
    window.addEventListener("zavora:sync-error", onError);
    return () => {
      alive = false;
      window.removeEventListener("zavora:sync-error", onError);
    };
    // Hanya sekali per muat dokumen.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Pengguna baru yang belum berkenalan diarahkan ke /kenalan sekali.
  const needsOnboarding = useSession((s) => s.mode === "live" && !!s.user && s.user.onboarded === false);
  useEffect(() => {
    if (needsOnboarding && !pathname.startsWith("/kenalan") && pathname !== "/") router.push(`/kenalan?next=${encodeURIComponent(pathname)}`);
  }, [needsOnboarding, pathname, router]);

  return null;
}

function resumeAfterRedirect(me: ServerMe, replace: (href: string) => void) {
  const url = new URL(window.location.href);
  const masuk = url.searchParams.get("masuk");
  if (!masuk) return;
  url.searchParams.delete("masuk");
  const alasan = url.searchParams.get("alasan");
  url.searchParams.delete("alasan");
  replace(url.pathname + (url.search || "") + url.hash);

  const toast = useUI.getState().toast;
  if (masuk === "gagal") return toast({ title: FAIL_COPY[alasan ?? ""] ?? "Gagal masuk. Coba lagi." });
  if (masuk !== "1" || !me.user) return;
  toast({ title: `Masuk sebagai ${me.user.name}`, tone: "success" });
  // /kenalan menjalankan niatnya sendiri setelah perkenalan selesai.
  if (url.pathname.startsWith("/kenalan")) return;
  try {
    const raw = sessionStorage.getItem("zavora-intent");
    sessionStorage.removeItem("zavora-intent");
    if (raw) executeIntent(JSON.parse(raw) as Intent);
  } catch {}
  useSession.getState().setPendingIntent(null);
}
