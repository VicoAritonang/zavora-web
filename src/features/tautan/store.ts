"use client";

import { useCallback, useEffect, useState } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { applyPage, removePage, type LinkPage } from "@/lib/core/links";
import type { Karya } from "@/lib/core/types";
import { registerKarya } from "@/lib/data/registry";
import { useSession } from "@/lib/stores/session";

/**
 * Halaman tautan milik sendiri.
 *
 * Mode live: sumbernya /api/v1/links (tabel link_pages). Mode demo: tersimpan
 * di perangkat, dan profil @zavora.demo menampilkannya dari sini.
 */

interface LocalLinks {
  pages: LinkPage[];
  put: (page: LinkPage, prevSlug?: string) => void;
  remove: (slug: string) => void;
}

export const useLocalLinks = create<LocalLinks>()(
  persist(
    (set) => ({
      pages: [],
      put: (page, prevSlug) => set((s) => ({ pages: applyPage(s.pages, page, prevSlug) })),
      remove: (slug) => set((s) => ({ pages: removePage(s.pages, slug) })),
    }),
    { name: "zavora-tautan", storage: createJSONStorage(() => localStorage), skipHydration: true },
  ),
);

export function useHydrateLocalLinks() {
  useEffect(() => {
    void useLocalLinks.persist.rehydrate();
  }, []);
}

async function json<T>(res: Response): Promise<T> {
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) throw new Error(body.error ?? "Gagal menyimpan. Coba lagi.");
  return body;
}

/** Editor: halaman milik sendiri + karya yang bisa disematkan. */
export function useMyLinkPages() {
  useHydrateLocalLinks();
  const mode = useSession((s) => s.mode);
  const local = useLocalLinks();
  const [remote, setRemote] = useState<{ pages: LinkPage[]; karya: Karya[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const live = mode === "live";

  const reload = useCallback(async () => {
    try {
      const data = await json<{ pages: LinkPage[]; karya: Karya[] }>(await fetch("/api/v1/links", { credentials: "same-origin", cache: "no-store" }));
      registerKarya(data.karya);
      setRemote(data);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (live) void reload();
  }, [live, reload]);

  const save = useCallback(
    async (page: LinkPage, prevSlug?: string) => {
      if (!live) return local.put(page, prevSlug);
      // Optimistis: tampil dulu, lalu disegarkan dari server (klik & kunjungan).
      setRemote((r) => (r ? { ...r, pages: applyPage(r.pages, page, prevSlug) } : r));
      try {
        await json(await fetch(`/api/v1/links/${encodeURIComponent(prevSlug ?? page.slug)}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(page), credentials: "same-origin" }));
      } finally {
        await reload();
      }
    },
    [live, local, reload],
  );

  const remove = useCallback(
    async (slug: string) => {
      if (!live) return local.remove(slug);
      setRemote((r) => (r ? { ...r, pages: removePage(r.pages, slug) } : r));
      try {
        await json(await fetch(`/api/v1/links/${encodeURIComponent(slug)}`, { method: "DELETE", credentials: "same-origin" }));
      } finally {
        await reload();
      }
    },
    [live, local, reload],
  );

  return { live, ready: !live || !!remote, pages: live ? (remote?.pages ?? []) : local.pages, remoteKarya: remote?.karya ?? null, error, save, remove };
}

/** Kunjungan & klik untuk statistik pemilik (sendBeacon: tidak menunda navigasi). */
export function linkHit(handle: string, page: string, item?: string) {
  try {
    const body = JSON.stringify({ handle, page, item });
    if (!navigator.sendBeacon?.("/api/v1/links/hit", new Blob([body], { type: "application/json" }))) {
      void fetch("/api/v1/links/hit", { method: "POST", body, keepalive: true, headers: { "content-type": "application/json" } });
    }
  } catch {}
}
