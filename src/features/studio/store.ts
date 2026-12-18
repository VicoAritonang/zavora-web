"use client";

import { create } from "zustand";
import { useTodo } from "./todo";
import { sharedCycle, type BeatReply, type Peer, type PeerStatus, type RoomEvent, type RoomId, type ZoneId } from "@/lib/studio/protocol";

/**
 * State Studio Hours. Timer memakai waktu berakhir absolut, bukan hitung mundur
 * per detik, sehingga tetap tepat di tab yang di-throttle dan bisa dibagi antar
 * jendela: layar utama dan monitor kedua selalu menunjukkan angka yang sama.
 */

export const PRESETS = {
  "25": { focus: 25 * 60, rest: 5 * 60, label: "25 / 5" },
  "50": { focus: 50 * 60, rest: 10 * 60, label: "50 / 10" },
  "90": { focus: 90 * 60, rest: 20 * 60, label: "90 / 20" },
} as const;
export type PresetId = keyof typeof PRESETS;
export type Phase = "fokus" | "istirahat";
export type RunStatus = "siap" | "jalan" | "jeda";

interface Shared {
  mode: "sendiri" | "bersama";
  preset: PresetId;
  phase: Phase;
  status: RunStatus;
  endsAt: number | null;
  left: number;
  total: number;
  sesi: number;
  task: string;
  room: RoomId;
  /** Zona tempat avatar-mu berada, dan meja/kursi spesifik di zona itu (mis. meja diskusi). */
  zone: ZoneId;
  spot: string | null;
  ended: boolean;
}

interface StudioState extends Shared {
  serverOffset: number;
  peers: Peer[];
  events: RoomEvent[];
  online: boolean;
  start: () => void;
  pause: () => void;
  reset: () => void;
  finish: () => void;
  restart: () => void;
  setPreset: (p: PresetId) => void;
  setTask: (t: string) => void;
  setRoom: (r: RoomId) => void;
  setZone: (z: ZoneId, spot?: string | null) => void;
  joinShared: () => void;
  leaveShared: () => void;
  tick: () => void;
  receive: (r: BeatReply) => void;
}

const FOCUS = PRESETS["25"].focus;
const CHANNEL = "zavora-studio";

let channel: BroadcastChannel | null = null;
let applyingRemote = false;
export type StudioMessage =
  | { type: "shared"; state: Shared }
  | { type: "hello" }
  | { type: "room"; reply: BeatReply }
  | { type: "action"; wave?: string; say?: string };
const listeners = new Set<(m: StudioMessage) => void>();

export function postStudio(m: StudioMessage) {
  channel?.postMessage(m);
}

