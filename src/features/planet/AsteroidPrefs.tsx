"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { findRuang } from "@/lib/data/community";
import { seedGalaxies, seedPlanetsOfRuang } from "@/lib/galaksi/seed";
import { useSession } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";
import { useDemoPlanets, useHydrateDemoPlanets } from "./store";

interface Room {
  slug: string;
  name: string;
  visible: boolean;
  /** galaksi tempat Ruang ini punya planet */
  galaxies: string[];
}

export function Toggle({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors", on ? "bg-accent" : "bg-line-strong")}>
      <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform", on ? "translate-x-[22px]" : "translate-x-0.5")} />
    </button>
  );
}

/** Daftar Ruang yang diikuti + pilihan tampil sebagai asteroid di galaksi tempat Ruang itu berplanet. */
export function AsteroidPrefs() {
  useHydrateDemoPlanets();
  const live = useSession((s) => s.mode === "live");
  const joined = useSession((s) => s.joinedRooms);
  const hidden = useDemoPlanets((s) => s.hidden);
  const demoPlanets = useDemoPlanets((s) => s.planets);
  const setVisibleDemo = useDemoPlanets((s) => s.setVisible);
  const toast = useUI((s) => s.toast);
  const [remote, setRemote] = useState<Room[] | null>(null);

  useEffect(() => {
    if (!live) return;
    fetch("/api/v1/galaksi/asteroid", { credentials: "same-origin", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { rooms: [] }))
      .then((d: { rooms: Room[] }) => setRemote(d.rooms))
      .catch(() => setRemote([]));
  }, [live]);

  const galaxyName = (slug: string) => seedGalaxies.find((g) => g.slug === slug)?.name ?? slug;
  const rooms: Room[] = live
    ? (remote ?? [])
    : joined.flatMap((slug) => {
        const r = findRuang(slug);
        if (!r) return [];
        const gs = [...seedPlanetsOfRuang(slug).map((p) => p.galaxy), ...Object.values(demoPlanets).filter((p) => p.ruang === slug).map((p) => p.galaxy)];
        return [{ slug, name: r.name, visible: !hidden.includes(slug), galaxies: [...new Set(gs)].map(galaxyName) }];
      });

  const set = (slug: string, visible: boolean) => {
    if (!live) return setVisibleDemo(slug, visible);
    const prev = remote;
    setRemote((rs) => rs?.map((r) => (r.slug === slug ? { ...r, visible } : r)) ?? rs);
    fetch("/api/v1/galaksi/asteroid", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ ruang: slug, visible }), credentials: "same-origin" })
      .then((r) => {
        if (!r.ok) throw new Error();
      })
      .catch(() => {
        setRemote(prev);
        toast({ title: "Belum tersimpan", body: "Coba lagi sebentar." });
      });
  };

  if (live && !remote) return <p className="text-[13px] text-muted">Memuat…</p>;
  if (!rooms.length)
    return (
      <p className="text-[14px] text-muted">
        Kamu belum bergabung dengan Ruang mana pun. <Link href="/ruang" className="font-semibold text-accent">Cari Ruang →</Link>
      </p>
    );

  return (
    <ul className="divide-y divide-line overflow-hidden rounded-md border border-line">
      {rooms.map((r) => (
        <li key={r.slug} className="flex items-center gap-3 p-3.5">
          <div className="min-w-0 flex-1">
            <Link href={`/ruang/${r.slug}`} className="block truncate text-[14px] font-semibold hover:text-accent">{r.name}</Link>
            <p className="truncate text-[12px] text-muted">{r.galaxies.length ? `Planet di ${r.galaxies.join(", ")}` : "Belum punya planet: pilihanmu berlaku saat planetnya berdiri"}</p>
          </div>
          <span className="hidden text-[12px] text-muted sm:inline">{r.visible ? "Tampil" : "Tersembunyi"}</span>
          <Toggle on={r.visible} onChange={(v) => set(r.slug, v)} label={`Tampil sebagai asteroid di ${r.name}`} />
        </li>
      ))}
    </ul>
  );
}
