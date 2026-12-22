"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MotionConfig, motion } from "motion/react";
import { useState, type ReactNode } from "react";
import { PanelLeftClose, PanelLeftOpen, Search } from "lucide-react";
import { Logo, Wordmark, ZavoraSymbol } from "@/components/brand/Brand";
import { LampCord } from "@/components/theme/LampCord";
import { Avatar, Kbd } from "@/components/ui/primitives";
import {
  BelajarIcon,
  BellIcon,
  CompassIcon,
  CrewIcon,
  HomeIcon,
  JamIcon,
  OrbitIcon,
  PeluangIcon,
  PlusIcon,
  ProfilIcon,
  RuangIcon,
  TimerIcon,
} from "./WorldIcons";
import { DEMO_HANDLE } from "@/lib/data/creators";
import { useSession, useMyHandle } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { useJev } from "@/features/jev/store";
import { TombolDunia, TopiLogo } from "@/features/trends/dunia/Hiasan";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/beranda", label: "Beranda", icon: HomeIcon, jev: "nav-beranda" },
  { href: "/jelajah", label: "Jelajah", icon: CompassIcon, jev: "nav-jelajah" },
  { href: "/galaksi", label: "Galaksi", icon: OrbitIcon, jev: "nav-galaksi" },
  { href: "/ruang", label: "Ruang", icon: RuangIcon, jev: "nav-ruang" },
  { href: "/jam", label: "Trends", icon: JamIcon, jev: "nav-jam" },
  { href: "/crew", label: "Crew", icon: CrewIcon, jev: "nav-crew" },
  { href: "/belajar", label: "Belajar", icon: BelajarIcon, jev: "nav-belajar" },
  { href: "/peluang", label: "Peluang", icon: PeluangIcon, jev: "nav-peluang" },
];

/**
 * App shell (plan/06 §5): sidebar 240px · konten · kolom kanan 320px.
 * Sidebar menempel di tepi kiri jendela (fixed) seperti Instagram desktop;
 * konten dipusatkan di sisa lebar, jadi tidak ada ruang kosong di kiri
 * sidebar berapa pun lebar jendelanya.
 * Mobile: bottom tab bar 5 item dengan tombol Buat di tengah.
 */
export function AppShell({ children, rail }: { children: ReactNode; rail?: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
    <div className="flex min-h-dvh w-full">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar />
        <div className="mx-auto flex w-full max-w-[1200px] flex-1 gap-8 px-4 pb-32 pt-4 sm:px-6 lg:pb-16 xl:px-8">
          <main id="konten" className="min-w-0 flex-1">
            {children}
          </main>
          {rail && (
            // Rail ambien: tanpa kartu; satu benang cahaya tipis di kiri menyatukannya dengan halaman.
            <aside className="sticky top-24 hidden h-fit w-[300px] shrink-0 space-y-10 pl-7 pt-2 xl:block">
              <span aria-hidden className="absolute inset-y-0 left-0 w-px bg-gradient-to-b from-transparent via-accent/25 to-transparent" />
              {rail}
            </aside>
          )}
        </div>
      </div>
      <BottomBar />
    </div>
    </MotionConfig>
  );
}

/** Perkecil/perlebar sidebar. Disimpan, dan diterapkan sebelum paint di layout.tsx. */
function toggleSidebar() {
  const root = document.documentElement;
  const mini = root.dataset.sidebar !== "mini";
  if (mini) root.dataset.sidebar = "mini";
  else delete root.dataset.sidebar;
  try {
    localStorage.setItem("zavora-sidebar", mini ? "mini" : "full");
  } catch {}
}

/**
 * Sidebar: ikon saja (76px) atau lebar (240px). Saat ikon, hover membukanya
 * sebagai lapisan di atas konten (seperti Instagram desktop). Lihat .side-* di globals.css.
 */
