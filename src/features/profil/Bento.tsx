"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Link2, Play } from "lucide-react";
import { KaryaArt } from "@/components/art/KaryaArt";
import { SOCIAL, socialHandle, type Embed } from "@/lib/core/social";
import { linkHost, safeLinkUrl, type LinkItem } from "@/lib/core/links";
import { CRAFT_LABEL } from "@/lib/core/labels";
import type { SocialPlatform } from "@/lib/core/types";
import { getKarya } from "@/lib/data/karya";
import { cn } from "@/lib/utils";
import { linkHit } from "@/features/tautan/store";
import { SocialIcon } from "./SocialLinks";

/**
 * Ubin pemutar (blok Pemutar) dan ubin isi halaman tautan. Kartu platform ada
 * di kartu/KartuSosial.tsx. Pemutar pihak ketiga baru dimuat setelah diklik
 * (tanpa pelacak dan tanpa skrip asing sebelum diminta).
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

/** Ubin isi halaman tautan; `w`/`h` = ukuran nyatanya, menentukan susunan mendatar atau poster. */
export function ItemTile({ item, handle, page, track, w, h }: { item: LinkItem; handle: string; page: string; track: boolean; w: number; h: number }) {
  const hit = () => track && linkHit(handle, page, item.id);
  if (item.kind === "karya") {
    const k = item.karyaId ? getKarya(item.karyaId) : undefined;
    if (!k) return null;
    if (w < h * 1.9 || w < 210)
      return (
        <Link href={`/k/${k.id}`} onClick={hit} aria-label={item.label || k.title} className={cn(tileBase, "block h-full bg-sunken text-white")}>
          <KaryaArt karya={k} ratio={1} fit="cover" sizes="240px" className="absolute inset-0 h-full w-full transition-transform duration-700 group-hover:scale-105" grain={false} />
          <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/75 to-transparent" />
          <span className="absolute inset-x-3 bottom-2.5 line-clamp-2 text-[13px] font-semibold leading-tight">{item.label || k.title}</span>
        </Link>
      );
    return (
      <Link href={`/k/${k.id}`} onClick={hit} className={cn(tileBase, "flex h-full items-center gap-3 border border-line bg-surface p-2.5 pr-4 hover:shadow-md")}>
        <span className="aspect-square h-full max-h-[104px] max-w-[45%] shrink-0 overflow-hidden rounded-md">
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
    <a href={url} target="_blank" rel="noopener noreferrer nofollow ugc" onClick={hit} className={cn(tileBase, "flex h-full flex-col justify-between gap-1 border border-line bg-surface p-3.5 hover:shadow-md")}>
      <span className={cn("min-h-0 items-center justify-between overflow-hidden text-faint", h < 84 ? "hidden" : "flex")}>
        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-tint text-accent-soft-fg">
          <Link2 className="h-4 w-4" />
        </span>
        <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
      </span>
      <span className="min-w-0">
        <span className={cn("block font-semibold leading-snug", h < 92 ? "truncate text-[13px]" : "line-clamp-2 text-[15px]")}>{item.label}</span>
        <span className="block truncate text-[12px] text-muted">{linkHost(url)}</span>
      </span>
    </a>
  );
}
