"use client";

import type { Stem } from "@/lib/audio/synth";
import { titikSilang } from "@/lib/core/rasa";
import { karya } from "@/lib/data/karya";
import { galaxyForMood, seedGalaxies } from "@/lib/galaksi/catalog";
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

const STEMS: Stem[] = ["Drum", "Bass", "Keys", "Vokal"];
const songs = () => karya.filter((k) => k.audio);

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
    // Suasana memilih galaksi bertema; tanpa suasana, daftar semua galaksi.
    const slug = s.mood ? galaxyForMood(s.mood) : null;
    const path = slug ? `/galaksi/${slug}` : "/galaksi";
    if (ctx.location() !== path) {
      await ctx.cursor.flyTo("nav-galaksi", ctx.signal);
      ctx.push(path);
      await sleep(900, ctx.signal);
    }
    if (slug) useJev.setState((st) => ({ galaxyTarget: { mood: s.mood, karyaId: s.karyaId, n: (st.galaxyTarget?.n ?? 0) + 1 } }));
    return { detail: seedGalaxies.find((g) => g.slug === slug)?.name ?? "Semua galaksi", undo };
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
  "player.queue": async (s) => {
    const p = usePlayer.getState();
    const ids = s.karyaIds.filter((id) => karya.some((k) => k.id === id && k.audio));
    // Antrean tanpa lagu berjalan tidak terdengar apa-apa: mulai dari yang pertama.
    if (!p.current && ids.length) p.play(karya.find((k) => k.id === ids.shift())!);
    // "next" menyisipkan di depan: dibalik supaya urutan permintaan tetap terjaga.
    for (const id of s.where === "next" ? [...ids].reverse() : ids) p.enqueue(id, s.where);
    return { detail: `${ids.length} lagu`, undo: () => ids.forEach((id) => usePlayer.getState().dequeue(id)) };
  },
  "player.control": async (s) => {
    const p = usePlayer.getState();
    const label = { next: "Berikutnya", prev: "Sebelumnya", pause: "Jeda", resume: "Lanjut", shuffle: "Acak", clear: "Kosongkan" }[s.command];
    if (s.command === "next") p.next();
    else if (s.command === "prev") p.prev();
    else if (s.command === "pause" && p.playing) p.toggle();
    else if (s.command === "resume" && !p.playing && p.current) p.toggle();
    else if (s.command === "shuffle") p.shuffle();
    else if (s.command === "clear") p.clearQueue();
    return { detail: label };
  },
  "player.stems": async (s) => {
    const p = usePlayer.getState();
    const off = s.solo ? STEMS.filter((x) => x !== s.solo) : (s.mute ?? []);
    for (const st of STEMS) p.setStem(st, !off.includes(st));
    return { detail: s.solo ? `Solo ${s.solo}` : off.length ? `Tanpa ${off.join(", ")}` : "Semua stem", undo: () => STEMS.forEach((st) => usePlayer.getState().setStem(st, true)) };
  },
  "player.panel": async (s) => {
    usePlayer.getState().setPanel(s.open);
    return { detail: s.open ? "Dibuka" : "Ditutup", undo: () => usePlayer.getState().setPanel(!s.open) };
  },
  "player.soundtrack": async (s) => {
    // Iringan: lagu dari kreator lain yang Vektor Rasa-nya paling dekat dengan karya ini.
    const src = karya.find((k) => k.id === s.karyaId);
    const picks = src ? titikSilang(src, songs(), 3).map((c) => c.karya) : [];
    const list = picks.length ? picks : songs().slice(0, 3);
    const p = usePlayer.getState();
    p.play(list[0]);
    for (const k of list.slice(1)) p.enqueue(k.id);
    return { detail: list[0].title, undo: () => usePlayer.getState().stop() };
  },
  "player.matchTempo": async () => {
    const p = usePlayer.getState();
    const bpm = p.current?.audio?.bpm;
    if (bpm == null) {
      p.play(songs()[0]);
      return { detail: songs()[0].title };
    }
    const near = songs()
      .filter((k) => k.id !== p.current?.id)
      .sort((a, b) => Math.abs(a.audio!.bpm - bpm) - Math.abs(b.audio!.bpm - bpm))
      .slice(0, 3);
    for (const k of [...near].reverse()) p.enqueue(k.id, "next");
    return { detail: `sekitar ${bpm} BPM` };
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
      ["landing-pintu", "Semua fitur adalah pintu. Pilih satu, langsung masuk."],
      ["landing-ruang", "Ruang: komunitas kecil dengan host, bukan satu obrolan raksasa."],
      ["landing-crew", "Crew: tim lintas disiplin dengan slot peran terbuka."],
      ["landing-karya", "Karya: setiap format tampil dengan wajahnya sendiri."],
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
      console.error("[Zavai]", e);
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
    case "buku.bookmark":
      return "Halaman ini";
    case "buku.resume":
      return "Posisi terakhir";
    case "buku.mostDiscussed":
      return "Paling banyak komentar";
    case "buku.openComments":
      return "Dibuka";
    case "buku.zoom":
      return s.on ? "Masuk" : "Keluar";
    default:
      return "";
  }
}
