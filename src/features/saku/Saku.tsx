"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useMemo, useState, type CSSProperties, type ReactNode } from "react";
import { ArrowRight, Plus, Timer } from "lucide-react";
import { Countdown } from "@/components/feed/CommunityCards";
import { Avatar } from "@/components/ui/primitives";
import { RuangFlag } from "@/features/ruang/RuangFlag";
import { JoinRuangButton } from "@/features/ruang/JoinRuangButton";
import { useIdentitas } from "@/features/ruang/store";
import { Dots, tagLabel } from "@/features/studio/DaftarSesi";
import { useHydrateTodo, useTodo } from "@/features/studio/todo";
import { THEMES } from "@/features/trends/themes";
import { DEMO_HANDLE, findCreator } from "@/lib/data/creators";
import { jadwalTempat } from "@/lib/studio/protocol";
import { cn } from "@/lib/utils";
import { inFilter, useNow, useSakuItems, useStudioPulse, type Pulse, type SakuFilter, type SakuItem } from "./useSaku";

const pad = (n: number) => String(n).padStart(2, "0");
const mmss = (s: number) => `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;
const MAX_SHOWN = 6;

const KIND_LABEL: Record<SakuItem["kind"], string> = { studio: "Waktu", trend: "Waktu", crew: "Crew", ruang: "Ruang" };
const ROLE_LABEL = { ketua: "Ketua", anggota: "Anggota", pelamar: "Kartu terkirim", pengikut: "Mengikuti" } as const;

interface Info {
  title: string;
  status: string;
  href: string;
  hue: number;
  live?: boolean;
  icon: ReactNode;
}

/** Judul, status satu baris, dan tujuan tiap kartu. Dipakai rail dan strip. */
function useInfo(it: SakuItem, now: number | null, pulse: Pulse | null): Info {
  const items = useTodo((s) => s.items);
  const id = useIdentitas(it.kind === "ruang" ? it.ruang.slug : "ilustrasi-karakter");
  const open = items.filter((t) => !t.finished);
  switch (it.kind) {
    case "studio": {
      const c = now == null ? null : jadwalTempat("kafe", now);
      return {
        title: "Studio Hours",
        status: pulse ? `${mmss(pulse.left)} · ${pulse.phase === "fokus" ? (pulse.running ? "fokus" : "dijeda") : "istirahat"}${pulse.task ? ` · ${pulse.task}` : ""}` : open.length ? `${open.length} tugas di daftar sesi` : c ? (c.phase === "fokus" ? `Kafe sedang fokus, sisa ${mmss(c.left)}` : `Kafe istirahat, fokus lagi ${mmss(c.left)}`) : "Perpustakaan, kafe, taman, rumah",
        href: "/studio-hours",
        hue: 262,
        live: !!pulse?.running,
        icon: <Timer className="h-4 w-4" />,
      };
    }
    case "trend":
      return { title: `Trend #${it.jam.number} ${it.jam.theme}`, status: it.joined ? "Kamu ikut · kirim entrimu" : `${it.jam.entries} entri · ${it.jam.crafts} craft`, href: `/jam/${it.jam.slug}`, hue: 210, live: it.jam.status === "berlangsung", icon: <span className="text-[15px]">☂</span> };
    case "crew": {
      const c = it.crew;
      const filled = c.roles.filter((r) => r.filledBy).length + (it.stage === "diterima" ? 1 : 0);
      const status =
        it.role === "ketua"
          ? it.pending
            ? `${it.pending} kartu menunggu di mejamu`
            : `${filled}/${c.roles.length} kursi terisi`
          : it.role === "pelamar"
            ? it.stage === "dibaca"
              ? `${findCreator(c.owner)?.name.split(" ")[0]} sedang membaca kartumu`
              : `Kartumu di meja ketua · ${it.seat}`
            : it.role === "anggota"
              ? `Kursimu: ${it.seat ?? c.roles.find((r) => r.filledBy === DEMO_HANDLE)?.title ?? "anggota"}`
              : c.log[0]?.text ?? c.goal;
      return { title: c.title, status, href: it.role === "ketua" && !c.applicants && c.slug.startsWith("c-") ? "/crew/markas" : `/crew/${c.slug}`, hue: findCreator(c.owner)?.hue ?? 262, live: it.role === "ketua" && it.pending > 0, icon: <span className="text-[14px]">⚑</span> };
    }
    case "ruang": {
      const r = it.ruang;
      const fresh = r.threads.length + 3;
      return { title: r.name, status: it.sample ? `${r.activeThisWeek} aktif · coba ikuti` : `${fresh} baru · kamu ${id.anggota}`, href: `/ruang/${r.slug}`, hue: id.hue, icon: <RuangFlag slug={r.slug} className="h-3.5 w-5" /> };
    }
  }
}

