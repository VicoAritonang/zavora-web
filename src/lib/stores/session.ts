"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { DEMO_HANDLE, DEMO_NAME } from "@/lib/data/creators";
import type { Craft, KaryaFormat, SocialLinks } from "@/lib/core/types";

/**
 * Sesi pengguna.
 *
 * Mode "live" (Google/email + Neon): sesi sungguhan di cookie httpOnly,
 * store ini adalah cermin optimistis. Setiap aksi langsung tampil, lalu
 * dikirim ke server di latar belakang (lihat `push`). Saat aplikasi dibuka,
 * AuthSync mengisi ulang store dari /api/auth/me.
 *
 * Mode "demo" (tanpa kredensial, dan selalu di tes E2E): semua cara masuk
 * menjadi akun Zavora Demo dan state hanya di localStorage.
 */

export type AuthMode = "unknown" | "demo" | "live";

export type Intent =
  | { type: "apresiasi"; karyaId: string; to: string }
  | { type: "komentar"; karyaId: string; to: string; body: string }
  | { type: "ikuti"; handle: string; to: string }
  | { type: "gabung-ruang"; slug: string; name: string }
  | { type: "lamar-crew"; crew: string; crewTitle: string; role: string }
  | { type: "ikut-jam"; slug: string; label: string }
  | { type: "simpan-rak"; karyaId: string; title: string }
  | { type: "aku-juga-mau"; id: string; title: string }
  | { type: "kritik"; karyaId: string; to: string }
  | { type: "buku-tamu"; handle: string; to: string; body: string }
  | { type: "kirim-kartu"; crew: string; crewTitle: string; role: string }
  | { type: "buka-crew"; title: string }
  | { type: "tiru-tata"; handle: string; to: string }
  | { type: "beli-barang"; id: string; nama: string }
  | { type: "buka-rumah"; kode: string | null; to: string }
  | { type: "langit"; ruang: string; name: string; niat: "bintang" | "sinar" | "rasi" };

export interface User {
  handle: string;
  name: string;
  email?: string | null;
  avatar?: string | null;
  /** sudah melewati /kenalan (akun sungguhan) */
  onboarded?: boolean;
  role: "kreator" | "penikmat" | "keduanya" | "mulai";
  crafts: Craft[];
  goals: string[];
  rooms: string[];
  joinedAt: number;
}

export interface MyComment {
  body: string;
  at: number;
}

export interface MyPost {
  id: string;
  title: string;
  format: KaryaFormat;
  craft: Craft;
  /** gambar mini; karya non-gambar memakai palet */
  thumb: string | null;
  palette: string[];
  at: number;
}

/** Bentuk jawaban /api/auth/me. */
export interface ServerMe {
  mode: "demo" | "live";
  /** otp: login nomor HP aktif · directUpload: unggah langsung ke S3 (pipeline Lambda) */
  providers: { google: boolean; email: boolean; emailDelivery: boolean; otp?: boolean; directUpload?: boolean };
  user: (Omit<User, "joinedAt" | "rooms"> & { city: string | null; bio: string; hue: number; links: SocialLinks; createdAt: string; onboarded: boolean }) | null;
  state?: { appreciated: string[]; rak: string[]; following: string[]; joinedRooms: string[]; jams: string[]; meToo: string[] };
}

interface SessionState {
  mode: AuthMode;
  providers: ServerMe["providers"];
  hydrate: (me: ServerMe) => void;
  user: User | null;
  pendingIntent: Intent | null;
  appreciated: string[];
  following: string[];
  joinedRooms: string[];
  rak: string[];
  meToo: string[];
  jams: string[];
  applications: { crew: string; role: string; at: number }[];
  firstSteps: Record<string, boolean>;
  guestCrafts: Craft[];
  socialLinks: SocialLinks;
  setSocialLinks: (links: SocialLinks) => void;
  comments: Record<string, MyComment[]>;
  addComment: (karyaId: string, body: string) => void;
  posts: MyPost[];
  addPost: (post: MyPost) => void;
  signIn: () => void;
  signOut: () => void;
  completeOnboarding: (u: Omit<User, "joinedAt" | "handle" | "name"> & { name?: string }) => void;
  setPendingIntent: (i: Intent | null) => void;
  toggle: (key: "appreciated" | "following" | "joinedRooms" | "rak" | "meToo" | "jams", id: string, on?: boolean) => void;
  apply: (crew: string, role: string) => void;
  completeStep: (id: string) => void;
  setGuestCrafts: (c: Craft[]) => void;
}

