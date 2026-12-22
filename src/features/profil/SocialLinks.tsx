"use client";

import { useState, type ReactNode } from "react";
import dynamic from "next/dynamic";
import { ArrowUpRight, Pencil } from "lucide-react";
import { DEMO_HANDLE } from "@/lib/data/creators";
import { safeSocialLinks, SOCIAL } from "@/lib/core/social";
import type { SocialLinks, SocialPlatform } from "@/lib/core/types";
import { useSession } from "@/lib/stores/session";

/**
 * Ikon platform dalam kotak 24×24. Logo yang bentuknya sederhana digambar
 * sebagai path; yang rumit memakai monogram huruf, supaya semuanya tetap
 * satu keluarga visual di ubin profil.
 */
const mono = (text: string, size = 13) => (
  <text x="12" y="12.5" textAnchor="middle" dominantBaseline="middle" fontSize={size} fontWeight="800" fontFamily="var(--font-sans), system-ui, sans-serif" letterSpacing="-0.04em">
    {text}
  </text>
);

const ICONS: Record<SocialPlatform, ReactNode> = {
  spotify: <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.521 17.34c-.24.359-.66.48-1.021.24-2.82-1.74-6.36-2.101-10.561-1.141-.418.122-.779-.179-.899-.539-.12-.421.18-.78.54-.9 4.56-1.021 8.52-.6 11.64 1.32.42.18.479.659.301 1.02zm1.44-3.3c-.301.42-.841.6-1.262.3-3.239-1.98-8.159-2.58-11.939-1.38-.479.12-1.02-.12-1.14-.6-.12-.48.12-1.021.6-1.141C9.6 9.9 15 10.561 18.72 12.84c.361.181.54.78.241 1.2zm.12-3.36C15.24 8.4 8.82 8.16 5.16 9.301c-.6.179-1.2-.181-1.38-.721-.18-.601.18-1.2.72-1.381 4.26-1.26 11.28-1.02 15.721 1.621.539.3.719 1.02.419 1.56-.299.421-1.02.599-1.559.3z" />,
  youtube: <path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" />,
  instagram: (
    <g fill="none" stroke="currentColor" strokeWidth="2.2">
      <rect x="2.2" y="2.2" width="19.6" height="19.6" rx="5.6" />
      <circle cx="12" cy="12" r="4.6" />
      <circle cx="17.7" cy="6.3" r="0.9" fill="currentColor" stroke="none" />
    </g>
  ),
  tiktok: <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z" />,
  x: <path d="M18.901 1.153h3.68l-8.04 9.19L24 22.846h-7.406l-5.8-7.584-6.638 7.584H.474l8.6-9.83L0 1.154h7.594l5.243 6.932ZM17.61 20.644h2.039L6.486 3.24H4.298Z" />,
  facebook: <path d="M24 12.07C24 5.41 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.5c-1.5 0-1.96.93-1.96 1.89v2.26h3.32l-.53 3.5h-2.8V24C19.62 23.1 24 18.1 24 12.07" />,
  linkedin: <path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.125 2.062 2.062 0 0 1 0 4.125zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" />,
  twitch: <path d="M11.571 4.714h1.715v5.143H11.57zm4.715 0H18v5.143h-1.714zM6 0 1.714 4.286v15.428h5.143V24l4.286-4.286h3.428L22.286 12V0zm14.571 11.143-3.428 3.428h-3.429l-3 3v-3H6.857V1.714h13.714Z" />,
  bandcamp: <path d="M0 18.75 7.437 5.25H24l-7.438 13.5H0z" />,
  soundcloud: (
    <g>
      <path d="M10 8.2c.9-.5 1.9-.8 3-.8 3.2 0 5.8 2.4 6.1 5.5.3-.1.7-.2 1-.2 1.6 0 2.9 1.3 2.9 3s-1.3 3-2.9 3H10z" />
      {[1.2, 3.4, 5.6, 7.8].map((x, i) => <rect key={x} x={x} y={12 - i * 1.4} width="1.3" height={6.7 + i * 1.4} rx=".6" />)}
    </g>
  ),
  applemusic: <path d="M19 2.3v13.4a3.3 3.3 0 1 1-1.9-3V6.4L9.6 7.9v9.6a3.3 3.3 0 1 1-1.9-3V4.2z" />,
  dribbble: (
    <g fill="none" stroke="currentColor" strokeWidth="1.9">
      <circle cx="12" cy="12" r="10" />
      <path d="M2.6 9.6c6.1.2 11-1.3 15.6-5.6M6.1 20c2.3-4.6 6.7-7.6 15.7-6.1M8.2 2.8c3.4 4.2 6.3 10.3 7.6 18.4" />
    </g>
  ),
  threads: mono("@", 17),
  behance: mono("Bē", 11.5),
  pinterest: mono("P", 15),
  github: (
    <g>
      <path d="M12 .5a11.5 11.5 0 0 0-3.6 22.4c.6.1.8-.3.8-.6v-2c-3.2.7-3.9-1.5-3.9-1.5-.5-1.3-1.3-1.7-1.3-1.7-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.7-1.6-2.6-.3-5.3-1.3-5.3-5.7 0-1.3.5-2.3 1.2-3.1-.1-.3-.5-1.5.1-3.1 0 0 1-.3 3.2 1.2a11 11 0 0 1 5.8 0c2.2-1.5 3.2-1.2 3.2-1.2.6 1.6.2 2.8.1 3.1.8.8 1.2 1.9 1.2 3.1 0 4.4-2.7 5.4-5.3 5.7.4.4.8 1.1.8 2.2v3.2c0 .3.2.7.8.6A11.5 11.5 0 0 0 12 .5z" />
    </g>
  ),
  karyakarsa: mono("K", 15),
  saweria: mono("S", 15),
  trakteer: mono("T", 15),
  website: (
    <g fill="none" stroke="currentColor" strokeWidth="1.9">
      <circle cx="12" cy="12" r="10" />
      <path d="M2 12h20M12 2c2.8 2.8 4.2 6.1 4.2 10S14.8 19.2 12 22c-2.8-2.8-4.2-6.1-4.2-10S9.2 4.8 12 2z" />
    </g>
  ),
};