const tint = (hue: number): CSSProperties => ({ "--k": `${hue}` }) as CSSProperties;

function StudioBody({ pulse, now }: { pulse: Pulse | null; now: number | null }) {
  const items = useTodo((s) => s.items);
  const activeId = useTodo((s) => s.activeId);
  const { toggle, add } = useTodo.getState();
  const [draft, setDraft] = useState("");
  const open = items.filter((t) => !t.finished);
  const done = items.length - open.length;
  const c = now == null ? null : jadwalTempat("kafe", now);
  return (
    <div>
      {pulse ? (
        <div className="rounded-xl bg-night px-3 py-2.5 text-paper">
          <div className="flex items-baseline justify-between">
            <span className="tabular font-display text-[2rem] font-light leading-none">{mmss(pulse.left)}</span>
            <span className="text-[11px] font-semibold text-lavender">{pulse.shared ? (pulse.phase === "fokus" ? "fokus bersama" : "istirahat bersama") : pulse.phase === "fokus" ? "fokus" : "istirahat"}{pulse.elsewhere ? " · tab lain" : ""}</span>
          </div>
          <span className="mt-2 block h-1 overflow-hidden rounded-full bg-white/10">
            <span className={cn("block h-full rounded-full transition-[width] duration-1000", pulse.phase === "fokus" ? "bg-lavender" : "bg-[#5fd3a2]")} style={{ width: `${(1 - pulse.left / Math.max(1, pulse.total)) * 100}%` }} />
          </span>
          {pulse.left === 0 && <p className="mt-1.5 text-[12px] text-white/70">Sesi tuntas. Kembali ke Studio untuk mencatatnya.</p>}
        </div>
      ) : (
        c && <p className="text-[12px] text-muted">{c.phase === "fokus" ? `Kafe sedang fokus, sisa ${mmss(c.left)}. Boleh menyusul.` : `Kafe sedang istirahat. Fokus berikutnya mulai ${mmss(c.left)} lagi.`}</p>
      )}

      <div className="mt-3 flex items-baseline justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">Daftar sesi</p>
        <p className="tabular text-[11px] text-faint">{done}/{items.length} selesai</p>
      </div>
      <ul className="mt-1.5 space-y-1">
        {open.slice(0, 3).map((t) => (
          <li key={t.id} className="flex items-center gap-2">
            <button type="button" role="checkbox" aria-checked={false} aria-label={`Selesaikan ${t.text}`} onClick={() => toggle(t.id)} className="h-4 w-4 shrink-0 rounded-full border-2 border-line-strong transition-colors hover:border-accent hover:bg-tint" />
            <span className={cn("min-w-0 flex-1 truncate text-[13px]", t.id === activeId && "font-semibold")}>
              {t.text}
              {tagLabel(t.tag) && <span className="ml-1 text-[11px] font-normal text-faint">· {tagLabel(t.tag)}</span>}
            </span>
            <span className="text-muted"><Dots t={t} size="sm" /></span>
          </li>
        ))}
        {open.length > 3 && <li className="text-[11px] text-faint">+{open.length - 3} tugas lagi</li>}
      </ul>
      <form
        className="mt-2 flex items-center gap-1.5 rounded-full border border-line bg-bg py-0.5 pl-3 pr-0.5 focus-within:border-accent"
        onSubmit={(e) => {
          e.preventDefault();
          if (add(draft)) setDraft("");
        }}
      >
        <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Tugas untuk sesi berikutnya…" aria-label="Tambah tugas ke daftar sesi" maxLength={90} className="h-7 min-w-0 flex-1 bg-transparent text-[12px] outline-none placeholder:text-faint" />
        <button type="submit" aria-label="Tambah" disabled={!draft.trim()} className="flex h-7 w-7 items-center justify-center rounded-full bg-accent text-on-accent disabled:opacity-30">
          <Plus className="h-3.5 w-3.5" />
        </button>
      </form>
    </div>
  );
}

