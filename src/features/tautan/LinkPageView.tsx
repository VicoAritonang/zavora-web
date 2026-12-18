"use client";

import Link from "next/link";
import { useEffect, type CSSProperties } from "react";
import { ArrowUpRight, Copy, Link2, Settings2 } from "lucide-react";
import { KaryaArt } from "@/components/art/KaryaArt";
import { ZavoraSymbol } from "@/components/brand/Brand";
import { Avatar } from "@/components/ui/primitives";
import { SocialIcon, useCreatorLinks } from "@/features/profil/SocialLinks";
import { CRAFT_LABEL } from "@/lib/core/labels";
import { LINK_PRESETS, linkHost, pageHref, safeLinkUrl, type LinkItem, type LinkPage, type LinkTheme } from "@/lib/core/links";
import { SOCIAL } from "@/lib/core/social";
import { DEMO_HANDLE, findCreator } from "@/lib/data/creators";
import { getKarya } from "@/lib/data/karya";
import { useSession } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";
import { linkHit, useHydrateLocalLinks, useLocalLinks } from "./store";

/**
 * Halaman tautan publik. Dua wujud:
 *  - mandiri (/@handle/slug): halaman ringan untuk bio Instagram/TikTok,
 *    tanpa app shell, warna mengikuti tema pilihan pemilik;
 *  - LinkHub: halaman utama sebagai landing di profil @handle.
 */

const themeVars = (t: LinkTheme): CSSProperties => {
  const p = LINK_PRESETS[t.preset] ?? LINK_PRESETS.kertas;
  return { "--lk-bg": p.bg, "--lk-fg": p.fg, "--lk-muted": p.muted, "--lk-btn": p.btn, "--lk-btn-fg": p.btnFg, "--lk-line": p.line } as CSSProperties;
};

/** Di profil, tombol tautan memakai token situs (terang/gelap) alih-alih tema halaman. */
const SITE_VARS = { "--lk-btn": "var(--surface)", "--lk-btn-fg": "var(--text)", "--lk-line": "var(--border)", "--lk-muted": "var(--text-muted)" } as CSSProperties;

/** Halaman milik sendiri di mode demo hidup di perangkat; di mode live dari server. */
export function useLinkPages(handle: string, server: LinkPage[]) {
  useHydrateLocalLinks();
  const local = useLocalLinks((s) => s.pages);
  const ownDemo = useSession((s) => s.mode !== "live" && !!s.user && s.user.handle === handle && handle === DEMO_HANDLE);
  return ownDemo ? local : server;
}

function ItemRow({ item, theme, onHit }: { item: LinkItem; theme: LinkTheme; onHit: () => void }) {
  const shape = theme.button === "pil" ? "rounded-full" : theme.button === "kotak" ? "rounded-md" : "rounded-md";
  const outline = theme.button === "garis";
  const base = cn(
    "group flex min-h-14 w-full items-center gap-3 border px-4 py-2.5 text-left transition-transform duration-200 hover:-translate-y-0.5 active:translate-y-0",
    shape,
    outline ? "bg-transparent" : "shadow-[0_1px_0_rgba(0,0,0,0.04)]",
  );
  const style: CSSProperties = { borderColor: "var(--lk-line)", background: outline ? "transparent" : "var(--lk-btn)", color: "var(--lk-btn-fg)" };

  if (item.kind === "header") {
    return <p className="pt-3 text-center text-[11px] font-semibold uppercase tracking-[0.18em]" style={{ color: "var(--lk-muted)" }}>{item.label}</p>;
  }
  if (item.kind === "karya") {
    const k = item.karyaId ? getKarya(item.karyaId) : undefined;
    if (!k) return null;
    return (
      <Link href={`/k/${k.id}`} onClick={onHit} className={cn(base, "pl-2")} style={style}>
        <span className={cn("h-11 w-11 shrink-0 overflow-hidden", theme.button === "pil" ? "rounded-full" : "rounded-sm")}>
          <KaryaArt karya={k} ratio={1} fit="cover" sizes="44px" className="h-full w-full" grain={false} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[15px] font-semibold">{item.label || k.title}</span>
          <span className="block truncate text-[12px]" style={{ color: "var(--lk-muted)" }}>{CRAFT_LABEL[k.craft]} · di Zavora</span>
        </span>
        <ArrowUpRight className="h-4 w-4 shrink-0 opacity-60 transition-transform group-hover:-translate-y-px group-hover:translate-x-px" />
      </Link>
    );
  }
  const url = safeLinkUrl(item.url);
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer nofollow ugc" onClick={onHit} className={cn(base, "justify-center text-center")} style={style}>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-[15px] font-semibold">{item.label}</span>
        <span className="block truncate text-[11px]" style={{ color: "var(--lk-muted)" }}>{linkHost(url)}</span>
      </span>
    </a>
  );
}