const MAX_POSTS = 6;
const DEMO_ROOM = "ilustrasi-karakter";

type ListKey = "appreciated" | "following" | "joinedRooms" | "rak" | "meToo" | "jams";
const ACTION: Record<ListKey, string> = {
  appreciated: "apresiasi",
  following: "ikuti",
  joinedRooms: "gabung-ruang",
  rak: "simpan-rak",
  meToo: "aku-juga-mau",
  jams: "ikut-jam",
};

/**
 * Kirim perubahan ke server di latar belakang (hanya mode live).
 * UI sudah berubah lebih dulu; bila server menolak, `undo` mengembalikannya.
 */
export function push(path: string, body: unknown, undo?: () => void, method = "POST") {
  if (useSession.getState().mode !== "live") return;
  fetch(path, { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body), credentials: "same-origin" })
    .then(async (r) => {
      if (r.ok) return;
      undo?.();
      // Sesi habis di server: kosongkan cermin lokal supaya soft-gate muncul lagi.
      if (r.status === 401) useSession.setState({ user: null });
      const { error } = (await r.json().catch(() => ({}))) as { error?: string };
      window.dispatchEvent(new CustomEvent("zavora:sync-error", { detail: error ?? "Gagal menyimpan. Coba lagi." }));
    })
    .catch(() => {
      undo?.();
      window.dispatchEvent(new CustomEvent("zavora:sync-error", { detail: "Koneksi terputus. Perubahan belum tersimpan." }));
    });
}

