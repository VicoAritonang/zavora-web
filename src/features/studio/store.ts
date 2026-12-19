"use client";

import { create } from "zustand";
import { useTodo } from "./todo";
import { jadwalTempat, RUMAH_AWAL, timerRumah, type BeatReply, type Peer, type RoomEvent, type RoomId, type RumahTimer, type TempatId, type TimerCmd, type ZoneId, type AturCmd } from "@/lib/studio/protocol";

/**
 * State Studio Hours. Tidak ada hitung mundur per detik yang bisa melenceng:
 * fase selalu dihitung dari jam (server) dan sebuah jangkar.
 *  - Tempat umum: jangkarnya jam dinding, jadwal ditentukan tempat (bukan pengguna).
 *  - Rumah: jangkarnya timer milik rumah yang dikirim Durable Object, diatur tuan rumah.
 * State dibagi ke jendela lain (monitor kedua, Saku) lewat BroadcastChannel.
 */

export type Phase = "fokus" | "istirahat";
export type RunStatus = "siap" | "jalan" | "jeda";
export type Mode = "tempat" | "rumah";

export interface RumahSesi {
  kode: string;
  nama: string;
  pemilik: { handle: string; name: string };
  kunci: boolean;
  tiket: string;
  aku: { handle: string; name: string };
}

interface Shared {
  mode: Mode;
  /** tempat umum terakhir yang dipilih; dipakai lagi saat kembali dari rumah */
  tempat: TempatId;
  room: RoomId;
  phase: Phase;
  status: RunStatus;
  left: number;
  total: number;
  sesi: number;
  task: string;
  /** meja di rumah (belajar/kerja); "umum" di tempat umum */
  zone: ZoneId;
  ended: boolean;
  /** timer rumah terakhir yang diketahui (dibagi ke monitor kedua) */
  timer: RumahTimer;
  serverOffset: number;
  /** halaman Studio Hours sedang terbuka di jendela ini (Saku hanya menampilkan timer bila ada yang hadir) */
  hadir: boolean;
}

interface StudioState extends Shared {
  peers: Peer[];
  events: RoomEvent[];
  online: boolean;
  rumah: BeatReply["rumah"] | null;
  sesiRumah: RumahSesi | null;
  finish: () => void;
  restart: () => void;
  setTask: (t: string) => void;
  setTempat: (t: TempatId) => void;
  masukRumah: (s: RumahSesi) => void;
  keluarRumah: () => void;
  setZone: (z: ZoneId) => void;
  tick: () => void;
  receive: (r: BeatReply) => void;
}

const CHANNEL = "zavora-studio";

let channel: BroadcastChannel | null = null;
let applyingRemote = false;
export type StudioMessage =
  | { type: "shared"; state: Shared }
  | { type: "hello" }
  | { type: "pergi" }
  | { type: "room"; reply: BeatReply }
  | { type: "action"; action: Aksi };