function Body({ it, now, pulse }: { it: SakuItem; now: number | null; pulse: Pulse | null }) {
  const items = useTodo((s) => s.items);
  if (it.kind === "studio") return <StudioBody pulse={pulse} now={now} />;
  if (it.kind === "trend") {
    const theme = THEMES[it.jam.vibe];
    return (
      <div>
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">Berakhir dalam</p>
        <Countdown hours={it.jam.endsInHours} compact className="font-display text-[1.6rem] font-light leading-tight" />
        <p className="mt-1 line-clamp-2 text-[12px] text-muted">{theme.welcome}</p>
      </div>
    );
  }
  if (it.kind === "crew") {
    const c = it.crew;
    const tasks = items.filter((t) => !t.finished && t.tag === `crew:${c.slug}`).length;
    return (
      <div>
        <div className="flex gap-1" aria-label="Kursi Crew">
          {c.roles.map((r) => {
            const mine = it.stage === "diterima" && r.title === it.seat;
            return <span key={r.id} title={r.title} className={cn("h-1.5 flex-1 rounded-full", r.filledBy || mine ? "bg-accent" : "border border-dashed border-accent/60")} />;
          })}
        </div>
        <p className="mt-2 line-clamp-2 text-[12px] text-muted">{c.log[0]?.text ?? c.goal}</p>
        <p className="mt-1.5 text-[11px] text-faint">
          {ROLE_LABEL[it.role]} · tenggat {c.deadline}
          {tasks > 0 && <> · <b className="font-semibold text-ink">{tasks} tugas</b> di daftar sesi</>}
        </p>
      </div>
    );
  }
  const r = it.ruang;
  const t = r.threads.find((x) => !x.pinned) ?? r.threads[0];
  return (
    <div>
      {t && (
        <p className="flex items-start gap-2 text-[12px]">
          <Avatar handle={t.author} size={22} />
          <span className="min-w-0">
            <span className="line-clamp-2 font-medium">{t.title}</span>
            <span className="text-[11px] text-faint">{t.replies} balasan · {t.lastActive}</span>
          </span>
        </p>
      )}
      {it.sample && (
        <div className="mt-2.5">
          <JoinRuangButton slug={r.slug} name={r.name} />
        </div>
      )}
    </div>
  );
}

function Kartu({ it, now, pulse, open, onToggle }: { it: SakuItem; now: number | null; pulse: Pulse | null; open: boolean; onToggle: () => void }) {
  const info = useInfo(it, now, pulse);
  return (
    <motion.li
      layout
      transition={{ type: "spring", stiffness: 420, damping: 36 }}
      style={tint(info.hue)}
      className={cn(
        "relative overflow-hidden rounded-md border bg-[color-mix(in_oklab,hsl(var(--k)_70%_60%)_9%,var(--surface))] transition-shadow",
        open ? "border-[color-mix(in_oklab,hsl(var(--k)_70%_60%)_40%,var(--border))] shadow-md" : "border-line hover:shadow-sm",
      )}
    >
      <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-[hsl(var(--k)_70%_58%)]" />
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-2.5 py-2.5 pl-4 pr-3 text-left">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[color-mix(in_oklab,hsl(var(--k)_70%_60%)_18%,var(--surface))] text-[hsl(var(--k)_55%_45%)] dark:text-[hsl(var(--k)_80%_78%)]">{info.icon}</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="truncate text-[13px] font-semibold">{info.title}</span>
            {info.live && <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-success motion-safe:animate-[pulse-dot_2s_infinite]" />}
          </span>
          <span className="tabular block truncate text-[12px] text-muted">{info.status}</span>
        </span>
        <span className="shrink-0 text-[10px] font-semibold uppercase tracking-[0.12em] text-faint">{KIND_LABEL[it.kind]}</span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.25, ease: [0.2, 0, 0, 1] }} className="overflow-hidden">
            <div className="px-4 pb-3.5">
              <Body it={it} now={now} pulse={pulse} />
              <Link href={info.href} className="group mt-3 inline-flex items-center gap-1 text-[12px] font-semibold text-accent">
                {it.kind === "studio" ? (pulse ? "Kembali ke meja" : "Masuk Studio") : "Buka"} <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </Link>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.li>
  );
}

