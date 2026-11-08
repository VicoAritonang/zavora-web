"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import type { Craft } from "@/lib/core/types";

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
  | { type: "kritik"; karyaId: string; to: string };

export interface User {
  handle: string;
  name: string;
  role: "kreator" | "penikmat" | "keduanya" | "mulai";
  crafts: Craft[];
  goals: string[];
  rooms: string[];
  joinedAt: number;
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
  signIn: (provider: "google" | "email" | "apple" | "hp") => void;
  signOut: () => void;
  completeOnboarding: (u: Omit<User, "joinedAt" | "handle" | "name"> & { name?: string }) => void;
  setPendingIntent: (i: Intent | null) => void;
  toggle: (key: "appreciated" | "following" | "joinedRooms" | "rak" | "meToo" | "jams", id: string, on?: boolean) => void;
  apply: (crew: string, role: string) => void;
  completeStep: (id: string) => void;
  setGuestCrafts: (c: Craft[]) => void;
}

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
      signIn: () =>
        set((s) =>
          s.user
            ? s
            : {
                user: {
                  handle: "kamu",
                  name: "Kamu",
                  role: "keduanya",
                  crafts: s.guestCrafts.length ? s.guestCrafts : ["ilustrasi"],
                  goals: [],
                  rooms: [],
                  joinedAt: Date.now(),
                },
              },
        ),
      signOut: () =>
        set({ user: null, appreciated: [], following: [], joinedRooms: [], rak: [], meToo: [], jams: [], applications: [], firstSteps: {} }),
      completeOnboarding: (u) =>
        set((s) => ({
          user: {
            handle: "kamu",
            name: u.name ?? s.user?.name ?? "Kamu",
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
      version: 1,
    },
  ),
);