export const useSession = create<SessionState>()(
  persist(
    (set, get) => ({
      mode: "unknown",
      providers: { google: false, email: false, emailDelivery: false },
      hydrate: (me) =>
        set((s) => {
          if (me.mode !== "live") return { mode: me.mode, providers: me.providers };
          if (!me.user) return { mode: "live", providers: me.providers, user: null };
          const u = me.user;
          const st = me.state;
          return {
            mode: "live",
            providers: me.providers,
            user: {
              handle: u.handle,
              name: u.name,
              email: u.email,
              avatar: u.avatar,
              role: u.role,
              crafts: u.crafts,
              goals: u.goals,
              rooms: st?.joinedRooms ?? s.user?.rooms ?? [],
              joinedAt: new Date(u.createdAt).getTime(),
              onboarded: u.onboarded,
            },
            socialLinks: u.links ?? {},
            ...(st ?? {}),
          };
        }),
      user: null,
      pendingIntent: null,
      appreciated: [],
      following: [],
      joinedRooms: [],
      rak: [],
      meToo: [],
      jams: [],
      applications: [],
      firstSteps: {},
      guestCrafts: [],
      socialLinks: {},
      setSocialLinks: (socialLinks) => {
        const prev = get().socialLinks;
        set({ socialLinks });
        push("/api/auth/me", { links: Object.fromEntries(Object.entries(socialLinks).filter(([, v]) => v)) }, () => set({ socialLinks: prev }), "PATCH");
      },
      comments: {},
      addComment: (karyaId, body) => {
        const at = Date.now();
        set((s) => ({ comments: { ...s.comments, [karyaId]: [...(s.comments[karyaId] ?? []), { body, at }] } }));
        push(`/api/v1/karya/${encodeURIComponent(karyaId)}/comments`, { body }, () =>
          set((s) => ({ comments: { ...s.comments, [karyaId]: (s.comments[karyaId] ?? []).filter((c) => c.at !== at) } })),
        );
      },
      posts: [],
      addPost: (post) => set((s) => ({ posts: [post, ...s.posts].slice(0, MAX_POSTS) })),
      signIn: () => {
        // Akun sungguhan: ke Google, lalu kembali ke halaman ini.
        if (get().mode === "live") {
          const next = window.location.pathname === "/" ? "/beranda" : window.location.pathname + window.location.search;
          // Navigasi penuh ke route handler OAuth (bukan halaman Next).
          // eslint-disable-next-line @next/next/no-location-assign-relative-destination
          window.location.assign(`/api/auth/google?next=${encodeURIComponent(next)}`);
          return;
        }
        set((s) =>
          s.user
            ? s
            : {
                user: {
                  handle: DEMO_HANDLE,
                  name: DEMO_NAME,
                  role: "keduanya",
                  crafts: s.guestCrafts.length ? s.guestCrafts : ["ilustrasi"],
                  goals: ["Pamer & dapat feedback"],
                  rooms: [DEMO_ROOM],
                  joinedAt: Date.now(),
                },
                joinedRooms: Array.from(new Set([...s.joinedRooms, DEMO_ROOM])),
              },
        );
      },
      signOut: () => {
        if (get().mode === "live") fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }).catch(() => {});
        set({ user: null, appreciated: [], following: [], joinedRooms: [], rak: [], meToo: [], jams: [], applications: [], firstSteps: {}, socialLinks: {}, comments: {}, posts: [] });
      },
      completeOnboarding: (u) => {
        const live = get().mode === "live" && !!get().user;
        set((s) => ({
          user: {
            ...s.user,
            handle: live ? s.user!.handle : DEMO_HANDLE,
            name: live ? u.name?.trim() || s.user!.name : DEMO_NAME,
            role: u.role,
            crafts: u.crafts,
            goals: u.goals,
            rooms: u.rooms,
            joinedAt: s.user?.joinedAt ?? Date.now(),
            onboarded: true,
          },
          joinedRooms: Array.from(new Set([...s.joinedRooms, ...u.rooms])),
        }));
        if (live) push("/api/auth/me", { name: u.name?.trim() || undefined, role: u.role, crafts: u.crafts, goals: u.goals, rooms: u.rooms, onboarded: true }, undefined, "PATCH");
      },
      setPendingIntent: (i) => set({ pendingIntent: i }),
      toggle: (key, id, on) => {
        const list = get()[key];
        const has = list.includes(id);
        const want = on ?? !has;
        if (want === has) return;
        set({ [key]: want ? [...list, id] : list.filter((x) => x !== id) } as Partial<SessionState>);
        // mengikuti Trend mengganti suasana seluruh aplikasi (features/trends/dunia)
        if (key === "jams" && typeof window !== "undefined") window.dispatchEvent(new CustomEvent("zavora:trend", { detail: { slug: id, on: want } }));
        push("/api/v1/actions", { type: ACTION[key], id, on: want }, () => set({ [key]: list } as Partial<SessionState>));
      },
      apply: (crew, role) => set((s) => ({ applications: [...s.applications.filter((a) => !(a.crew === crew && a.role === role)), { crew, role, at: Date.now() }] })),
      completeStep: (id) => set((s) => ({ firstSteps: { ...s.firstSteps, [id]: true } })),
      setGuestCrafts: (c) => set({ guestCrafts: c }),
    }),
    {
      name: "zavora-session",
      storage: createJSONStorage(() => localStorage),
      version: 2,
      // Mode & penyedia selalu ditanyakan ulang ke server, tidak disimpan.
      partialize: (s) => {
        const rest: Partial<SessionState> = { ...s };
        delete rest.mode;
        delete rest.providers;
        delete rest.hydrate;
        return rest;
      },
      // Sesi lama dari sebelum akun demo ikut menjadi akun demo.
      migrate: (old) => {
        const s = old as SessionState;
        return (s.user ? { ...s, user: { ...s.user, handle: DEMO_HANDLE, name: DEMO_NAME } } : s) as SessionState;
      },
    },
  ),
);

/** Handle akun yang sedang masuk (akun demo bila belum ada akun sungguhan). */
export const useMyHandle = () => useSession((s) => s.user?.handle ?? DEMO_HANDLE);
export const myHandle = () => useSession.getState().user?.handle ?? DEMO_HANDLE;