function Socials({ handle }: { handle: string }) {
  const c = findCreator(handle);
  const links = useCreatorLinks(handle, c?.links);
  if (!links.length) return null;
  return (
    <ul className="mt-4 flex items-center justify-center gap-2">
      {links.map(([p, url]) => (
        <li key={p}>
          <a href={url} target="_blank" rel="noopener noreferrer me" aria-label={`${c?.name ?? handle} di ${SOCIAL[p].label}`} className="inline-flex h-10 w-10 items-center justify-center rounded-full border transition-transform hover:-translate-y-0.5" style={{ borderColor: "var(--lk-line)", color: "var(--lk-fg)" }}>
            <SocialIcon platform={p} className="h-4 w-4" />
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Halaman tautan mandiri: /@handle/slug. */
export function LinkPageView({ handle, slug, serverPages }: { handle: string; slug: string; serverPages: LinkPage[] }) {
  const pages = useLinkPages(handle, serverPages);
  const page = pages.find((p) => p.slug === slug);
  const isOwn = useSession((s) => s.user?.handle === handle);

  useEffect(() => {
    if (page && !isOwn) linkHit(handle, page.slug);
  }, [handle, page, isOwn]);

  if (!page) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-bg px-6 text-center">
        <p className="heading-3">Halaman tautan tidak ditemukan</p>
        <Link href={`/@${handle}`} className="text-sm font-semibold text-accent">Lihat profil @{handle} →</Link>
      </main>
    );
  }
  return <LinkPageBody handle={handle} page={page} others={pages.filter((p) => p.slug !== page.slug)} isOwn={isOwn} />;
}

/** Isi halaman tautan; juga dipakai pratinjau di editor (`preview`: tanpa hitungan & tinggi layar). */
export function LinkPageBody({ handle, page, others, isOwn, preview }: { handle: string; page: LinkPage; others: LinkPage[]; isOwn: boolean; preview?: boolean }) {
  const c = findCreator(handle);
  const dark = LINK_PRESETS[page.theme.preset]?.dark;
  const hit = (item?: string) => !isOwn && !preview && linkHit(handle, page.slug, item);

  return (
    <main data-theme={dark ? "dark" : "light"} className={cn("px-4 pb-14 pt-12", !preview && "min-h-dvh", page.theme.preset === "kawung" && "tautan-kawung")} style={{ ...themeVars(page.theme), background: "var(--lk-bg)", color: "var(--lk-fg)" }}>
      <div className="mx-auto w-full max-w-[560px]">
        <header className="flex flex-col items-center text-center">
          <Avatar handle={handle} size={88} className="ring-4 ring-white/20" />
          <h1 className="mt-4 text-[1.5rem] font-semibold tracking-[-0.02em]">{page.title || c?.name}</h1>
          <p className="mt-0.5 text-[13px] font-medium" style={{ color: "var(--lk-muted)" }}>@{handle}</p>
          {(page.bio || c?.bio) && <p className="mt-3 max-w-sm text-[15px] leading-relaxed">{page.bio || c?.bio}</p>}
          {page.showSocial && <Socials handle={handle} />}
        </header>

        <ul className="mt-8 space-y-3">
          {page.items.filter((i) => i.enabled).map((it) => (
            <li key={it.id}>
              <ItemRow item={it} theme={page.theme} onHit={() => hit(it.id)} />
            </li>
          ))}
        </ul>

        {others.length > 0 && (
          <nav aria-label="Halaman tautan lain" className="mt-10 flex flex-wrap justify-center gap-2">
            {others.map((p) => (
              <Link key={p.slug} href={pageHref(handle, p, { standalone: true })} className="rounded-full border px-3 py-1.5 text-[12px] font-semibold" style={{ borderColor: "var(--lk-line)" }}>
                {p.title}
              </Link>
            ))}
          </nav>
        )}

        <footer className="mt-12 flex flex-col items-center gap-3 text-[12px]" style={{ color: "var(--lk-muted)" }}>
          {isOwn && !preview && (
            <Link href="/pengaturan/tautan" className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 font-semibold" style={{ borderColor: "var(--lk-line)", color: "var(--lk-fg)" }}>
              <Settings2 className="h-3.5 w-3.5" /> Atur halaman ini
            </Link>
          )}
          <Link href={`/@${handle}`} className="font-semibold hover:underline" style={{ color: "var(--lk-fg)" }}>Lihat profil lengkap di Zavora →</Link>
          <Link href="/" className="inline-flex items-center gap-1.5 opacity-80 hover:opacity-100">
            <ZavoraSymbol className="h-4 w-4" sizes="16px" /> Buat halaman tautanmu di Zavora
          </Link>
        </footer>
      </div>
    </main>
  );
}

/**
 * Landing di profil utama: tautan dari halaman utama, langsung di bawah bio.
 * Pengunjung dari bio Instagram (zavora.id/@raka) langsung melihat tautan
 * yang dicari, lalu bisa terus menjelajah profilnya.
 */
export function LinkHub({ handle, name, serverPages }: { handle: string; name: string; serverPages: LinkPage[] }) {
  const pages = useLinkPages(handle, serverPages);
  const isOwn = useSession((s) => s.user?.handle === handle);
  const toast = useUI((s) => s.toast);
  const primary = pages.find((p) => p.primary);
  const items = primary?.items.filter((i) => i.enabled && i.kind !== "header") ?? [];
  const others = pages.filter((p) => !p.primary);

  useEffect(() => {
    if (primary && !isOwn) linkHit(handle, primary.slug);
  }, [handle, primary, isOwn]);

  if (!primary && !isOwn) return null;

  const copy = async (path: string) => {
    try {
      await navigator.clipboard.writeText(`${location.origin}${path}`);
      toast({ title: "Tautan disalin", body: `${location.host}${path}`, tone: "success" });
    } catch {
      toast({ title: "Tidak bisa menyalin", body: `${location.host}${path}` });
    }
  };

  return (
    <section aria-label={`Tautan ${name}`} className="mb-5">
      {primary && (
        <div className="mb-3 flex items-center gap-2.5">
          <Avatar handle={handle} size={32} />
          <p className="min-w-0 truncate text-[14px]">
            <b>{primary.title || name}</b> <span className="text-muted">@{handle}</span>
          </p>
        </div>
      )}
      {primary && items.length > 0 && (
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3" style={SITE_VARS}>
          {items.map((it) => (
            <li key={it.id}>
              <ItemRow item={it} theme={primary.theme} onHit={() => !isOwn && linkHit(handle, primary.slug, it.id)} />
            </li>
          ))}
        </ul>
      )}
      <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px]">
        {others.map((p) => (
          <Link key={p.slug} href={pageHref(handle, p)} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-sunken px-3 font-semibold text-ink hover:bg-tint">
            <Link2 className="h-3.5 w-3.5 text-faint" /> {p.title}
          </Link>
        ))}
        {isOwn && (
          <>
            <button type="button" onClick={() => copy(`/@${handle}`)} className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 font-semibold text-muted hover:bg-sunken">
              <Copy className="h-3.5 w-3.5" /> Salin tautan bio
            </button>
            <Link href="/pengaturan/tautan" className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 font-semibold text-accent hover:bg-tint">
              <Settings2 className="h-3.5 w-3.5" /> {pages.length ? "Atur halaman tautan" : "Buat halaman tautan"}
            </Link>
          </>
        )}
      </div>
    </section>
  );
}
