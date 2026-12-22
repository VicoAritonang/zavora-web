"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { Karya } from "@/lib/core/types";
import { karyaBy } from "@/lib/data/karya";
import { registerCreator, registerKarya } from "@/lib/data/registry";
import { alasanTolak, idAcak, terapkan } from "@/lib/langit/aturan";
import type { LangitInput } from "@/lib/langit/schema";
import type { Aksi, Langit } from "@/lib/langit/types";
import { useSession } from "@/lib/stores/session";

/**
 * Keadaan langit di klien.
 *
 *  live  aksi tampil seketika, lalu diganti jawaban server; halaman yang
 *        terbuka menanyakan langit terbaru tiap 20 detik selama terlihat.
 *  demo  aksi dicatat di perangkat dan diputar ulang di atas langit contoh.
 *
 * Aturannya (alasanTolak, terapkan) sama dengan yang dipakai server.
 */

interface Catatan {
  a: Aksi;
  id: string;
  now: number;
  handle: string;
}
interface DemoLangit {
  catatan: Record<string, Catatan[]>;
  tata: Record<string, LangitInput>;
  /** Ruang tempat akun demo memilih karyanya tidak menyala */
  sembunyi: string[];
  tampil: (ruang: string, ya: boolean) => void;
  catat: (ruang: string, c: Catatan) => void;
  simpan: (ruang: string, t: LangitInput) => void;
}

export const useDemoLangit = create<DemoLangit>()(
  persist(
    (set) => ({
      catatan: {},
      tata: {},
      sembunyi: [],
      tampil: (ruang, ya) => set((s) => ({ sembunyi: ya ? s.sembunyi.filter((r) => r !== ruang) : [...new Set([...s.sembunyi, ruang])] })),
      catat: (ruang, c) => set((s) => ({ catatan: { ...s.catatan, [ruang]: [...(s.catatan[ruang] ?? []), c].slice(-200) } })),
      simpan: (ruang, t) => set((s) => ({ tata: { ...s.tata, [ruang]: t } })),
    }),
    { name: "zavora-langit", storage: createJSONStorage(() => localStorage), skipHydration: true },
  ),
);

export function useHydrateDemoLangit() {
  useEffect(() => {
    void useDemoLangit.persist.rehydrate();
  }, []);
}

/** Langit contoh + semua yang dilakukan di perangkat ini. */
export function gabungDemo(server: Langit, catatan: Catatan[] | undefined, tata: LangitInput | undefined): Langit {
  let l: Langit = tata ? { ...server, ...tata } : server;
  for (const c of catatan ?? []) if (!alasanTolak(l, c.a, { handle: c.handle, host: true, now: c.now })) l = terapkan(l, c.a, { handle: c.handle, now: c.now }, c.id);
  return l;
}

/** Langit-langit di /galaksi dan halaman Ruang, termasuk perubahan demo di perangkat ini. */
export function useLangitTampil(server: Langit[]): Langit[] {
  useHydrateDemoLangit();
  const demo = useSession((s) => s.mode !== "live");
  const catatan = useDemoLangit((s) => s.catatan);
  const tata = useDemoLangit((s) => s.tata);
  return useMemo(() => (demo ? server.map((l) => (catatan[l.ruang] || tata[l.ruang] ? gabungDemo(l, catatan[l.ruang], tata[l.ruang]) : l)) : server), [demo, server, catatan, tata]);
}

export interface AkuLangit {
  siap: boolean;
  masuk: boolean;
  handle: string;
  anggota: boolean;
  host: boolean;
  sinari: Set<string>;
  karya: Karya[];
}

const daftarkan = (l: Langit) => {
  for (const c of l.kreator ?? []) registerCreator(c);
  if (l.karya?.length) registerKarya(l.karya);
};

