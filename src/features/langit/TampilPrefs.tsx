"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { findRuang } from "@/lib/data/community";
import { useSession } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";
import { useDemoLangit, useHydrateDemoLangit } from "./useLangit";

interface Room {
  slug: string;
  name: string;
  visible: boolean;
}

function Saklar({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={cn("relative h-6 w-11 shrink-0 rounded-full transition-colors", on ? "bg-accent" : "bg-line-strong")}>
      <span className={cn("absolute left-0 top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform", on ? "translate-x-[22px]" : "translate-x-0.5")} />
    </button>
  );
}

/** Per Ruang: apakah karyaku yang terbit di sana ikut menyala di langitnya. */
export function TampilPrefs() {
  useHydrateDemoLangit();
  const live = useSession((s) => s.mode === "live");
  const joined = useSession((s) => s.joinedRooms);
  const sembunyi = useDemoLangit((s) => s.sembunyi);
  const toast = useUI((s) => s.toast);
  const [remote, setRemote] = useState<Room[] | null>(null);

  useEffect(() => {
    if (!live) return;
    fetch("/api/v1/langit/tampil", { credentials: "same-origin", cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { rooms: [] }))
      .then((d: { rooms: Room[] }) => setRemote(d.rooms))
      .catch(() => setRemote([]));
  }, [live]);

  const rooms: Room[] = live ? (remote ?? []) : joined.flatMap((slug) => (findRuang(slug) ? [{ slug, name: findRuang(slug)!.name, visible: !sembunyi.includes(slug) }] : []));
  const set = (slug: string, visible: boolean) => {
    if (!live) return useDemoLangit.getState().tampil(slug, visible);
    const prev = remote;
    setRemote((rs) => rs?.map((r) => (r.slug === slug ? { ...r, visible } : r)) ?? rs);
    fetch("/api/v1/langit/tampil", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ ruang: slug, visible }), credentials: "same-origin" })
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
        Kamu belum bergabung dengan Ruang mana pun. <Link href="/ruang" className="font-semibold text-accent">Cari Ruang</Link>
      </p>
    );
  return (
    <ul className="divide-y divide-line overflow-hidden rounded-md border border-line">
      {rooms.map((r) => (
        <li key={r.slug} className="flex items-center gap-3 p-3.5">
          <Link href={`/galaksi/${r.slug}`} className="min-w-0 flex-1 truncate text-[14px] font-semibold hover:text-accent">{r.name}</Link>
          <span className="hidden text-[13px] text-muted sm:inline">{r.visible ? "Menyala" : "Tidak tampil"}</span>
          <Saklar on={r.visible} onChange={(v) => set(r.slug, v)} label={`Karyaku menyala di langit ${r.name}`} />
        </li>
      ))}
    </ul>
  );
}
