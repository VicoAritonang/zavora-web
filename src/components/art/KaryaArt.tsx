"use client";

import { memo } from "react";
import type { Karya } from "@/lib/core/types";
import { cn } from "@/lib/utils";
import { Artwork, type ArtworkProps } from "./Artwork";

type KaryaArtProps = Pick<ArtworkProps, "stage" | "lens" | "className" | "title" | "grain" | "fit"> & {
  karya: Karya;
  ratio?: number;
  /** muat lebih dulu; hanya untuk gambar yang terlihat saat halaman dibuka */
  priority?: boolean;
  sizes?: string;
};

const FILTER_FOR_STAGE = (stage: number) => (stage < 0.3 ? "url(#zv-sketch)" : stage < 0.6 ? "url(#zv-line)" : stage < 0.95 ? "url(#zv-flat)" : undefined);
const FILTER_FOR_LENS: Partial<Record<NonNullable<ArtworkProps["lens"]>, string>> = { nilai: "url(#zv-nilai)", siluet: "url(#zv-siluet)" };

/** Wajah visual sebuah karya: foto/lukisan asli bila ada, karya generatif bila tidak. */
export const KaryaArt = memo(function KaryaArt({ karya: k, ratio = k.art.ratio, stage = 1, lens = "none", className, title, grain, fit = "contain", priority, sizes }: KaryaArtProps) {
  if (!k.media?.img) {
    return <Artwork scene={k.art.scene} seed={k.art.seed} palette={k.palette} ratio={ratio} stage={stage} lens={lens} className={className} title={title} grain={grain} fit={fit} />;
  }
  const base = `/mock/${k.id}`;
  const up = k.media.src;
  const small = !up && k.media.small;
  const filter = [FILTER_FOR_STAGE(stage), FILTER_FOR_LENS[lens]].filter(Boolean).join(" ") || undefined;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={up ? up.display : small ? `${base}-480.webp` : `${base}-1280.webp`}
      srcSet={small ? undefined : up ? (up.md ? `${up.thumb} 480w, ${up.md} 960w, ${up.display} 1600w` : `${up.thumb} 480w, ${up.display} 1600w`) : `${base}-480.webp 480w, ${base}-1280.webp 1280w`}
      sizes={small ? undefined : (sizes ?? (fit === "cover" ? "(max-width: 768px) 50vw, 320px" : "(max-width: 768px) 100vw, 720px"))}
      alt={title ?? k.media.alt ?? ""}
      width={1000}
      height={Math.round(1000 / ratio)}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : undefined}
      decoding="async"
      draggable={false}
      onContextMenu={(e) => e.preventDefault()}
      data-protected=""
      className={cn(fit === "cover" ? "object-cover" : "object-contain", className)}
      style={{ backgroundColor: k.palette[0], filter, transform: lens === "flip" ? "scaleX(-1)" : undefined }}
    />
  );
});

/** Definisi filter Lensa dan Jejak untuk gambar raster. Dipasang sekali di root. */
export function ArtFilters() {
  return (
    <svg aria-hidden="true" width="0" height="0" className="absolute">
      <defs>
        <filter id="zv-sketch" colorInterpolationFilters="sRGB">
          <feColorMatrix type="saturate" values="0" />
          <feConvolveMatrix order="3" kernelMatrix="-1 -1 -1 -1 8 -1 -1 -1 -1" preserveAlpha="true" />
          <feComponentTransfer>
            <feFuncR type="table" tableValues="1 0.55" />
            <feFuncG type="table" tableValues="1 0.55" />
            <feFuncB type="table" tableValues="1 0.6" />
          </feComponentTransfer>
        </filter>
        <filter id="zv-line" colorInterpolationFilters="sRGB">
          <feColorMatrix type="saturate" values="0" />
          <feConvolveMatrix order="3" kernelMatrix="-1 -1 -1 -1 8 -1 -1 -1 -1" preserveAlpha="true" />
          <feComponentTransfer>
            <feFuncR type="table" tableValues="0.98 0.05" />
            <feFuncG type="table" tableValues="0.97 0.05" />
            <feFuncB type="table" tableValues="0.96 0.1" />
          </feComponentTransfer>
        </filter>
        <filter id="zv-flat" colorInterpolationFilters="sRGB">
          <feComponentTransfer>
            <feFuncR type="discrete" tableValues="0.1 0.35 0.6 0.85 1" />
            <feFuncG type="discrete" tableValues="0.1 0.35 0.6 0.85 1" />
            <feFuncB type="discrete" tableValues="0.1 0.35 0.6 0.85 1" />
          </feComponentTransfer>
          <feColorMatrix type="saturate" values="0.75" />
        </filter>
        <filter id="zv-nilai" colorInterpolationFilters="sRGB">
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncR type="discrete" tableValues="0.08 0.3 0.52 0.74 0.96" />
            <feFuncG type="discrete" tableValues="0.08 0.3 0.52 0.74 0.96" />
            <feFuncB type="discrete" tableValues="0.08 0.3 0.52 0.74 0.96" />
          </feComponentTransfer>
        </filter>
        <filter id="zv-siluet" colorInterpolationFilters="sRGB">
          <feColorMatrix type="saturate" values="0" />
          <feComponentTransfer>
            <feFuncR type="discrete" tableValues="0.07 0.98" />
            <feFuncG type="discrete" tableValues="0.07 0.98" />
            <feFuncB type="discrete" tableValues="0.1 0.97" />
          </feComponentTransfer>
        </filter>
      </defs>
    </svg>
  );
}
