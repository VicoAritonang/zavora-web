"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MotionConfig, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import {
  Bell,
  BookOpen,
  Briefcase,
  Compass,
  Flag,
  Home,
  Moon,
  Orbit,
  Plus,
  Search,
  Sparkles,
  Sun,
  Timer,
  Users,
  CircleDot,
} from "lucide-react";
import { Logo } from "@/components/brand/Brand";
import { Avatar, Kbd } from "@/components/ui/primitives";
import { useSession } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { useJev } from "@/features/jev/store";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/beranda", label: "Beranda", icon: Home, jev: "nav-beranda" },
  { href: "/jelajah", label: "Jelajah", icon: Compass, jev: "nav-jelajah" },
  { href: "/galaksi", label: "Galaksi", icon: Orbit, jev: "nav-galaksi" },
  { href: "/ruang", label: "Ruang", icon: CircleDot, jev: "nav-ruang" },
  { href: "/jam", label: "Jam", icon: Sparkles, jev: "nav-jam" },
  { href: "/crew", label: "Crew", icon: Flag, jev: "nav-crew" },
  { href: "/belajar", label: "Belajar", icon: BookOpen, jev: "nav-belajar" },
  { href: "/peluang", label: "Peluang", icon: Briefcase, jev: "nav-peluang" },
];

/**
 * App shell (plan/06 §5): sidebar 240px · konten · kolom kanan 320px.
 * Mobile: bottom tab bar 5 item dengan tombol Buat di tengah.
 */
export function AppShell({ children, rail }: { children: ReactNode; rail?: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
    <div className="mx-auto flex min-h-dvh w-full max-w-[1440px]">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <div className="flex flex-1 gap-8 px-4 pb-32 pt-4 sm:px-6 lg:pb-16 xl:px-8">
          <main id="konten" className="min-w-0 flex-1">
            {children}
          </main>
          {rail && <aside className="sticky top-20 hidden h-fit w-[320px] shrink-0 space-y-4 xl:block">{rail}</aside>}
        </div>
      </div>
      <BottomBar />
    </div>
    </MotionConfig>
  );
}