export function onStudioMessage(fn: (m: StudioMessage) => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

function pick(s: StudioState): Shared {
  const { mode, preset, phase, status, endsAt, left, total, sesi, task, room, zone, spot, ended } = s;
  return { mode, preset, phase, status, endsAt, left, total, sesi, task, room, zone, spot, ended };
}

const dayKey = () => new Date().toISOString().slice(0, 10);
function loadSesi() {
  try {
    const v = JSON.parse(localStorage.getItem("zavora-studio-day") ?? "null");
    return v?.day === dayKey() ? (v.sesi as number) : 0;
  } catch {
    return 0;
  }
}
function saveSesi(sesi: number) {
  try {
    localStorage.setItem("zavora-studio-day", JSON.stringify({ day: dayKey(), sesi }));
    // hari-hari dengan sesi tuntas (Kristal Fokus: hitungan beruntun); cukup 120 hari terakhir
    const days: string[] = JSON.parse(localStorage.getItem("zavora-studio-days") ?? "[]");
    if (!days.includes(dayKey())) localStorage.setItem("zavora-studio-days", JSON.stringify([...days, dayKey()].slice(-120)));
  } catch {}
}

export function chime() {
  try {
    const ctx = new AudioContext();
    [523.25, 783.99].forEach((f, i) => {
      const t = ctx.currentTime + i * 0.22;
      const o = ctx.createOscillator();
      o.frequency.value = f;
      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.14, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      o.connect(g).connect(ctx.destination);
      o.start(t);
      o.stop(t + 1.7);
    });
    window.setTimeout(() => void ctx.close(), 2400);
  } catch {}
}

/** Jendela pemegang kunci yang membunyikan lonceng, supaya dua layar tidak berbunyi dobel. */
export const leadership = { isLeader: false };

export const useStudio = create<StudioState>()((set, get) => {
  const share = () => {
    if (!applyingRemote) postStudio({ type: "shared", state: pick(get()) });
  };
  const apply = (patch: Partial<StudioState>) => {
    set(patch);
    share();
  };
  const preset = () => PRESETS[get().preset];

  const beginPhase = (phase: Phase, total: number) => apply({ phase, total, left: total, status: "jalan", endsAt: Date.now() + total * 1000 });

  const completePhase = () => {
    if (leadership.isLeader) chime();
    const s = get();
    if (s.phase === "fokus") {
      const sesi = s.sesi + 1;
      saveSesi(sesi);
      set({ sesi });
      // satu jendela saja yang mencatat sesi ke Daftar Sesi
      if (leadership.isLeader) useTodo.getState().credit();
      beginPhase("istirahat", preset().rest);
    } else apply({ phase: "fokus", total: preset().focus, left: preset().focus, status: "siap", endsAt: null });
  };

  return {
    mode: "sendiri",
    preset: "25",
    phase: "fokus",
    status: "siap",
    endsAt: null,
    left: FOCUS,
    total: FOCUS,
    sesi: 0,
    task: "",
    room: "meja-bersama",
    zone: "kerja",
    spot: null,
    ended: false,
    serverOffset: 0,
    peers: [],
    events: [],
    online: false,

    start: () => {
      const s = get();
      apply({ status: "jalan", endsAt: Date.now() + s.left * 1000 });
    },
    pause: () => {
      const s = get();
      if (s.mode === "bersama") return;
      apply({ status: "jeda", endsAt: null, left: s.endsAt ? Math.max(0, Math.ceil((s.endsAt - Date.now()) / 1000)) : s.left });
    },
    reset: () => {
      if (get().mode === "bersama") return;
      apply({ phase: "fokus", status: "siap", endsAt: null, left: preset().focus, total: preset().focus });
    },
    finish: () => apply({ status: "siap", endsAt: null, ended: true, mode: "sendiri" }),
    restart: () => apply({ ended: false, phase: "fokus", status: "siap", endsAt: null, left: preset().focus, total: preset().focus }),
    setPreset: (p) => apply({ preset: p, phase: "fokus", status: "siap", endsAt: null, left: PRESETS[p].focus, total: PRESETS[p].focus, mode: "sendiri" }),
    setTask: (task) => apply({ task }),
    setRoom: (room) => {
      if (room === get().room) return;
      apply({ room });
      set({ peers: [], events: [] });
    },
    setZone: (zone, spot = null) => {
      const s = get();
      if (zone === s.zone && spot === s.spot) return;
      apply({ zone, spot });
    },
    joinShared: () => {
      const c = sharedCycle(Date.now() + get().serverOffset);
      apply({ mode: "bersama", phase: c.phase, left: c.left, total: c.total, status: "jalan", endsAt: null });
    },
    leaveShared: () => apply({ mode: "sendiri", phase: "fokus", status: "siap", endsAt: null, left: preset().focus, total: preset().focus }),

    tick: () => {
      const s = get();
      if (s.mode === "bersama") {
        const c = sharedCycle(Date.now() + s.serverOffset);
        if (c.phase !== s.phase) {
          if (leadership.isLeader) chime();
          if (s.phase === "fokus") {
            const sesi = s.sesi + 1;
            saveSesi(sesi);
            set({ sesi });
            if (leadership.isLeader) useTodo.getState().credit();
          }
          set({ phase: c.phase, total: c.total, left: c.left });
        } else if (c.left !== s.left) set({ left: c.left });
        return;
      }
      if (s.status !== "jalan" || s.endsAt == null) return;
      const left = Math.max(0, Math.ceil((s.endsAt - Date.now()) / 1000));
      if (left <= 0) completePhase();
      else if (left !== s.left) set({ left });
    },

    receive: (r) => {
      const seen = new Set(get().events.map((e) => e.seq));
      const fresh = r.events.filter((e) => !seen.has(e.seq));
      set({
        peers: r.peers,
        serverOffset: r.now - Date.now(),
        online: true,
        events: fresh.length ? [...get().events, ...fresh].slice(-40) : get().events,
      });
    },
  };
});

/** Status yang dilihat orang lain di meja kita. */
export function peerStatusOf(s: Pick<Shared, "phase" | "status" | "mode">): PeerStatus {
  if (s.mode === "bersama") return s.phase;
  if (s.status === "jalan") return s.phase;
  return s.status === "jeda" ? "jeda" : "siap";
}

/** Sambungkan store ke BroadcastChannel. Mengembalikan fungsi lepas. */
export function connectStudioChannel() {
  useStudio.setState({ sesi: loadSesi() });
  if (typeof BroadcastChannel === "undefined") return () => {};
  channel = new BroadcastChannel(CHANNEL);
  channel.onmessage = (e: MessageEvent<StudioMessage>) => {
    const m = e.data;
    if (m.type === "shared") {
      applyingRemote = true;
      useStudio.setState(m.state);
      applyingRemote = false;
    } else if (m.type === "hello") {
      postStudio({ type: "shared", state: pick(useStudio.getState()) });
    }
    for (const l of listeners) l(m);
  };
  postStudio({ type: "hello" });
  return () => {
    channel?.close();
    channel = null;
  };
}
