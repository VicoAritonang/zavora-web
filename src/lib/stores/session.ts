"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { DEMO_HANDLE, DEMO_NAME } from "@/lib/data/creators";
import type { Craft, KaryaFormat, SocialLinks } from "@/lib/core/types";

/**
 * Sesi showcase. Di produksi: Supabase Auth (Google + magic link) dengan
 * cookie httpOnly. Antarmuka store sengaja sama dengan versi produksi agar
 * komponen tidak perlu berubah saat backend dipasang.
 */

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
  | { type: "buka-crew"; title: string };

export interface User {
  handle: string;
  name: string;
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

interface SessionState {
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

export const useSession = create<SessionState>()(
  persist(
    (set) => ({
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
      setSocialLinks: (socialLinks) => set({ socialLinks }),
      comments: {},
      addComment: (karyaId, body) => set((s) => ({ comments: { ...s.comments, [karyaId]: [...(s.comments[karyaId] ?? []), { body, at: Date.now() }] } })),
      posts: [],
      addPost: (post) => set((s) => ({ posts: [post, ...s.posts].slice(0, MAX_POSTS) })),
      signIn: () =>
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
        ),
      signOut: () =>
        set({ user: null, appreciated: [], following: [], joinedRooms: [], rak: [], meToo: [], jams: [], applications: [], firstSteps: {}, socialLinks: {}, comments: {}, posts: [] }),
      completeOnboarding: (u) =>
        set((s) => ({
          user: {
            handle: DEMO_HANDLE,
            name: DEMO_NAME,
            role: u.role,
            crafts: u.crafts,
            goals: u.goals,
            rooms: u.rooms,
            joinedAt: s.user?.joinedAt ?? Date.now(),
          },
          joinedRooms: Array.from(new Set([...s.joinedRooms, ...u.rooms])),
        })),
      setPendingIntent: (i) => set({ pendingIntent: i }),
      toggle: (key, id, on) =>
        set((s) => {
          const list = s[key];
          const has = list.includes(id);
          const want = on ?? !has;
          if (want === has) return s;
          return { [key]: want ? [...list, id] : list.filter((x) => x !== id) } as Partial<SessionState>;
        }),
      apply: (crew, role) => set((s) => ({ applications: [...s.applications.filter((a) => !(a.crew === crew && a.role === role)), { crew, role, at: Date.now() }] })),
      completeStep: (id) => set((s) => ({ firstSteps: { ...s.firstSteps, [id]: true } })),
      setGuestCrafts: (c) => set({ guestCrafts: c }),
    }),
    {
      name: "zavora-session",
      storage: createJSONStorage(() => localStorage),
      version: 2,
      // Sesi lama dari sebelum akun demo ikut menjadi akun demo.
      migrate: (old) => {
        const s = old as SessionState;
        return (s.user ? { ...s, user: { ...s.user, handle: DEMO_HANDLE, name: DEMO_NAME } } : s) as SessionState;
      },
    },
  ),
);
