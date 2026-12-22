"use client";

import { useEffect, useMemo } from "react";
import { create } from "zustand";
import { normalizeSocial } from "@/lib/core/social";
import type { Karya, SocialPlatform } from "@/lib/core/types";
import { kreatorContoh } from "@/lib/data/creators";
import { karyaBy } from "@/lib/data/karya";
import type { HasilKartu, StatusKartu } from "@/lib/db/kartu";
import type { KartuData } from "@/lib/kartu/types";
import { buangPelacak } from "@/lib/kartu/alamat";
import { useSession } from "@/lib/stores/session";

/**
 * Kartu tautan di klien. Sumbernya tiga: data dari server (profil publik),
 * hasil tempel tautan di editor, dan kartu contoh untuk kreator showcase.
 */

export const kunciKlien = (platform: SocialPlatform, raw: string) => {
  const url = normalizeSocial(platform, raw);
  return `${platform}|${url ? buangPelacak(url) : raw}`;
};

export interface EntriKartu {
  status: StatusKartu | "memuat";
  kartu?: KartuData;
}

const useKartuStore = create<{ entri: Record<string, EntriKartu> }>(() => ({ entri: {} }));
const simpan = (k: string, e: EntriKartu) => useKartuStore.setState((s) => ({ entri: { ...s.entri, [k]: e } }));

/** Minta server mengambil data satu tautan; sekali per tautan selama halaman terbuka. */
export function mintaKartu(platform: SocialPlatform, url: string, ulang = false) {
  const k = kunciKlien(platform, url);
  const ada = useKartuStore.getState().entri[k];
  if (ada && (ada.status === "memuat" || !ulang)) return;
  simpan(k, { status: "memuat", kartu: ada?.kartu });
  fetch("/api/v1/kartu", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ platform, url }) })
    .then(async (r) => (r.ok ? ((await r.json()) as HasilKartu) : null))
    .then((h) => simpan(k, { status: h?.status ?? "gagal", kartu: h?.kartu }))
    .catch(() => simpan(k, { status: "gagal" }));
}

export const useEntriKartu = () => useKartuStore((s) => s.entri);

const CONTOH: Partial<Record<SocialPlatform, (list: Karya[]) => Karya[]>> = {
  spotify: (l) => l.filter((k) => k.audio),
  youtube: (l) => l.filter((k) => k.media?.img),
  instagram: (l) => l.filter((k) => k.media?.img),
  tiktok: (l) => l.filter((k) => k.media?.img),
};

/**
 * Kreator contoh tidak punya akun sungguhan di platform lain, jadi kartunya
 * diisi karya mereka di Zavora (ditandai "Contoh", menaut ke karyanya) dan
 * tidak memuat angka pengikut karangan.
 */
export function kartuContoh(handle: string, platform: SocialPlatform, url: string): KartuData | null {
  const c = kreatorContoh(handle);
  if (!c?.links?.[platform] || kunciKlien(platform, c.links[platform]) !== kunciKlien(platform, url)) return null;
  const semua = karyaBy(handle);
  const list = (CONTOH[platform]?.(semua) ?? []).slice(0, 6);
  const gambar = (k: Karya | undefined) => (k?.media?.img ? `/mock/${k.id}-480.webp` : undefined);
  return {
    platform,
    url,
    jenis: platform === "spotify" ? "artis" : "profil",
    nama: c.name,
    akun: platform === "spotify" ? undefined : `@${handle}`,
    bio: c.bio,
    gambar: gambar(semua.find((k) => k.media?.img)),
    item: list.map((k) => ({ judul: k.title, sub: k.sub, gambar: gambar(k), url: `/k/${k.id}`, durasi: k.audio?.durationSec })),
    contoh: true,
    diambil: "",
  };
}

/** Semua kartu satu profil, siap digambar. Yang belum ada diminta di belakang layar. */
export function useKartuProfil(handle: string, socials: [SocialPlatform, string][], server: KartuData[]): Record<string, EntriKartu> {
  const entri = useEntriKartu();
  const isOwn = useSession((s) => s.user?.handle === handle);
  const daftar = JSON.stringify(socials);
  const hasil = useMemo(() => {
    const out: Record<string, EntriKartu> = {};
    const dariServer = new Map(server.map((k) => [kunciKlien(k.platform, k.url), k]));
    for (const [p, url] of JSON.parse(daftar) as [SocialPlatform, string][]) {
      const k = kunciKlien(p, url);
      const s = dariServer.get(k);
      const contoh = s ? null : kartuContoh(handle, p, url);
      const e = entri[k];
      if (contoh) out[k] = { status: "ok", kartu: contoh };
      else if (e?.kartu || (e && !s)) out[k] = e;
      else if (s) out[k] = { status: "ok", kartu: s };
    }
    return out;
  }, [entri, server, daftar, handle]);

  useEffect(() => {
    const kurang = (JSON.parse(daftar) as [SocialPlatform, string][]).filter(([p, url]) => !hasil[kunciKlien(p, url)]);
    const tua = server.some((k) => Date.now() - Date.parse(k.diambil) > 3 * 86_400_000);
    if (!kurang.length && !tua) return;
    let batal = false;
    const t = window.setTimeout(async () => {
      if (isOwn) return kurang.forEach(([p, url]) => mintaKartu(p, url));
      // Pengunjung: server menyegarkan satu kartu per permintaan, dari daftar tautannya sendiri.
      for (let i = 0; i < 8 && !batal; i++) {
        const r = await fetch("/api/v1/kartu/segar", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ handle }) }).catch(() => null);
        if (!r?.ok) return;
        const { hasil: h, sisa } = (await r.json()) as { hasil?: HasilKartu; sisa: number };
        if (h && !batal) simpan(kunciKlien(h.platform, h.url), { status: h.status, kartu: h.kartu });
        if (!sisa) return;
      }
    }, 1200);
    return () => {
      batal = true;
      window.clearTimeout(t);
    };
    // sekali per profil: perubahan `hasil` tidak perlu memulai ulang antrean
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handle, daftar, isOwn]);

  return hasil;
}
