import { z } from "zod";

/**
 * Registry aksi Zavai (plan/17 §4).
 * Satu sumber kebenaran: schema Zod → JSON Schema untuk model, validasi di
 * server & klien, tipe TypeScript untuk executor (dicek kelengkapannya).
 */

export const Format = z.enum([
  "kanvas", "panel", "cetak", "gelombang", "layar", "halaman", "repo",
  "cartridge", "alas", "studi-kasus", "lookbook", "panggung", "buku", "dunia", "situs",
]);

export const Layout = z.enum([
  "aliran", "rak-buku", "dinding-galeri", "contact-sheet", "daftar-putar", "etalase-maket", "banding",
]);
export type Layout = z.infer<typeof Layout>;

export const ExploreFilters = z.object({
  query: z.string().max(80).optional(),
  formats: z.array(Format).max(4).optional(),
  crafts: z.array(z.string()).max(4).optional(),
  sort: z.enum(["terbaru", "rasa", "signal"]).default("terbaru"),
});
export type ExploreFilters = z.infer<typeof ExploreFilters>;

export const Route = z.enum(["/", "/beranda", "/jelajah", "/galaksi", "/jam", "/ruang", "/crew", "/belajar", "/peluang", "/buat", "/studio-hours", "/piagam-ai"]);

/** Aksi yang selalu tersedia, di halaman mana pun. */
export const GlobalStep = z.discriminatedUnion("action", [
  z.object({ action: z.literal("explore.open"), filters: ExploreFilters, layout: Layout.optional() }),
  z.object({ action: z.literal("karya.open"), karyaId: z.string(), immersive: z.boolean().optional() }),
  z.object({ action: z.literal("nav.go"), to: Route }),
  z.object({ action: z.literal("galaksi.flyTo"), mood: z.string().optional(), karyaId: z.string().optional() }),
  z.object({ action: z.literal("moodPad.set"), x: z.number().min(-1).max(1), y: z.number().min(-1).max(1) }),
  z.object({ action: z.literal("ui.spotlight"), elementId: z.string(), caption: z.string().max(80) }),
  z.object({ action: z.literal("ui.theme"), theme: z.enum(["light", "dark"]) }),
  z.object({ action: z.literal("player.play"), karyaId: z.string() }),
  z.object({ action: z.literal("player.queue"), karyaIds: z.array(z.string()).min(1).max(8), where: z.enum(["next", "end"]) }),
  z.object({ action: z.literal("player.control"), command: z.enum(["next", "prev", "pause", "resume", "shuffle", "clear"]) }),
  z.object({ action: z.literal("player.stems"), solo: z.enum(["Drum", "Bass", "Keys", "Vokal"]).optional(), mute: z.array(z.enum(["Drum", "Bass", "Keys", "Vokal"])).max(4).optional() }),
  z.object({ action: z.literal("player.panel"), open: z.boolean() }),
  z.object({ action: z.literal("player.soundtrack"), karyaId: z.string() }),
  z.object({ action: z.literal("player.matchTempo") }),
  z.object({ action: z.literal("tour.walk"), karyaIds: z.array(z.string()).min(2).max(12), secondsEach: z.number().min(3).max(15) }),
  z.object({ action: z.literal("tour.zavora") }),
  z.object({ action: z.literal("draft.crew"), title: z.string().max(80), roles: z.array(z.string()).max(6) }),
  z.object({ action: z.literal("ui.say"), text: z.string().max(140) }),
]);
export type GlobalStep = z.infer<typeof GlobalStep>;

export type Risk = "read" | "write";
export interface ActionMeta {
  risk: Risk;
  label: string;
  requiresConfirm?: boolean;
}

/** `satisfies` → compile error bila ada aksi tanpa metadata. */
export const globalMeta = {
  "explore.open": { risk: "read", label: "Jelajah" },
  "karya.open": { risk: "read", label: "Buka karya" },
  "nav.go": { risk: "read", label: "Pindah" },
  "galaksi.flyTo": { risk: "read", label: "Galaksi" },
  "moodPad.set": { risk: "read", label: "Mood" },
  "ui.spotlight": { risk: "read", label: "Sorot" },
  "ui.theme": { risk: "read", label: "Tema" },
  "player.play": { risk: "read", label: "Putar" },
  "player.queue": { risk: "read", label: "Antrean" },
  "player.control": { risk: "read", label: "Pemutar" },
  "player.stems": { risk: "read", label: "Stem" },
  "player.panel": { risk: "read", label: "Ruang Dengar" },
  "player.soundtrack": { risk: "read", label: "Iringan" },
  "player.matchTempo": { risk: "read", label: "Tempo mirip" },
  "tour.walk": { risk: "read", label: "Jalan-jalan" },
  "tour.zavora": { risk: "read", label: "Tur Zavora" },
  "draft.crew": { risk: "write", label: "Draf Crew", requiresConfirm: true },
  "ui.say": { risk: "read", label: "Info" },
} satisfies Record<GlobalStep["action"], ActionMeta>;

// ── Konteks dinamis: Zavora Adventure (plan/17 §4.2) ─────────────────

export interface DuniaManifestLite {
  rooms: { id: string; label: string; aliases: string[] }[];
  variants: { id: string; label: string; options: string[] }[];
}

/**
 * Schema dibangun dari manifest rumah yang sedang dibuka. `roomId` adalah
 * enum ruangan yang BENAR-BENAR ada, jadi Zavai tidak bisa mengarang "kolam".
 */
