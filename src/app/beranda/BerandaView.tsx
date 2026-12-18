"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight } from "lucide-react";
import { Feed } from "@/components/feed/Feed";
import { Segmented } from "@/components/ui/Segmented";
import { Avatar } from "@/components/ui/primitives";
import { composeFeed } from "@/lib/core/feed";
import type { Creator, FeedItem, Karya } from "@/lib/core/types";
import { RegisterData } from "@/components/global/RegisterData";
import { useSession } from "@/lib/stores/session";
import { findRuang } from "@/lib/data/community";
import { SakuStrip } from "@/features/saku/Saku";

type Tab = "untukmu" | "mengikuti" | "ruangku";

export function BerandaView({ fresh = [], owners = [] }: { fresh?: Karya[]; owners?: Creator[] }) {
  const user = useSession((s) => s.user);
  const crafts = useSession((s) => s.user?.crafts ?? s.guestCrafts);
  const joined = useSession((s) => s.joinedRooms);
  const [tab, setTab] = useState<Tab>("untukmu");

  const items = useMemo<FeedItem[]>(() => {
    const all = [...composeFeed(crafts)];
    // Unggahan terbaru dari komunitas (database) masuk setelah pembuka.
    if (fresh.length) all.splice(1, 0, ...fresh.slice(0, 8).map((k): FeedItem => ({ kind: k.isFirst ? "tunas" : "karya", karya: k })));
    if (tab === "mengikuti") {
      const follow = all.filter((it) => (it.kind === "karya" || it.kind === "tunas") && it.karya.hoursAgo < 40).sort((a, b) => ((a as { karya: { hoursAgo: number } }).karya.hoursAgo - (b as { karya: { hoursAgo: number } }).karya.hoursAgo));
      return [...follow, { kind: "penutup" }];
    }
    if (tab === "ruangku") {
      const rooms = joined.length ? joined : ["ilustrasi-karakter", "lofi-jogja"];
      const inRooms = all.filter((it) => (it.kind === "karya" || it.kind === "tunas" || it.kind === "jejak") && it.karya.ruang && rooms.includes(it.karya.ruang));
      return [...inRooms, { kind: "penutup" }];
    }
    return all;
  }, [crafts, tab, joined, fresh]);

  const firstRoom = user?.rooms[0] ? findRuang(user.rooms[0]) : findRuang("ilustrasi-karakter");

  return (
    <div className="mx-auto max-w-[680px]">
      {fresh.length > 0 && <RegisterData karya={fresh} creators={owners} />}
      <div className="sticky top-16 z-30 -mx-4 mb-4 px-4 py-3 sm:-mx-6 sm:px-6">
        <Segmented
          label="Sumber beranda"
          value={tab}
          onChange={setTab}
          options={[
            { value: "untukmu", label: "Untukmu" },
            { value: "mengikuti", label: "Mengikuti" },
            { value: "ruangku", label: "Ruangku" },
          ]}
        />
      </div>

      <SakuStrip className="mb-4 xl:hidden" />

      {user ? (
        <Link href={`/ruang/${firstRoom?.slug}`} className="group mb-5 flex items-center gap-4 rounded-lg border border-accent/25 bg-tint/60 p-4">
          <span className="relative">
            <Avatar handle={firstRoom?.hosts[0] ?? "nadia"} size={44} />
            <span className="absolute -bottom-1 -right-1 rounded-full bg-surface px-1 text-[11px]">👋</span>
          </span>
          <span className="min-w-0 flex-1">
            <span className="eyebrow block text-accent">Prioritas</span>
            <span className="mt-0.5 block text-[14px] font-semibold">
              Selamat datang, {user.name}. Host {firstRoom?.name} sudah menyapamu di thread Sambutan.
            </span>
          </span>
          <ArrowRight className="h-5 w-5 shrink-0 text-accent transition-transform group-hover:translate-x-0.5" />
        </Link>
      ) : (
        <div className="mb-5 rounded-lg border border-line bg-surface p-4 text-[14px] text-muted">
          Kamu menjelajah sebagai tamu. Feed ini disusun dari craft yang kamu pilih di landing. <b className="text-ink">Tidak ada yang hilang saat kamu gabung nanti.</b>
        </div>
      )}

      <Feed key={tab} items={items} />
    </div>
  );
}
