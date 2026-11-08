"use client";

import { karya } from "@/lib/data/karya";
import { usePlayer } from "@/lib/stores/player";
import { useUI } from "@/lib/stores/ui";
import { CRAFT_LABEL, FORMAT_LABEL } from "@/lib/core/labels";
import type { Craft, KaryaFormat } from "@/lib/core/types";
import { metaOf, type AnyStep, type BukuStep, type DuniaStep, type GlobalStep, type Plan } from "./actions";
import { useJev } from "./store";

export interface ExecCtx {
  push: (href: string) => void;
  location: () => string;
  cursor: { flyTo: (elementId: string, signal: AbortSignal) => Promise<boolean> };
  signal: AbortSignal;
}

const sleep = (ms: number, signal: AbortSignal) =>
  new Promise<void>((res, rej) => {
    const t = window.setTimeout(res, ms);
    signal.addEventListener("abort", () => {
      window.clearTimeout(t);
      rej(new DOMException("aborted", "AbortError"));
    });
  });

async function waitFor(elementId: string, signal: AbortSignal, ms = 2500) {
  const start = performance.now();
  while (performance.now() - start < ms) {
    if (signal.aborted) return null;
    const el = document.querySelector<HTMLElement>(`[data-jev="${elementId}"]`);
    if (el) return el;
    await new Promise((r) => requestAnimationFrame(r));
  }
  return null;
}

export function exploreHref(s: Extract<GlobalStep, { action: "explore.open" }>) {
  const q = new URLSearchParams();
  if (s.filters.formats?.length) q.set("format", s.filters.formats.join(","));
  if (s.filters.crafts?.length) q.set("craft", s.filters.crafts.join(","));
  if (s.filters.query) q.set("q", s.filters.query);
  if (s.filters.sort && s.filters.sort !== "terbaru") q.set("sort", s.filters.sort);
  if (s.layout) q.set("layout", s.layout);
  return `/jelajah?${q.toString()}`;
}

function routeUndo(ctx: ExecCtx) {
  const prev = ctx.location();
  return () => ctx.push(prev);
}

type GlobalExecutors = {
  [K in GlobalStep["action"]]: (s: Extract<GlobalStep, { action: K }>, ctx: ExecCtx) => Promise<{ detail: string; undo?: () => void }>;
};

/** Executor lengkap secara compile-time: build gagal bila satu aksi belum ditangani. */
const globalExecutors: GlobalExecutors = {
  "explore.open": async (s, ctx) => {
    const undo = routeUndo(ctx);
    await ctx.cursor.flyTo("nav-jelajah", ctx.signal);
    useJev.setState((st) => ({ exploreFx: st.exploreFx + 1 }));
    ctx.push(exploreHref(s));
    await sleep(380, ctx.signal);
    const parts = [
      ...(s.filters.formats ?? []).map((f) => FORMAT_LABEL[f as KaryaFormat]),
      ...(s.filters.crafts ?? []).map((c) => CRAFT_LABEL[c as Craft] ?? c),
      s.filters.query ? `"${s.filters.query}"` : null,
    ].filter(Boolean);
    return { detail: parts.join(" · ") || "Semua", undo };
  },
  "karya.open": async (s, ctx) => {
    const undo = routeUndo(ctx);
    const k = karya.find((x) => x.id === s.karyaId);
    await ctx.cursor.flyTo(`karya-${s.karyaId}`, ctx.signal);
    const href =
      s.immersive && k?.format === "dunia" ? `/imersif/dunia/${k.dunia?.manifestId}` : s.immersive && k?.format === "buku" ? `/imersif/buku/${k.id}` : `/k/${s.karyaId}`;
    ctx.push(href);
    return { detail: k?.title ?? s.karyaId, undo };
  },
  "nav.go": async (s, ctx) => {
    const undo = routeUndo(ctx);
    await ctx.cursor.flyTo(`nav-${s.to.replace("/", "") || "home"}`, ctx.signal);
    ctx.push(s.to);
    await sleep(250, ctx.signal);
    return { detail: s.to, undo };
  },
  "galaksi.flyTo": async (s, ctx) => {
    const undo = routeUndo(ctx);
    if (!ctx.location().startsWith("/galaksi")) {
      await ctx.cursor.flyTo("nav-galaksi", ctx.signal);
      ctx.push(`/galaksi${s.mood ? `?mood=${s.mood}` : ""}`);
      await sleep(900, ctx.signal);
    }
    useJev.setState((st) => ({ galaxyTarget: { mood: s.mood, karyaId: s.karyaId, n: (st.galaxyTarget?.n ?? 0) + 1 } }));
    return { detail: s.mood ?? "Semua rasi", undo };
  },
  "moodPad.set": async (s, ctx) => {
    let el = document.querySelector('[data-jev="mood-pad"]');
    if (!el) {
      ctx.push("/jelajah?layout=aliran");
      el = await waitFor("mood-pad", ctx.signal);
    }
    await ctx.cursor.flyTo("mood-pad", ctx.signal);
    useJev.setState((st) => ({ moodTarget: { x: s.x, y: s.y, n: (st.moodTarget?.n ?? 0) + 1 } }));
    await sleep(600, ctx.signal);
    return { detail: `${s.x > 0 ? "hangat" : "dingin"} · ${s.y > 0 ? "bergairah" : "tenang"}` };
  },
  "ui.spotlight": async (s, ctx) => {
    const el = await waitFor(s.elementId, ctx.signal);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      await sleep(450, ctx.signal);
      await ctx.cursor.flyTo(s.elementId, ctx.signal);
      useJev.setState({ spotlight: { elementId: s.elementId, caption: s.caption } });
      await sleep(2600, ctx.signal);
      useJev.setState({ spotlight: null });
    }
    return { detail: s.caption };
  },
  "ui.theme": async (s) => {
    const prev = useUI.getState().theme;
    useUI.getState().setTheme(s.theme);
    return { detail: s.theme === "dark" ? "Malam" : "Terang", undo: () => useUI.getState().setTheme(prev) };
  },
  "player.play": async (s, ctx) => {
    const k = karya.find((x) => x.id === s.karyaId);
    if (k) {
      await ctx.cursor.flyTo(`play-${k.id}`, ctx.signal);
      usePlayer.getState().play(k);
    }
    return { detail: k?.title ?? "", undo: () => usePlayer.getState().stop() };
  },
  "tour.walk": async (s) => {
    useJev.setState({ walk: { ids: s.karyaIds, secondsEach: s.secondsEach } });
    return { detail: `${s.karyaIds.length} karya` };
  },
  "tour.zavora": async (_s, ctx) => {
    if (ctx.location() !== "/") {
      ctx.push("/");
      await sleep(700, ctx.signal);
    }
    const stops: [string, string][] = [
      ["landing-hero", "Zavora: rumah kreator Indonesia. Bukan algoritma, tapi titik silang."],
      ["landing-karya", "Karya: setiap format tampil dengan wajahnya sendiri."],
      ["landing-ruang", "Ruang: komunitas kecil dengan host, bukan satu obrolan raksasa."],
      ["landing-crew", "Crew: tim lintas disiplin dengan slot peran terbuka."],
      ["landing-signal", "Signal: reputasi dari bukti, bukan jumlah followers."],
      ["cta-gabung", "Siap? Gabung tanpa kehilangan apa yang sedang kamu lihat."],
    ];
    for (const [id, caption] of stops) {
      if (ctx.signal.aborted) break;
      await globalExecutors["ui.spotlight"]({ action: "ui.spotlight", elementId: id, caption }, ctx);
    }
    return { detail: "6 pemberhentian" };
  },
  "draft.crew": async (s) => {
    useJev.setState({ draft: { title: s.title, roles: s.roles } });
    return { detail: s.title };
  },
  "ui.say": async (s) => ({ detail: s.text }),
};