export function duniaSteps(m: DuniaManifestLite) {
  const RoomId = z.enum(m.rooms.map((r) => r.id) as [string, ...string[]]);
  const VariantSet = z.enum(m.variants.map((v) => v.id) as [string, ...string[]]);
  return [
    z.object({ action: z.literal("dunia.goToRoom"), roomId: RoomId }),
    z.object({ action: z.literal("dunia.setSun"), hour: z.number().min(5).max(19), month: z.number().int().min(1).max(12).optional() }),
    z.object({
      action: z.literal("dunia.setVariant"),
      set: VariantSet,
      option: z.string().refine((o) => m.variants.some((v) => v.options.includes(o)), "opsi tidak ada"),
    }),
    z.object({ action: z.literal("dunia.setMode"), mode: z.enum(["jalan", "dollhouse", "denah"]) }),
    z.object({ action: z.literal("dunia.startTour") }),
    z.object({ action: z.literal("dunia.showHotspots") }),
  ] as const;
}

export type DuniaStep =
  | { action: "dunia.goToRoom"; roomId: string }
  | { action: "dunia.setSun"; hour: number; month?: number }
  | { action: "dunia.setVariant"; set: string; option: string }
  | { action: "dunia.setMode"; mode: "jalan" | "dollhouse" | "denah" }
  | { action: "dunia.startTour" }
  | { action: "dunia.showHotspots" };

export const duniaMeta = {
  "dunia.goToRoom": { risk: "read", label: "Ruangan" },
  "dunia.setSun": { risk: "read", label: "Matahari" },
  "dunia.setVariant": { risk: "read", label: "Varian" },
  "dunia.setMode": { risk: "read", label: "Mode" },
  "dunia.startTour": { risk: "read", label: "Tur" },
  "dunia.showHotspots": { risk: "read", label: "Catatan arsitek" },
} satisfies Record<DuniaStep["action"], ActionMeta>;

// ── Konteks Buku ─────────────────────────────────────────────────────

export function bukuSteps(chapters: number, pages: number) {
  return [
    z.object({ action: z.literal("buku.goToChapter"), chapter: z.number().int().min(1).max(chapters) }),
    z.object({ action: z.literal("buku.goToPage"), page: z.number().int().min(1).max(pages) }),
    z.object({ action: z.literal("buku.setMode"), mode: z.enum(["spread", "tunggal", "vertikal"]) }),
    z.object({ action: z.literal("buku.bookmark") }),
    z.object({ action: z.literal("buku.resume") }),
    z.object({ action: z.literal("buku.mostDiscussed") }),
    z.object({ action: z.literal("buku.openComments") }),
    z.object({ action: z.literal("buku.zoom"), on: z.boolean() }),
  ] as const;
}

export type BukuStep =
  | { action: "buku.goToChapter"; chapter: number }
  | { action: "buku.goToPage"; page: number }
  | { action: "buku.setMode"; mode: "spread" | "tunggal" | "vertikal" }
  | { action: "buku.bookmark" }
  | { action: "buku.resume" }
  | { action: "buku.mostDiscussed" }
  | { action: "buku.openComments" }
  | { action: "buku.zoom"; on: boolean };

export const bukuMeta = {
  "buku.goToChapter": { risk: "read", label: "Bab" },
  "buku.goToPage": { risk: "read", label: "Halaman" },
  "buku.setMode": { risk: "read", label: "Mode baca" },
  "buku.bookmark": { risk: "read", label: "Penanda" },
  "buku.resume": { risk: "read", label: "Lanjut baca" },
  "buku.mostDiscussed": { risk: "read", label: "Halaman teramai" },
  "buku.openComments": { risk: "read", label: "Komentar" },
  "buku.zoom": { risk: "read", label: "Zoom" },
} satisfies Record<BukuStep["action"], ActionMeta>;

export type AnyStep = GlobalStep | DuniaStep | BukuStep;

export const metaOf = (a: AnyStep["action"]): ActionMeta =>
  (globalMeta as Record<string, ActionMeta>)[a] ?? (duniaMeta as Record<string, ActionMeta>)[a] ?? (bukuMeta as Record<string, ActionMeta>)[a];

/** Bentuk keluaran: satu Rencana (plan/17 §4.3). */
export function JevPlan<T extends z.ZodTypeAny>(Step: T) {
  return z.object({
    say: z.string().max(140),
    steps: z.array(Step).max(8),
    suggestions: z
      .array(z.object({ label: z.string().max(32), utterance: z.string().max(120) }))
      .max(3),
  });
}

export interface Plan {
  say: string;
  steps: AnyStep[];
  suggestions: { label: string; utterance: string }[];
}

/** Bangun union schema untuk konteks aktif: GlobalStep ∪ langkah konteks. */
export function stepSchemaFor(ctx: JevContext | null) {
  const extra = ctx?.kind === "dunia" ? duniaSteps(ctx.manifest) : ctx?.kind === "buku" ? bukuSteps(ctx.chapters, ctx.pages) : [];
  return z.union([GlobalStep, ...extra] as unknown as [z.ZodTypeAny, z.ZodTypeAny, ...z.ZodTypeAny[]]);
}

export type JevContext =
  | { kind: "dunia"; manifest: DuniaManifestLite; title: string }
  | { kind: "buku"; chapters: number; pages: number; title: string; karyaId?: string };

export function validatePlan(raw: unknown, ctx: JevContext | null): { ok: true; plan: Plan } | { ok: false; error: string } {
  const res = JevPlan(stepSchemaFor(ctx)).safeParse(raw);
  if (res.success) return { ok: true, plan: res.data as Plan };
  return { ok: false, error: res.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
}