export function SocialIcon({ platform, className }: { platform: SocialPlatform; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
      {ICONS[platform]}
    </svg>
  );
}

/** Tautan kreator milik sendiri menimpa data seed; dipakai profil dan panel karya. */
export function useCreatorLinks(handle: string, seed: SocialLinks | undefined) {
  const mine = useSession((s) => (s.user && handle === s.user.handle ? s.socialLinks : null));
  return safeSocialLinks(mine && Object.keys(mine).length ? mine : seed);
}

/** Profil akun demo (mode showcase). Akun sungguhan memakai handle-nya sendiri. */
export const OWN_PROFILE = DEMO_HANDLE;

/** Deret ringkas (kartu karya, halaman lain). Profil memakai mosaik kartu (kartu/Mosaik.tsx). */
export function SocialLinksRow({ handle, links, name }: { handle: string; links: SocialLinks | undefined; name: string }) {
  const resolved = useCreatorLinks(handle, links);
  const isOwn = useSession((s) => s.user?.handle === handle);
  const [editing, setEditing] = useState(false);
  if (!resolved.length && !isOwn) return null;
  return (
    <div className="mt-4">
      <p className="eyebrow text-faint">Juga berkarya di</p>
      <ul className="mt-2 flex flex-wrap items-center gap-2">
        {resolved.map(([platform, url]) => (
          <li key={platform}>
            <a
              href={url}
              target="_blank"
              rel="noopener noreferrer me"
              aria-label={`${name} di ${SOCIAL[platform].label}`}
              className="group inline-flex h-9 items-center gap-2 rounded-full border border-line bg-surface px-3 text-[13px] font-semibold text-ink transition-colors hover:border-line-strong hover:bg-sunken"
            >
              <SocialIcon platform={platform} className="h-4 w-4" />
              {SOCIAL[platform].label}
              <ArrowUpRight className="h-3.5 w-3.5 text-faint transition-transform group-hover:-translate-y-px group-hover:translate-x-px" />
            </a>
          </li>
        ))}
        {isOwn && (
          <li>
            <button type="button" onClick={() => setEditing(true)} className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-[13px] font-semibold text-accent hover:bg-tint">
              <Pencil className="h-3.5 w-3.5" /> {resolved.length ? "Atur tautan" : "Tambah tautan"}
            </button>
          </li>
        )}
      </ul>
      {isOwn && <SocialLinksEditor open={editing} onClose={() => setEditing(false)} current={resolved} />}
    </div>
  );
}

const EditorTautan = dynamic(() => import("./kartu/EditorTautan").then((m) => m.EditorTautan), { ssr: false });

/** Editor tautan (tempel → kenali → pratinjau kartu); baru dimuat saat dibuka. */
export function SocialLinksEditor(props: { open: boolean; onClose: () => void; current: [SocialPlatform, string][] }) {
  return props.open ? <EditorTautan {...props} /> : null;
}