function Sidebar() {
  const pathname = usePathname();
  const user = useSession((s) => s.user);
  const [hover, setHover] = useState<string | null>(null);
  return (
    <nav aria-label="Navigasi utama" className="sticky top-0 hidden h-dvh w-[76px] shrink-0 flex-col border-r border-line px-3 py-5 lg:flex xl:w-[240px] xl:px-4">
      <Link href={user ? "/beranda" : "/"} className="mb-7 flex h-10 items-center px-2" aria-label="Zavora, beranda">
        <Logo className="hidden xl:inline-flex" />
        <Logo compact className="xl:hidden" />
      </Link>
      <ul className="space-y-0.5" onMouseLeave={() => setHover(null)}>
        {NAV.map(({ href, label, icon: Icon, jev }) => {
          const active = pathname === href || pathname.startsWith(href + "/");
          return (
            <li key={href}>
              <Link
                href={href}
                data-jev={jev}
                aria-current={active ? "page" : undefined}
                onMouseEnter={() => setHover(href)}
                className={cn(
                  "group relative flex h-11 items-center gap-3 rounded-full px-3 text-[14.5px] font-medium transition-colors",
                  active ? "bg-tint text-accent-soft-fg" : "text-muted hover:text-ink",
                )}
              >
                {hover === href && !active && <motion.span layoutId="nav-hover" className="absolute inset-0 rounded-full bg-sunken" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
                <Icon className="relative h-[19px] w-[19px] shrink-0 transition-transform duration-300 group-hover:-rotate-6 group-hover:scale-110" strokeWidth={active ? 2.2 : 1.8} />
                <span className="relative hidden xl:inline">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Link
        href="/studio-hours"
        data-jev="nav-studio-hours"
        className="mt-4 flex h-11 items-center gap-3 rounded-full px-3 text-[14.5px] font-medium text-muted transition-colors hover:bg-sunken hover:text-ink"
      >
        <Timer className="h-[19px] w-[19px]" strokeWidth={1.8} />
        <span className="hidden xl:inline">Studio Hours</span>
        <span className="tabular ml-auto hidden rounded-full bg-success/12 px-2 py-0.5 text-[11px] font-semibold text-success xl:inline">214</span>
      </Link>
      <div className="mt-auto space-y-3">
        <Link
          href="/buat"
          data-jev="nav-buat"
          className="flex h-11 items-center justify-center gap-2 rounded-full bg-accent text-sm font-semibold text-on-accent transition-colors hover:bg-accent-hover"
        >
          <Plus className="h-4 w-4" />
          <span className="hidden xl:inline">Buat</span>
        </Link>
        {user ? (
          <Link href="/@raka" className="flex items-center gap-3 rounded-full p-1.5 hover:bg-sunken">
            <Avatar handle="kamu" size={32} />
            <span className="hidden min-w-0 xl:block">
              <span className="block truncate text-sm font-semibold">{user.name}</span>
              <span className="block truncate text-xs text-muted">Warga baru 🌱</span>
            </span>
          </Link>
        ) : (
          <Link href="/" className="hidden rounded-2xl border border-line p-3 text-[13px] text-muted xl:block">
            Kamu menjelajah sebagai tamu. <span className="font-semibold text-accent">Gabung kapan saja.</span>
          </Link>
        )}
      </div>
    </nav>
  );
}

function TopBar() {
  const theme = useUI((s) => s.theme);
  const setTheme = useUI((s) => s.setTheme);
  const user = useSession((s) => s.user);
  const openGate = useUI((s) => s.openGate);
  return (
    <header className="glass sticky top-0 z-40 flex h-16 items-center gap-3 border-b border-line px-4 sm:px-6 xl:px-8">
      <Link href="/" className="lg:hidden" aria-label="Zavora">
        <Logo />
      </Link>
      <button
        type="button"
        onClick={() => useJev.getState().setOpen(true)}
        className="ml-auto hidden h-10 w-full max-w-md items-center gap-2.5 rounded-full border border-line bg-surface px-4 text-left text-sm text-faint transition-colors hover:border-line-strong md:flex lg:ml-0"
      >
        <Search className="h-4 w-4" />
        <span className="flex-1">Cari, atau minta Jev: &ldquo;aku mau lihat-lihat rumah&rdquo;</span>
        <Kbd>Ctrl</Kbd>
        <Kbd>K</Kbd>
      </button>
      <div className="ml-auto flex items-center gap-1">
        <button
          type="button"
          onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
          aria-label={theme === "dark" ? "Mode terang" : "Mode malam"}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-sunken hover:text-ink"
        >
          {theme === "dark" ? <Sun className="h-[18px] w-[18px]" /> : <Moon className="h-[18px] w-[18px]" />}
        </button>
        {user ? (
          <button type="button" aria-label="Notifikasi" className="relative inline-flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-sunken hover:text-ink">
            <Bell className="h-[18px] w-[18px]" />
            <span className="absolute right-2.5 top-2.5 h-2 w-2 rounded-full bg-accent ring-2 ring-bg" />
          </button>
        ) : (
          <>
            <button type="button" onClick={() => openGate({ type: "ikuti", handle: "nadia", to: "komunitas Zavora" })} className="hidden h-10 rounded-full px-4 text-sm font-semibold text-ink hover:bg-sunken sm:block">
              Masuk
            </button>
            <button
              type="button"
              onClick={() => openGate({ type: "gabung-ruang", slug: "ilustrasi-karakter", name: "pertamamu" })}
              className="h-10 rounded-full bg-accent px-4 text-sm font-semibold text-on-accent hover:bg-accent-hover"
            >
              Gabung
            </button>
          </>
        )}
      </div>
    </header>
  );
}

function BottomBar() {
  const pathname = usePathname();
  const items = [
    { href: "/beranda", label: "Beranda", icon: Home },
    { href: "/jelajah", label: "Jelajah", icon: Compass },
    { href: "/buat", label: "Buat", icon: Plus, primary: true },
    { href: "/ruang", label: "Ruang", icon: Users },
    { href: "/@raka", label: "Profil", icon: CircleDot },
  ];
  return (
    <nav aria-label="Navigasi bawah" className="glass fixed inset-x-0 bottom-0 z-50 border-t border-line pb-[env(safe-area-inset-bottom)] lg:hidden">
      <ul className="mx-auto flex h-16 max-w-md items-center justify-around px-2">
        {items.map(({ href, label, icon: Icon, primary }) => {
          const active = pathname === href || (href !== "/beranda" && pathname.startsWith(href));
          return (
            <li key={href}>
              <Link
                href={href}
                aria-label={label}
                className={cn(
                  "flex flex-col items-center gap-0.5 text-[10.5px] font-semibold",
                  primary ? "" : active ? "text-accent" : "text-muted",
                )}
              >
                {primary ? (
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent text-on-accent shadow-glow">
                    <Icon className="h-5 w-5" />
                  </span>
                ) : (
                  <>
                    <Icon className="h-[21px] w-[21px]" strokeWidth={active ? 2.3 : 1.8} />
                    {label}
                  </>
                )}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