function Sidebar() {
  const pathname = usePathname();
  const user = useSession((s) => s.user);
  const [hover, setHover] = useState<string | null>(null);
  return (
    // side-slot hanya penyangga lebar di alur flex; panelnya sendiri fixed di kiri layar.
    <div className="side-slot hidden shrink-0 lg:block">
    <nav aria-label="Navigasi utama" className="side-panel no-scrollbar fixed inset-y-0 left-0 z-[45] flex flex-col overflow-y-auto overflow-x-hidden border-r border-line bg-bg px-3 py-5">
      <div className="mb-7 flex h-10 w-[216px] items-center">
        <Link href="/" className="flex h-10 shrink-0 items-center gap-2.5 px-2 text-ink" aria-label="Zavora, halaman utama">
          <span className="world-logo relative h-8 w-8 shrink-0">
            <ZavoraSymbol className="h-full w-full" sizes="64px" />
            <TopiLogo />
          </span>
          <Wordmark className="side-label h-[13px] w-auto shrink-0" />
        </Link>
        <button
          type="button"
          onClick={toggleSidebar}
          aria-label="Perkecil atau perlebar sidebar"
          title="Perkecil / perlebar sidebar"
          className="side-label ml-auto hidden h-8 w-8 shrink-0 items-center justify-center rounded-full text-faint transition-colors hover:bg-sunken hover:text-ink xl:inline-flex"
        >
          <PanelLeftClose className="mini-hide h-4 w-4" />
          <PanelLeftOpen className="mini-show h-4 w-4" />
        </button>
      </div>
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
                  "group relative flex h-11 items-center gap-3 rounded-full px-3 text-[14px] font-medium transition-colors",
                  active ? "text-accent-soft-fg" : "text-muted hover:text-ink",
                )}
              >
                {active && <motion.span layoutId="nav-active" className="nav-active absolute inset-0" transition={{ type: "spring", stiffness: 340, damping: 26 }} />}
                {hover === href && !active && <motion.span layoutId="nav-hover" className="absolute inset-0 rounded-full bg-sunken" transition={{ type: "spring", stiffness: 500, damping: 40 }} />}
                <Icon active={active} className="relative h-[20px] w-[20px] shrink-0" />
                <span className="side-label relative">{label}</span>
              </Link>
            </li>
          );
        })}
      </ul>
      <Link
        href="/studio-hours"
        data-jev="nav-studio-hours"
        className="group mt-4 flex h-11 items-center gap-3 rounded-full px-3 text-[14px] font-medium text-muted transition-colors hover:bg-sunken hover:text-ink"
      >
        <TimerIcon className="h-[20px] w-[20px] shrink-0" />
        <span className="side-label">Studio Hours</span>
        <span className="side-label tabular ml-auto rounded-full bg-success/12 px-2 py-0.5 text-[11px] font-semibold text-success">214</span>
      </Link>
      <div className="mt-auto space-y-3">
        <Link
          href="/buat"
          data-jev="nav-buat"
          className="group flex h-11 items-center justify-center gap-2 rounded-full bg-accent text-sm font-semibold text-on-accent transition-colors hover:bg-accent-hover"
        >
          <PlusIcon className="h-4 w-4 shrink-0" />
          <span className="side-only">Buat</span>
        </Link>
        {user ? (
          <Link href={`/@${user.handle}`} className="flex items-center gap-3 rounded-full p-1.5 hover:bg-sunken">
            <Avatar handle={user.handle} size={32} />
            <span className="side-label min-w-0">
              <span className="block truncate text-sm font-semibold">{user.name}</span>
              <span className="block truncate text-xs text-muted">{user.handle === DEMO_HANDLE ? "Akun demo" : `@${user.handle}`}</span>
            </span>
          </Link>
        ) : (
          <Link href="/" className="side-only w-[214px] rounded-md border border-line p-3 text-[13px] text-muted">
            Kamu menjelajah sebagai tamu. <span className="font-semibold text-accent">Gabung kapan saja.</span>
          </Link>
        )}
      </div>
    </nav>
    </div>
  );
}

function TopBar() {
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
        <Search className="h-4 w-4 shrink-0" />
        <span className="min-w-0 flex-1 truncate">Cari atau tanya Zavai…</span>
        <Kbd>Ctrl</Kbd>
        <Kbd>K</Kbd>
      </button>
      <div className="ml-auto flex items-center gap-1">
        <TombolDunia />
        <LampCord />
        {user ? (
          <button type="button" aria-label="Notifikasi" className="group relative inline-flex h-10 w-10 items-center justify-center rounded-full text-muted hover:bg-sunken hover:text-ink">
            <BellIcon className="h-[19px] w-[19px]" />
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
      <span aria-hidden className="dn-gantung" />
    </header>
  );
}

function BottomBar() {
  const pathname = usePathname();
  const me = useMyHandle();
  const items = [
    { href: "/beranda", label: "Beranda", icon: HomeIcon },
    { href: "/jelajah", label: "Jelajah", icon: CompassIcon },
    { href: "/buat", label: "Buat", icon: PlusIcon, primary: true },
    { href: "/ruang", label: "Ruang", icon: RuangIcon },
    { href: `/@${me}`, label: "Profil", icon: ProfilIcon },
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
                  "group flex flex-col items-center gap-0.5 text-[11px] font-semibold",
                  primary ? "" : active ? "text-accent" : "text-muted",
                )}
              >
                {primary ? (
                  <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent text-on-accent shadow-glow">
                    <Icon className="h-5 w-5" />
                  </span>
                ) : (
                  <>
                    <Icon active={active} className="h-[21px] w-[21px]" />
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