/**
 * Saku: dompet kartu di rail kanan. Satu kartu untuk tiap hal yang kamu ikuti;
 * hanya satu yang terbuka, sisanya menjadi strip ringkas dengan status hidup.
 */
export function Saku() {
  useHydrateTodo();
  const [filter, setFilter] = useState<SakuFilter>("semua");
  const [openId, setOpenId] = useState<string | null>(null);
  const [all, setAll] = useState(false);
  const fast = useNow(1000);
  const pulse = useStudioPulse(fast);
  const items = useSakuItems(fast);
  const list = useMemo(() => items.filter((it) => inFilter(it, filter)), [items, filter]);
  const shown = all ? list : list.slice(0, MAX_SHOWN);
  // kartu paling mendesak terbuka lebih dulu: timer yang berjalan, kartu yang menunggu ketua, lalu Studio
  const urgent = (pulse?.running ? "studio" : items.find((it) => it.kind === "crew" && it.role === "ketua" && it.pending > 0)?.id) ?? list[0]?.id;
  const current = openId === "" ? null : openId ?? urgent;

  return (
    <section aria-label="Saku-mu">
      <div className="flex items-baseline justify-between">
        <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">Saku-mu</p>
        <p className="tabular text-[11px] text-faint">{items.length} kartu</p>
      </div>
      <div className="mt-2 flex gap-1" role="group" aria-label="Saring kartu">
        {(["semua", "ruang", "crew", "waktu"] as SakuFilter[]).map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={cn("h-7 rounded-full px-2.5 text-[12px] font-semibold capitalize transition-colors", filter === f ? "bg-ink text-bg" : "text-muted hover:bg-sunken hover:text-ink")}>
            {f}
          </button>
        ))}
      </div>
      <ul className="no-scrollbar mt-3 max-h-[calc(100dvh-280px)] space-y-2 overflow-y-auto pb-1">
        {shown.map((it) => (
          <Kartu key={it.id} it={it} now={fast} pulse={pulse} open={current === it.id} onToggle={() => setOpenId(current === it.id ? "" : it.id)} />
        ))}
        {!shown.length && <li className="rounded-md border border-dashed border-line-strong p-4 text-center text-[12px] text-muted">Belum ada yang kamu ikuti di sini.</li>}
      </ul>
      {list.length > MAX_SHOWN && (
        <button type="button" onClick={() => setAll((v) => !v)} className="mt-2 text-[12px] font-semibold text-accent">
          {all ? "Ringkas" : `+${list.length - MAX_SHOWN} kartu lagi`}
        </button>
      )}
    </section>
  );
}

function StripCard({ it, now, pulse }: { it: SakuItem; now: number | null; pulse: Pulse | null }) {
  const info = useInfo(it, now, pulse);
  return (
    <li className="w-[210px] shrink-0 snap-start" style={tint(info.hue)}>
      <Link href={info.href} className="relative flex h-full items-center gap-2.5 overflow-hidden rounded-md border border-line bg-[color-mix(in_oklab,hsl(var(--k)_70%_60%)_9%,var(--surface))] py-2.5 pl-4 pr-3">
        <span aria-hidden className="absolute inset-y-0 left-0 w-1 bg-[hsl(var(--k)_70%_58%)]" />
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[color-mix(in_oklab,hsl(var(--k)_70%_60%)_18%,var(--surface))]">{info.icon}</span>
        <span className="min-w-0">
          <span className="block truncate text-[13px] font-semibold">{info.title}</span>
          <span className="tabular block truncate text-[11px] text-muted">{info.status}</span>
        </span>
      </Link>
    </li>
  );
}

/** Saku versi layar sempit: deret kartu yang bisa digeser di atas feed. */
export function SakuStrip({ className }: { className?: string }) {
  useHydrateTodo();
  const now = useNow(1000);
  const pulse = useStudioPulse(now);
  const items = useSakuItems(now);
  return (
    <ul aria-label="Saku-mu" className={cn("no-scrollbar -mx-4 flex snap-x gap-2 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6", className)}>
      {items.map((it) => <StripCard key={it.id} it={it} now={now} pulse={pulse} />)}
    </ul>
  );
}