/** Semua yang bisa dikirim ke ruang selain detak biasa. */
export interface Aksi {
  wave?: string;
  say?: string;
  timer?: TimerCmd;
  atur?: AturCmd;
  terima?: string;
  tolak?: string;
}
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
  const { mode, tempat, room, phase, status, left, total, sesi, task, zone, ended, timer, serverOffset, hadir } = s;
  return { mode, tempat, room, phase, status, left, total, sesi, task, zone, ended, timer, serverOffset, hadir };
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
const TEMPAT_KEY = "zavora-studio-tempat";
const MEJA_KEY = "zavora-studio-meja";
function mejaTersimpan(): ZoneId {
  try {
    return localStorage.getItem(MEJA_KEY) === "kerja" ? "kerja" : "belajar";
  } catch {
    return "belajar";
  }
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

/**
 * Sudahkah fase di store diselaraskan dengan jadwal? Detak pertama setelah
 * halaman dibuka hanya menyelaraskan: kalau tempat sedang istirahat saat kamu
 * datang, itu bukan sesi fokus yang kamu tuntaskan.
 */
let selaras = false;

/** Jendela pemegang kunci yang membunyikan lonceng, supaya dua layar tidak berbunyi dobel. */
export const leadership = { isLeader: false };

/** Fase saat ini dari state (tanpa efek samping): dipakai tick, Saku, dan monitor. */
export function fasePada(s: Pick<Shared, "mode" | "tempat" | "timer" | "serverOffset">, now: number) {
  const t = now + s.serverOffset;
  if (s.mode === "tempat") return { status: "jalan" as RunStatus, ...jadwalTempat(s.tempat, t) };
  return timerRumah(s.timer, t);
}

export const useStudio = create<StudioState>()((set, get) => {
  const share = () => {
    if (!applyingRemote) postStudio({ type: "shared", state: pick(get()) });
  };
  const apply = (patch: Partial<StudioState>) => {
    set(patch);
    share();
  };
  /** Selaraskan fase dengan jangkar sekarang tanpa menghitung sesi (dipakai saat pindah ruang). */
  const sync = () => {
    selaras = true;
    const f = fasePada(get(), Date.now());
    set({ phase: f.phase, left: f.left, total: f.total, status: f.status });
  };

  return {
    mode: "tempat",
    tempat: "perpustakaan",
    room: "perpustakaan",
    phase: "fokus",
    status: "jalan",
    left: 50 * 60,
    total: 50 * 60,
    sesi: 0,
    task: "",
    zone: "umum",
    ended: false,
    timer: RUMAH_AWAL.timer,
    serverOffset: 0,
    hadir: false,
    peers: [],
    events: [],
    online: false,
    rumah: null,
    sesiRumah: null,

    finish: () => apply({ ended: true }),
    restart: () => apply({ ended: false }),
    setTask: (task) => apply({ task }),
    setTempat: (tempat) => {
      try {
        localStorage.setItem(TEMPAT_KEY, tempat);
      } catch {}
      if (get().mode === "tempat" && get().room === tempat) return;
      set({ mode: "tempat", tempat, room: tempat, zone: "umum", peers: [], events: [], rumah: null, sesiRumah: null, ended: false });
      sync();
      share();
    },
    masukRumah: (s) => {
      const room = `rumah-${s.kode}` as RoomId;
      const same = get().room === room;
      set({ mode: "rumah", room, sesiRumah: s, zone: get().zone === "umum" ? mejaTersimpan() : get().zone, ended: false, ...(same ? {} : { peers: [], events: [], rumah: null, timer: RUMAH_AWAL.timer }) });
      sync();
      share();
    },
    keluarRumah: () => get().setTempat(get().tempat),
    setZone: (zone) => {
      if (zone === get().zone) return;
      try {
        if (zone !== "umum") localStorage.setItem(MEJA_KEY, zone);
      } catch {}
      apply({ zone });
    },

    tick: () => {
      if (!selaras) return sync();
      const s = get();
      const f = fasePada(s, Date.now());
      if (f.phase !== s.phase && f.status === "jalan" && s.status === "jalan") {
        if (leadership.isLeader) chime();
        // Satu sesi fokus tuntas = satu kristal. Hanya jendela pemimpin yang mencatat ke Daftar Sesi.
        if (s.phase === "fokus") {
          const sesi = s.sesi + 1;
          saveSesi(sesi);
          set({ sesi });
          if (leadership.isLeader) useTodo.getState().credit();
        }
      }
      if (f.phase !== s.phase || f.left !== s.left || f.status !== s.status || f.total !== s.total) set({ phase: f.phase, left: f.left, total: f.total, status: f.status });
    },

    receive: (r) => {
      const seen = new Set(get().events.map((e) => e.seq));
      const fresh = r.events.filter((e) => !seen.has(e.seq));
      const timer = r.rumah?.timer;
      const timerBerubah = !!timer && JSON.stringify(timer) !== JSON.stringify(get().timer);
      set({
        peers: r.peers,
        serverOffset: r.now - Date.now(),
        online: true,
        rumah: r.rumah ?? null,
        events: fresh.length ? [...get().events, ...fresh].slice(-120) : get().events,
        ...(timerBerubah && { timer }),
      });
      if (timerBerubah) {
        // Perintah timer (mulai/jeda/atur) bukan akhir fase: jangan hitung sebagai sesi tuntas.
        sync();
        share();
      }
    },
  };
});

/** Status yang dilihat orang lain di meja kita. */
export function peerStatusOf(s: Pick<Shared, "phase" | "status">) {
  if (s.status === "jalan") return s.phase;
  return s.status === "jeda" ? ("jeda" as const) : ("siap" as const);
}

/** Kabari jendela lain bahwa Studio Hours di jendela ini ditutup (Saku berhenti menampilkan timernya). */
export function umumkanPergi() {
  postStudio({ type: "pergi" });
}

/** Tempat terakhir yang dipilih di peramban ini. */
export function tempatTersimpan(): TempatId | null {
  try {
    const v = localStorage.getItem(TEMPAT_KEY);
    return v === "perpustakaan" || v === "kafe" || v === "taman" || v === "kereta" ? v : null;
  } catch {
    return null;
  }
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
      selaras = true;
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
