"use client";

import { useState, type ReactNode } from "react";
import { ArrowUpRight, Pencil } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { DEMO_HANDLE } from "@/lib/data/creators";
import { normalizeSocial, safeSocialLinks, SOCIAL, SOCIAL_ORDER } from "@/lib/core/social";
import type { SocialLinks, SocialPlatform } from "@/lib/core/types";
import { useSession } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";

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
  const mine = useSession((s) => (s.user && handle === OWN_PROFILE ? s.socialLinks : null));
  return safeSocialLinks(mine && Object.keys(mine).length ? mine : seed);
}

/** Sesi showcase memetakan pengguna yang masuk ke profil ini. */
export const OWN_PROFILE = DEMO_HANDLE;

export function SocialLinksRow({ handle, links, name }: { handle: string; links: SocialLinks | undefined; name: string }) {
  const resolved = useCreatorLinks(handle, links);
  const isOwn = useSession((s) => !!s.user) && handle === OWN_PROFILE;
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

function SocialLinksEditor({ open, onClose, current }: { open: boolean; onClose: () => void; current: [SocialPlatform, string][] }) {
  const save = useSession((s) => s.setSocialLinks);
  const toast = useUI((s) => s.toast);
  const [form, setForm] = useState<Record<SocialPlatform, string>>(() => {
    const init = { spotify: "", youtube: "", instagram: "", tiktok: "" };
    for (const [p, url] of current) init[p] = url;
    return init;
  });
  const [errors, setErrors] = useState<Partial<Record<SocialPlatform, boolean>>>({});

  const submit = () => {
    const next: SocialLinks = {};
    const bad: Partial<Record<SocialPlatform, boolean>> = {};
    for (const p of SOCIAL_ORDER) {
      if (!form[p].trim()) continue;
      const url = normalizeSocial(p, form[p]);
      if (url) next[p] = url;
      else bad[p] = true;
    }
    setErrors(bad);
    if (Object.keys(bad).length) return;
    save(next);
    toast({ title: "Tautan profil tersimpan", tone: "success" });
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} label="Atur tautan profil">
      <form
        className="p-6"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <p className="heading-3">Tautan profil</p>
        <p className="mt-1 text-[13.5px] text-muted">Zavora bukan satu-satunya rumahmu. Tempel URL atau tulis @nama akun.</p>
        <div className="mt-5 space-y-3">
          {SOCIAL_ORDER.map((p) => (
            <label key={p} className="block">
              <span className="flex items-center gap-2 text-[13px] font-semibold">
                <SocialIcon platform={p} className="h-3.5 w-3.5" /> {SOCIAL[p].label}
              </span>
              <input
                value={form[p]}
                onChange={(e) => setForm((f) => ({ ...f, [p]: e.target.value }))}
                placeholder={SOCIAL[p].placeholder}
                aria-invalid={!!errors[p]}
                className={cn("mt-1.5 h-11 w-full rounded-[var(--radius-sm)] border bg-bg px-3 text-[14px] outline-none transition-colors focus:border-accent", errors[p] ? "border-danger" : "border-line")}
              />
              {errors[p] && <span className="mt-1 block text-[12px] text-danger">Ini bukan tautan {SOCIAL[p].label} yang valid.</span>}
            </label>
          ))}
        </div>
        <div className="mt-6 flex justify-end gap-2">
          <Button type="button" variant="ghost" onClick={onClose}>Batal</Button>
          <Button type="submit">Simpan</Button>
        </div>
      </form>
    </Sheet>
  );
}