function labelFor(step: AnyStep) {
  return metaOf(step.action)?.label ?? step.action;
}

export async function runPlan(plan: Plan, ctx: ExecCtx) {
  const jev = useJev.getState();
  jev.set({ status: "acting", say: null, suggestions: [] });
  for (const step of plan.steps) {
    if (ctx.signal.aborted) break;
    try {
      let res: { detail: string; undo?: () => void };
      if (step.action.startsWith("dunia.")) {
        const h = useJev.getState().handlers.dunia;
        const fn = h?.[step.action as DuniaStep["action"]] as ((s: DuniaStep) => Promise<void> | void) | undefined;
        await ctx.cursor.flyTo(`dunia-${step.action.split(".")[1]}`, ctx.signal);
        await fn?.(step as DuniaStep);
        res = { detail: describeContextStep(step) };
      } else if (step.action.startsWith("buku.")) {
        const h = useJev.getState().handlers.buku;
        const fn = h?.[step.action as BukuStep["action"]] as ((s: BukuStep) => Promise<void> | void) | undefined;
        await fn?.(step as BukuStep);
        res = { detail: describeContextStep(step) };
      } else {
        const g = step as GlobalStep;
        const fn = globalExecutors[g.action] as (s: GlobalStep, c: ExecCtx) => Promise<{ detail: string; undo?: () => void }>;
        res = await fn(g, ctx);
      }
      useJev.getState().pushTrail({ label: labelFor(step), detail: res.detail, undo: res.undo });
    } catch (e) {
      if ((e as Error).name === "AbortError") break;
      console.error("[Jev]", e);
    }
  }
  useJev.getState().set({ status: "done", say: plan.say, suggestions: plan.suggestions });
}

function describeContextStep(s: AnyStep): string {
  switch (s.action) {
    case "dunia.goToRoom":
      return s.roomId;
    case "dunia.setSun":
      return `${String(s.hour).padStart(2, "0")}.00${s.month ? ` · bln ${s.month}` : ""}`;
    case "dunia.setVariant":
      return `${s.set}: ${s.option}`;
    case "dunia.setMode":
      return s.mode;
    case "dunia.startTour":
      return "Tur kreator";
    case "dunia.showHotspots":
      return "Catatan";
    case "buku.goToChapter":
      return `Bab ${s.chapter}`;
    case "buku.goToPage":
      return `Hal. ${s.page}`;
    case "buku.setMode":
      return s.mode;
    default:
      return "";
  }
}
