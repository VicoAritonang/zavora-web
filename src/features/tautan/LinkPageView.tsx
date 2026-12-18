"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { ArrowUpRight, Check, Settings2, Share2 } from "lucide-react";
import { MorphPath } from "@/components/poligon/Penjelas";
import { radar } from "@/components/poligon/geometry";
import { KaryaArt } from "@/components/art/KaryaArt";
import { ZavoraSymbol } from "@/components/brand/Brand";
import { Avatar } from "@/components/ui/primitives";
import { SocialIcon, useCreatorLinks } from "@/features/profil/SocialLinks";
import { EmbedTile } from "@/features/profil/Bento";
import { rasaOf } from "@/features/profil/art";
import { CRAFT_LABEL } from "@/lib/core/labels";
import { LINK_PRESETS, linkHost, pageHref, safeLinkUrl, type LinkItem, type LinkPage, type LinkTheme } from "@/lib/core/links";
import { embedOf, SOCIAL } from "@/lib/core/social";
import { DEMO_HANDLE, findCreator } from "@/lib/data/creators";
import { getKarya, karyaBy } from "@/lib/data/karya";
import { useSession } from "@/lib/stores/session";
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
    <ul className="mt-5 flex flex-wrap items-center justify-center gap-2">
      {links.map(([p, url]) => (
        <li key={p}>
          <a href={url} target="_blank" rel="noopener noreferrer me" aria-label={`${c?.name ?? handle} di ${SOCIAL[p].label}`} title={SOCIAL[p].label} className="inline-flex h-11 w-11 items-center justify-center rounded-full text-white shadow-[0_6px_16px_-8px_rgba(0,0,0,0.5)] transition-transform hover:-translate-y-0.5" style={{ background: SOCIAL[p].color }}>
            <SocialIcon platform={p} className="h-[18px] w-[18px]" />
          </a>
        </li>
      ))}
    </ul>
  );
}

/** Pemutar pertama dari tautan profil (Spotify/YouTube/SoundCloud/Apple Music), dimuat setelah diklik. */
function Player({ handle }: { handle: string }) {
  const c = findCreator(handle);
  const links = useCreatorLinks(handle, c?.links);
  const first = links.map(([p, url]) => ({ p, url, embed: embedOf(p, url) })).find((x) => x.embed);
  if (!first) return null;
  return (
    <div className="mt-6 grid h-[248px] auto-rows-fr grid-cols-2">
      <EmbedTile platform={first.p} url={first.url} embed={first.embed!} owner={c?.name ?? handle} />
    </div>
  );
}

/** Sidik Rasa kreator sebagai lingkaran cahaya di belakang avatar: tiap halaman tautan punya bentuk sendiri. */
function Halo({ handle }: { handle: string }) {
  const works = useMemo(() => karyaBy(handle), [handle]);
  const poly = useMemo(() => radar(rasaOf(handle, works).values, 100, 100, 98, 0), [handle, works]);
  return (
    <svg viewBox="0 0 200 200" aria-hidden className="pointer-events-none absolute left-1/2 top-1/2 h-[180px] w-[180px] -translate-x-1/2 -translate-y-1/2" style={{ color: "var(--lk-fg)" }}>
      <MorphPath poly={poly} style={{ fill: "currentColor", opacity: 0.12 }} />
    </svg>
  );
}

function ShareButton({ handle, page }: { handle: string; page: LinkPage }) {
  const [done, setDone] = useState(false);
  const share = async () => {
    const url = `${location.origin}${pageHref(handle, page, { standalone: true })}`;
    try {
      if (navigator.share) await navigator.share({ title: page.title, url });
      else {
        await navigator.clipboard.writeText(url);
        setDone(true);
        window.setTimeout(() => setDone(false), 1600);
      }
    } catch {}
  };
  return (
    <button type="button" onClick={share} aria-label="Bagikan halaman ini" className="absolute right-0 top-0 inline-flex h-10 w-10 items-center justify-center rounded-full border transition-transform hover:-translate-y-0.5" style={{ borderColor: "var(--lk-line)", color: "var(--lk-fg)" }}>
      {done ? <Check className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
    </button>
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
        <header className="relative flex flex-col items-center text-center">
          {!preview && <ShareButton handle={handle} page={page} />}
          <div className="relative">
            <Halo handle={handle} />
            <Avatar handle={handle} size={88} className="relative ring-4 ring-white/20" />
          </div>
          <h1 className="mt-4 text-[1.5rem] font-semibold tracking-[-0.02em]">{page.title || c?.name}</h1>
          <p className="mt-0.5 text-[13px] font-medium" style={{ color: "var(--lk-muted)" }}>@{handle}</p>
          {(page.bio || c?.bio) && <p className="mt-3 max-w-sm text-[15px] leading-relaxed">{page.bio || c?.bio}</p>}
          {page.showSocial && <Socials handle={handle} />}
        </header>

        {page.showSocial && !preview && <Player handle={handle} />}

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