export function useLangit(server: Langit) {
  useHydrateDemoLangit();
  const mode = useSession((s) => s.mode);
  const live = mode === "live";
  const user = useSession((s) => s.user);
  const gabung = useSession((s) => s.joinedRooms.includes(server.ruang));
  const handle = user?.handle ?? "";
  const catatan = useDemoLangit((s) => s.catatan[server.ruang]);
  const tata = useDemoLangit((s) => s.tata[server.ruang]);
  const [segar, setSegar] = useState<Langit>(server);
  const [pribadi, setPribadi] = useState<{ anggota: boolean; host: boolean; sinari: string[]; karya: Karya[] } | null>(null);
  /** jawaban polling yang berangkat sebelum aksi terakhir diabaikan */
  const versi = useRef(0);
  const slug = server.ruang;

  const muat = useCallback(async () => {
    const v = versi.current;
    const r = await fetch(`/api/v1/langit/${slug}`, { cache: "no-store" }).catch(() => null);
    if (!r?.ok) return;
    const l = (await r.json()) as Langit;
    if (v !== versi.current) return;
    daftarkan(l);
    setSegar(l);
  }, [slug]);

  useEffect(() => {
    if (!live) return;
    const t = window.setInterval(() => {
      if (document.visibilityState === "visible") void muat();
    }, 20_000);
    return () => window.clearInterval(t);
  }, [live, muat]);

  const masuk = !!user;
  useEffect(() => {
    if (!live || !masuk) return;
    let batal = false;
    fetch(`/api/v1/langit/${slug}/aku`, { credentials: "same-origin", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (batal || !d) return;
        registerKarya(d.karya ?? []);
        setPribadi(d);
      })
      .catch(() => {});
    return () => {
      batal = true;
    };
  }, [live, masuk, slug]);

  const langit = useMemo(() => (live ? segar : gabungDemo(server, catatan, tata)), [live, segar, server, catatan, tata]);
  const aku: AkuLangit = useMemo(() => {
    if (live) return { siap: !masuk || !!pribadi, masuk, handle, anggota: !!pribadi?.anggota || gabung, host: !!pribadi?.host, sinari: new Set(pribadi?.sinari), karya: pribadi?.karya ?? [] };
    const sinari = new Set<string>();
    for (const c of catatan ?? []) if (c.a.aksi === "sinar") sinari[c.a.on ? "add" : "delete"](c.a.bintang);
    // Demo: siapa pun yang masuk boleh mencoba peran host.
    return { siap: mode !== "unknown", masuk, handle, anggota: gabung, host: masuk, sinari, karya: masuk ? karyaBy(handle) : [] };
  }, [live, masuk, pribadi, handle, gabung, catatan, mode]);

  /** Mengembalikan pesan galat, atau null bila berhasil. */
  const aksi = useCallback(
    async (a: Aksi): Promise<string | null> => {
      const now = Date.now();
      const tolak = alasanTolak(langit, a, { handle, host: aku.host, now });
      if (tolak) return tolak;
      const id = idAcak(a.aksi === "rasi-buka" ? "r" : "b");
      if (a.aksi !== "padam" && !gabung) {
        // Menulis di langit = bergabung ke Ruang. Server mencatatnya di transaksi yang sama.
        useSession.setState((s) => ({ joinedRooms: [...new Set([...s.joinedRooms, slug])] }));
      }
      if (!live) {
        useDemoLangit.getState().catat(slug, { a, id, now, handle });
        return null;
      }
      const sebelum = segar;
      const sinariLama = pribadi;
      versi.current++;
      setSegar(terapkan(langit, a, { handle, now }, id));
      if (a.aksi === "sinar") setPribadi((p) => p && { ...p, sinari: a.on ? [...p.sinari, a.bintang] : p.sinari.filter((x) => x !== a.bintang) });
      const r = await fetch(`/api/v1/langit/${slug}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(a), credentials: "same-origin" }).catch(() => null);
      versi.current++;
      if (r?.ok) {
        const l = (await r.json()) as Langit;
        setSegar(l);
        return null;
      }
      setSegar(sebelum);
      if (a.aksi === "sinar") setPribadi(sinariLama);
      if (r?.status === 401) useSession.setState({ user: null });
      const d = (await r?.json().catch(() => null)) as { error?: string } | null;
      if (r?.status === 409) void muat();
      return d?.error ?? "Koneksi terputus. Belum tersimpan.";
    },
    [langit, handle, aku.host, live, segar, pribadi, slug, gabung, muat],
  );

  return { langit, aku, aksi };
}
