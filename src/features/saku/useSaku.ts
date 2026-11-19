"use client";

import { useEffect, useMemo, useState } from "react";
import { cardKey, stageOf, useHydrateRekrut, useRekrut, type CardStage } from "@/features/rekrut/store";
import { PRESETS, useStudio, type StudioMessage } from "@/features/studio/store";
import { sharedCycle } from "@/lib/studio/protocol";
import { crews, findRuang, jams, ruang } from "@/lib/data/community";
import { DEMO_HANDLE } from "@/lib/data/creators";
import type { Crew, Jam, Ruang } from "@/lib/core/types";
import { useSession } from "@/lib/stores/session";

/**
 * Isi Saku: semua yang sedang kamu ikuti, dirangkum jadi kartu.
 * Ruang yang kamu masuki, Crew yang kamu pimpin/ikuti/lamar, Trend bulan ini,
 * dan Studio Hours (timer yang berjalan + Daftar Sesi).
 */

export type CrewRole = "ketua" | "anggota" | "pelamar" | "pengikut";

export type SakuItem =
  | { kind: "studio"; id: "studio" }
  | { kind: "trend"; id: string; jam: Jam; joined: boolean }
  | { kind: "crew"; id: string; crew: Crew; role: CrewRole; stage?: CardStage; pending: number; seat?: string }
  | { kind: "ruang"; id: string; ruang: Ruang; sample: boolean };

export type SakuFilter = "semua" | "ruang" | "crew" | "waktu";
export const inFilter = (it: SakuItem, f: SakuFilter) => f === "semua" || (f === "waktu" ? it.kind === "studio" || it.kind === "trend" : it.kind === f);

/** Jam lokal yang berdetak; null di server dan render pertama. */
export function useNow(ms: number) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const first = window.setTimeout(() => setNow(Date.now()), 0);
    const t = window.setInterval(() => setNow(Date.now()), ms);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(t);
    };
  }, [ms]);
  return now;
}

export function useSakuItems(now: number | null): SakuItem[] {
  useHydrateRekrut();
  const user = useSession((s) => s.user);
  const joined = useSession((s) => s.joinedRooms);
  const following = useSession((s) => s.following);
  const jamsJoined = useSession((s) => s.jams);
  const apps = useSession((s) => s.applications);
  const sent = useRekrut((s) => s.sent);
  const decisions = useRekrut((s) => s.decisions);
  const mine = useRekrut((s) => s.mine);

  return useMemo(() => {
    const out: SakuItem[] = [{ kind: "studio", id: "studio" }];
    const jam = jams.find((j) => j.status === "berlangsung") ?? jams[0];
    out.push({ kind: "trend", id: jam.slug, jam, joined: jamsJoined.includes(jam.slug) });

    if (user) {
      const seen = new Set<string>();
      const pushCrew = (crew: Crew, role: CrewRole, extra: Partial<Extract<SakuItem, { kind: "crew" }>> = {}) => {
        if (seen.has(crew.slug)) return;
        seen.add(crew.slug);
        const d = decisions[crew.slug] ?? {};
        const pending = (crew.applicants ?? []).filter((a) => !d[a.handle]).length;
        out.push({ kind: "crew", id: `crew-${crew.slug}`, crew, role, pending, ...extra });
      };
      for (const c of mine) pushCrew(c, "ketua");
      for (const c of crews) {
        if (c.owner === DEMO_HANDLE) pushCrew(c, "ketua");
        else if (c.roles.some((r) => r.filledBy === DEMO_HANDLE)) pushCrew(c, "anggota");
      }
      // kartu yang kamu kirim: urut dari yang paling baru
      for (const card of Object.values(sent).sort((a, b) => b.at - a.at)) {
        const c = crews.find((x) => x.slug === card.crew);
        if (!c) continue;
        const stage = now ? stageOf(card, now) : "meja";
        pushCrew(c, stage === "diterima" ? "anggota" : "pelamar", { stage, seat: card.role });
      }
      for (const a of apps) {
        const c = crews.find((x) => x.slug === a.crew);
        if (c && !sent[cardKey(a.crew, a.role)]) pushCrew(c, "pelamar", { seat: a.role });
      }
      for (const f of following.filter((x) => x.startsWith("crew:"))) {
        const c = crews.find((x) => x.slug === f.slice(5));
        if (c) pushCrew(c, "pengikut");
      }
    }

    const rooms = user && joined.length ? joined.map((s) => findRuang(s)).filter((r): r is Ruang => !!r) : ruang.slice(0, 2);
    for (const r of rooms) out.push({ kind: "ruang", id: `ruang-${r.slug}`, ruang: r, sample: !user || !joined.length });
    return out;
  }, [user, joined, following, jamsJoined, apps, sent, decisions, mine, now]);
}

export interface Pulse {
  running: boolean;
  phase: "fokus" | "istirahat";
  left: number;
  total: number;
  task: string;
  shared: boolean;
  /** timer berjalan di tab lain */
  elsewhere: boolean;
}

/**
 * Detak Studio Hours untuk ditampilkan di luar Studio: dari store di tab ini
 * (bila kamu baru saja pindah halaman) atau dari tab Studio yang lain lewat
 * BroadcastChannel. Hanya mendengar, tidak pernah mengubah timer.
 */
export function useStudioPulse(now: number | null): Pulse | null {
  const local = useStudio((s) => s);
  const [remote, setRemote] = useState<Extract<StudioMessage, { type: "shared" }>["state"] | null>(null);
  useEffect(() => {
    if (typeof BroadcastChannel === "undefined") return;
    const ch = new BroadcastChannel("zavora-studio");
    ch.onmessage = (e: MessageEvent<StudioMessage>) => {
      if (e.data.type === "shared") setRemote(e.data.state);
    };
    ch.postMessage({ type: "hello" } satisfies StudioMessage);
    return () => ch.close();
  }, []);
  if (now == null) return null;
  const localRunning = local.status === "jalan" || local.mode === "bersama";
  const s = remote && (remote.status === "jalan" || remote.mode === "bersama") ? remote : localRunning ? local : null;
  if (!s) return null;
  if (s.mode === "bersama") {
    const c = sharedCycle(now + local.serverOffset);
    return { running: true, phase: c.phase, left: c.left, total: c.total, task: s.task, shared: true, elsewhere: s === remote };
  }
  const left = s.status === "jalan" && s.endsAt ? Math.max(0, Math.ceil((s.endsAt - now) / 1000)) : s.left;
  return { running: s.status === "jalan", phase: s.phase, left, total: s.total || PRESETS[s.preset].focus, task: s.task, shared: false, elsewhere: s === remote };
}
