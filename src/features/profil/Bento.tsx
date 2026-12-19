"use client";

import Link from "next/link";
import { useEffect, useState, type CSSProperties } from "react";
import { ArrowUpRight, Link2, Play, Plus, Settings2 } from "lucide-react";
import { KaryaArt } from "@/components/art/KaryaArt";
import { embedOf, SOCIAL, socialHandle, type Embed } from "@/lib/core/social";
import { linkHost, pageHref, safeLinkUrl, type LinkItem, type LinkPage } from "@/lib/core/links";
import { CRAFT_LABEL } from "@/lib/core/labels";
import type { SocialPlatform } from "@/lib/core/types";
import { getKarya } from "@/lib/data/karya";
import { cn } from "@/lib/utils";
import { linkHit } from "@/features/tautan/store";
import { SocialIcon, SocialLinksEditor } from "./SocialLinks";

/**
 * Bento tautan profil: semua tempat kreator berkarya dalam satu kisi.
 * Ubin platform berwarna merek; tautan ke lagu, album, atau video menjadi
 * pemutar yang bisa diputar di tempat. Pemutar pihak ketiga baru dimuat
 * setelah diklik (tanpa pelacak dan tanpa skrip asing sebelum diminta).
 */

/** Tiga segitiga putih di sudut ubin; berputar sedikit saat disorot. */
function Facets() {
  return (
    <svg viewBox="0 0 100 100" aria-hidden className="pointer-events-none absolute -right-6 -top-6 h-28 w-28 text-white opacity-[0.16] transition-transform duration-700 ease-[var(--ease-emphasized)] group-hover:rotate-[14deg] group-hover:scale-110">
      <path d="M50 4 96 30 70 58Z" fill="currentColor" />
      <path d="M50 4 70 58 22 46Z" fill="currentColor" opacity=".6" />
      <path d="M70 58 96 30 92 86Z" fill="currentColor" opacity=".35" />
    </svg>
  );
}

const tileBase = "group relative overflow-hidden rounded-lg transition-[transform,box-shadow] duration-300 ease-[var(--ease-emphasized)] hover:-translate-y-0.5 focus-visible:-translate-y-0.5";

export function BrandTile({ platform, url, owner }: { platform: SocialPlatform; url: string; owner: string }) {
  const spec = SOCIAL[platform];
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer me"
      aria-label={`${owner} di ${spec.label}`}
      className={cn(tileBase, "flex flex-col justify-between p-4 text-white shadow-[0_10px_30px_-18px_var(--tile)] hover:shadow-[0_18px_40px_-16px_var(--tile)]")}
      style={{ background: spec.color, "--tile": spec.color } as CSSProperties}
    >
      <Facets />
      <span className="relative flex items-start justify-between">
        <SocialIcon platform={platform} className="h-7 w-7" />
        <ArrowUpRight className="h-4 w-4 opacity-70 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </span>
      <span className="relative min-w-0">
        <span className="block text-[15px] font-semibold leading-tight">{spec.label}</span>
        <span className="block truncate text-[12px] text-white/75">{socialHandle(platform, url)}</span>
      </span>
    </a>
  );
}

export function EmbedTile({ platform, url, embed, owner }: { platform: SocialPlatform; url: string; embed: Embed; owner: string }) {
  const spec = SOCIAL[platform];
  const [on, setOn] = useState(false);
  return (
    <div className={cn("relative col-span-2 row-span-2 overflow-hidden rounded-lg", on ? "bg-sunken" : "")} style={{ background: on ? undefined : spec.color }}>
      {on ? (
        <iframe
          src={embed.src}
          title={`${embed.title} dari ${owner}`}
          className="absolute inset-0 h-full w-full border-0"
          allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
          loading="lazy"
          referrerPolicy="strict-origin-when-cross-origin"
          sandbox="allow-scripts allow-same-origin allow-popups allow-presentation allow-forms"
        />
      ) : (
        <div className="group relative flex h-full flex-col justify-between p-5 text-white">
          <Facets />
          <span className="relative flex items-start justify-between gap-3">
            <span className="flex items-center gap-2.5">
              <SocialIcon platform={platform} className="h-8 w-8" />
              <span>
                <span className="block text-[16px] font-semibold leading-tight">{spec.label}</span>
                <span className="block text-[12px] text-white/75">{socialHandle(platform, url)}</span>
              </span>
            </span>
            <a href={url} target="_blank" rel="noopener noreferrer me" className="inline-flex h-8 items-center gap-1 rounded-full bg-white/15 px-3 text-[12px] font-semibold backdrop-blur hover:bg-white/25">
              Buka <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
          </span>
          {/* gelombang poligon: tanda bahwa ubin ini bisa diputar */}
          <svg viewBox="0 0 200 40" aria-hidden className="relative h-10 w-full opacity-40" preserveAspectRatio="none">
            {Array.from({ length: 25 }, (_, i) => {
              const h = 6 + Math.abs(Math.sin(i * 1.7) * 26) + (i % 3) * 3;
              return <rect key={i} x={i * 8} y={20 - h / 2} width={4} height={h} rx={2} fill="currentColor" />;
            })}
          </svg>
          <button type="button" onClick={() => setOn(true)} className="relative inline-flex h-11 w-fit items-center gap-2 rounded-full bg-white px-5 text-[14px] font-semibold text-[#111] transition-transform hover:scale-[1.03]">
            <Play className="h-4 w-4 fill-current" /> Putar di sini
          </button>
        </div>
      )}
    </div>
  );
}

export function ItemTile({ item, handle, page, track }: { item: LinkItem; handle: string; page: string; track: boolean }) {
  const hit = () => track && linkHit(handle, page, item.id);
  if (item.kind === "karya") {
    const k = item.karyaId ? getKarya(item.karyaId) : undefined;
    if (!k) return null;
    return (
      <Link href={`/k/${k.id}`} onClick={hit} className={cn(tileBase, "col-span-2 flex items-center gap-3 border border-line bg-surface p-2.5 pr-4 hover:shadow-md")}>
        <span className="h-full max-h-[104px] w-[104px] shrink-0 overflow-hidden rounded-md">
          <KaryaArt karya={k} ratio={1} fit="cover" sizes="104px" className="h-full w-full" grain={false} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="eyebrow block text-accent">{CRAFT_LABEL[k.craft]}</span>
          <span className="mt-1 line-clamp-2 block font-display text-[1.15rem] leading-tight">{item.label || k.title}</span>
          <span className="mt-1 block text-[12px] text-muted">Lihat di Zavora</span>
        </span>
        <ArrowUpRight className="h-4 w-4 shrink-0 text-faint transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </Link>
    );
  }
  if (item.kind !== "link") return null;
  const url = safeLinkUrl(item.url);
  if (!url) return null;
  return (
    <a href={url} target="_blank" rel="noopener noreferrer nofollow ugc" onClick={hit} className={cn(tileBase, "col-span-2 flex flex-col justify-between border border-line bg-surface p-4 hover:shadow-md")}>
      <span className="flex items-center justify-between text-faint">
        <span className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-tint text-accent-soft-fg">
          <Link2 className="h-4 w-4" />
        </span>
        <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </span>
      <span className="min-w-0">
        <span className="line-clamp-2 block text-[15px] font-semibold leading-snug">{item.label}</span>
        <span className="block truncate text-[12px] text-muted">{linkHost(url)}</span>
      </span>
    </a>
  );
}

export function Bento({
  handle,
  name,
  socials,
  pages,
  isOwn,
  onCopy,
}: {
  handle: string;
  name: string;
  socials: [SocialPlatform, string][];
  pages: LinkPage[];
  isOwn: boolean;
  onCopy: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const primary = pages.find((p) => p.primary);
  const items = primary?.items.filter((i) => i.enabled && i.kind !== "header") ?? [];
  const others = pages.filter((p) => !p.primary);
  // pemutar lebih dulu (paling menarik), lalu ubin platform, lalu tautan halaman utama
  const withEmbed = socials.map(([p, url]) => ({ p, url, embed: embedOf(p, url) }));
  const players = withEmbed.filter((s) => s.embed).slice(0, 2);
  const tiles = withEmbed.filter((s) => !players.includes(s));
  const first = name.split(" ")[0];

  // kunjungan halaman utama dihitung seperti di /@handle/slug (bukan pemiliknya sendiri)
  useEffect(() => {
    if (primary && !isOwn) linkHit(handle, primary.slug);
  }, [handle, primary, isOwn]);

  if (!socials.length && !items.length && !others.length && !isOwn) return null;

  return (
    <section aria-label={`Tautan ${name}`} className="mt-8">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <h2 className="heading-2">Temukan {first} di</h2>
        {isOwn && (
          <div className="flex flex-wrap gap-1 text-[12px]">
            <button type="button" onClick={onCopy} className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 font-semibold text-muted hover:bg-sunken hover:text-ink">
              <Link2 className="h-3.5 w-3.5" /> Salin tautan bio
            </button>
            <Link href="/pengaturan/tautan" className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 font-semibold text-accent hover:bg-tint">
              <Settings2 className="h-3.5 w-3.5" /> {pages.length ? "Halaman tautan" : "Buat halaman tautan"}
            </Link>
          </div>
        )}
      </div>
      <div className="grid auto-rows-[128px] grid-cols-2 gap-3 [grid-auto-flow:dense] sm:grid-cols-4">
        {players.map((s) => <EmbedTile key={s.p} platform={s.p} url={s.url} embed={s.embed!} owner={name} />)}
        {tiles.map((s) => <BrandTile key={s.p} platform={s.p} url={s.url} owner={name} />)}
        {primary && items.map((it) => <ItemTile key={it.id} item={it} handle={handle} page={primary.slug} track={!isOwn} />)}
        {isOwn && (
          <button type="button" onClick={() => setEditing(true)} className="flex flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-line-strong text-[13px] font-semibold text-muted transition-colors hover:border-accent hover:text-accent">
            <Plus className="h-5 w-5" />
            {socials.length ? "Tambah platform" : "Hubungkan Spotify, Instagram, …"}
          </button>
        )}
      </div>
      {others.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[12px]">
          <span className="text-faint">Halaman lain:</span>
          {others.map((p) => (
            <Link key={p.slug} href={pageHref(handle, p)} className="inline-flex h-8 items-center gap-1.5 rounded-full bg-sunken px-3 font-semibold text-ink hover:bg-tint">
              <Link2 className="h-3.5 w-3.5 text-faint" /> {p.title}
            </Link>
          ))}
        </div>
      )}
      {isOwn && <SocialLinksEditor key={String(editing)} open={editing} onClose={() => setEditing(false)} current={socials} />}
    </section>
  );
}
