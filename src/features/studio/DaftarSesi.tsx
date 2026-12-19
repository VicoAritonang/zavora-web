"use client";

import { AnimatePresence, motion, Reorder, useDragControls } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, ChevronDown, GripVertical, Plus, X } from "lucide-react";
import { crews, findCrew, findRuang, ruang } from "@/lib/data/community";
import { DEMO_HANDLE } from "@/lib/data/creators";
import { useSession } from "@/lib/stores/session";
import { cn } from "@/lib/utils";
import { useSlowNow } from "./parts";
import { useStudio } from "./store";
import { tempatOf } from "@/lib/studio/protocol";
import { finishEstimate, parseTodo, today, useHydrateTodo, useTodo, type Todo } from "./todo";

/** Proyek yang bisa ditempel ke tugas: Crew yang kamu ikuti/pimpin, lalu Ruang-mu. */
export function useTagOptions() {
  const joined = useSession((s) => s.joinedRooms);
  const apps = useSession((s) => s.applications);
  return useMemo(() => {
    const mine = crews.filter((c) => c.owner === DEMO_HANDLE || c.roles.some((r) => r.filledBy === DEMO_HANDLE) || apps.some((a) => a.crew === c.slug));
    return [
      ...mine.map((c) => ({ id: `crew:${c.slug}`, label: `⚑ ${c.title}` })),
      ...ruang.filter((r) => joined.includes(r.slug)).map((r) => ({ id: `ruang:${r.slug}`, label: `◯ ${r.name}` })),
    ];
  }, [joined, apps]);
}

export function tagLabel(tag?: string) {
  if (!tag) return null;
  const [kind, slug] = tag.split(":");
  return kind === "crew" ? findCrew(slug)?.title : findRuang(slug)?.name;
}

/** Titik sesi: terisi = sudah dikerjakan, garis = perkiraan. Klik untuk mengubah perkiraan. */
export function Dots({ t, onEst, size = "md" }: { t: Todo; onEst?: (n: number) => void; size?: "sm" | "md" }) {
  const n = Math.max(t.est, t.spent);
  return (
    <span className="flex items-center gap-[3px]" aria-label={`${t.spent} dari ${t.est} sesi`}>
      {Array.from({ length: n }, (_, i) => {
        const filled = i < t.spent;
        const over = i >= t.est;
        const cls = cn("block rounded-full transition-colors", size === "sm" ? "h-1.5 w-1.5" : "h-2 w-2", filled ? (over ? "bg-[#f2c46d]" : "bg-lavender") : "border border-current opacity-45");
        return onEst ? (
          <button key={i} type="button" onClick={() => onEst(i + 1)} aria-label={`Perkiraan ${i + 1} sesi`} className="-m-1 p-1">
            <span className={cls} />
          </button>
        ) : (
          <span key={i} className={cls} />
        );
      })}
    </span>
  );
}

function Row({ t, active, onActive }: { t: Todo; active: boolean; onActive: () => void }) {
  const controls = useDragControls();
  const toggle = useTodo((s) => s.toggle);
  const remove = useTodo((s) => s.remove);
  const setEst = useTodo((s) => s.setEst);
  const tag = tagLabel(t.tag);
  return (
    <Reorder.Item
      value={t.id}
      dragListener={false}
      dragControls={controls}
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, x: 24, transition: { duration: 0.2 } }}
      className={cn("group relative flex items-start gap-2 rounded-md border px-2.5 py-2.5 transition-colors", active ? "border-lavender/45 bg-lavender/12 shadow-[0_0_24px_-8px_rgba(201,184,255,0.6)]" : "border-white/8 bg-white/[0.03] hover:bg-white/[0.06]")}
    >
      <button type="button" aria-label={`Geser ${t.text}`} onPointerDown={(e) => controls.start(e)} className="mt-0.5 cursor-grab touch-none text-white/25 hover:text-white/60 active:cursor-grabbing">
        <GripVertical className="h-4 w-4" />
      </button>
      <button type="button" role="checkbox" aria-checked={false} aria-label={`Selesaikan ${t.text}`} onClick={() => toggle(t.id)} className="mt-0.5 flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full border-2 border-white/35 transition-colors hover:border-lavender hover:bg-lavender/20" />
      <button type="button" onClick={onActive} className="min-w-0 flex-1 text-left" aria-label={active ? `${t.text}, sedang dikerjakan` : `Kerjakan ${t.text}`}>
        <span className="block text-[13px] font-medium leading-snug">{t.text}</span>
        <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-white/45">
          {active && <span className="font-semibold text-lavender">● sedang dikerjakan</span>}
          {tag && <span className="truncate">{tag}</span>}
          {t.day !== today() && <span className="text-[#f2c46d]">dari kemarin</span>}
        </span>
      </button>
      <span className="mt-1 shrink-0 text-white/70">
        <Dots t={t} onEst={(n) => setEst(t.id, n === t.est && n > 1 ? n - 1 : n)} />
      </span>
      <button type="button" onClick={() => remove(t.id)} aria-label={`Hapus ${t.text}`} className="mt-0.5 shrink-0 rounded-full p-0.5 text-white/30 opacity-0 transition-opacity hover:text-white group-hover:opacity-100 focus-visible:opacity-100">
        <X className="h-3.5 w-3.5" />
      </button>
    </Reorder.Item>
  );
}

/**
 * Daftar Sesi di samping timer. Tugas aktif otomatis menjadi "sedang
 * mengerjakan" yang terlihat di mejamu; sesi fokus yang tuntas menambah titik.
 */
export function DaftarSesi() {
  useHydrateTodo();
  const items = useTodo((s) => s.items);
  const activeId = useTodo((s) => s.activeId);
  const credited = useTodo((s) => s.credited);
  const { add, setActive, reorder, toggle, dismissCredit, clearFinished } = useTodo.getState();
  const setTask = useStudio((s) => s.setTask);
  const task = useStudio((s) => s.task);
  // durasi siklus yang sedang berlaku: jadwal tempat, atau timer rumah
  const fokusMin = useStudio((s) => (s.mode === "rumah" ? s.timer.fokus : tempatOf(s.tempat).fokus));
  const restMin = useStudio((s) => (s.mode === "rumah" ? s.timer.istirahat : tempatOf(s.tempat).istirahat));
  const phase = useStudio((s) => s.phase);
  const tags = useTagOptions();
  const now = useSlowNow(30_000);
  const [draft, setDraft] = useState("");
  const [est, setEstDraft] = useState(1);
  const [tag, setTag] = useState("");
  const [showDone, setShowDone] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const open = items.filter((t) => !t.finished);
  const done = items.filter((t) => t.finished);
  const active = open.find((t) => t.id === activeId);
  const spent = items.reduce((n, t) => n + t.spent, 0);
  const eta = now == null ? null : finishEstimate(items, fokusMin * 60, restMin * 60, now);
  const creditedTask = credited && items.find((t) => t.id === credited.id && !t.finished);
  const prompt = creditedTask && now != null && now - credited.at < 10 * 60_000;

  // tugas aktif menjadi "sedang mengerjakan" yang dilihat orang lain
  const lastActive = useRef<string | null>(null);
  useEffect(() => {
    if (!active || lastActive.current === active.id) return;
    lastActive.current = active.id;
    if (task !== active.text) setTask(active.text);
  }, [active, task, setTask]);

  const submit = () => {
    const p = parseTodo(draft);
    if (!p.text) return;
    add(draft, /[~x×]\d+\s*$/i.test(draft) ? p.est : est, tag || undefined);
    setDraft("");
    setEstDraft(1);
    input.current?.focus();
  };

  return (
    <section aria-label="Daftar sesi" className="sh-kartu p-4">
      <div className="flex items-baseline justify-between gap-2">
        <p className="eyebrow text-lavender">Daftar sesi</p>
        <p className="tabular text-[11px] text-white/50">
          {done.length}/{items.length} selesai · {spent} sesi
        </p>
      </div>
      {eta && <p className="mt-1 text-[12px] text-white/45">Sisa {eta.sessions} sesi · selesai sekitar <b className="tabular font-semibold text-white/75">{eta.at}</b></p>}

      <AnimatePresence>
        {prompt && creditedTask && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="overflow-hidden">
            <div className="mt-3 rounded-md border border-[#5fd3a2]/35 bg-[#5fd3a2]/10 p-3" role="status">
              <p className="text-[13px] font-semibold">Satu sesi tuntas{phase === "istirahat" ? ", saatnya rehat" : ""}.</p>
              <p className="mt-0.5 flex items-center gap-2 text-[12px] text-white/70">
                <span className="truncate">{creditedTask.text}</span>
                <Dots t={creditedTask} size="sm" />
              </p>
              <div className="mt-2.5 flex gap-2">
                <button type="button" onClick={() => toggle(creditedTask.id)} className="h-8 rounded-full bg-[#5fd3a2] px-3 text-[12px] font-semibold text-night">Tandai selesai</button>
                <button type="button" onClick={dismissCredit} className="h-8 rounded-full px-3 text-[12px] font-semibold text-white/70 hover:bg-white/10">
                  {creditedTask.spent >= creditedTask.est ? "Butuh satu sesi lagi" : "Lanjut nanti"}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <form
        className="mt-3"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <div className="flex items-center gap-2 rounded-full border border-white/15 bg-white/5 py-1 pl-4 pr-1 focus-within:border-lavender">
          <input ref={input} value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={90} placeholder="Tambah tugas…" aria-label="Tugas baru" className="h-8 min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-white/35" />
          <button type="submit" aria-label="Tambah ke daftar" disabled={!draft.trim()} className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-lavender text-night transition-opacity disabled:opacity-30">
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <div className="mt-2 flex flex-wrap items-center gap-2 px-1 text-[11px] text-white/50">
          <span className="flex items-center gap-1" role="group" aria-label="Perkiraan sesi">
            {[1, 2, 3, 4].map((n) => (
              <button key={n} type="button" aria-pressed={est === n} onClick={() => setEstDraft(n)} className={cn("tabular h-6 min-w-6 rounded-full px-1.5 font-semibold transition-colors", est === n ? "bg-white/15 text-white" : "hover:text-white")}>
                {n}
              </button>
            ))}
            <span className="ml-0.5">sesi</span>
          </span>
          {tags.length > 0 && (
            <select value={tag} onChange={(e) => setTag(e.target.value)} aria-label="Untuk proyek" className="h-6 max-w-[150px] rounded-full border border-white/12 bg-transparent px-2 text-[11px] text-white/70 outline-none [&>option]:text-ink">
              <option value="">Pribadi</option>
              {tags.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
            </select>
          )}
        </div>
      </form>

      {open.length > 0 ? (
        <Reorder.Group axis="y" values={open.map((t) => t.id)} onReorder={reorder} className="mt-3 space-y-1.5">
          <AnimatePresence initial={false}>
            {open.map((t) => (
              <Row key={t.id} t={t} active={t.id === activeId} onActive={() => setActive(t.id)} />
            ))}
          </AnimatePresence>
        </Reorder.Group>
      ) : (
        <p className="mt-4 rounded-md border border-dashed border-white/12 px-4 py-5 text-center text-[12px] text-white/45">
          {done.length ? "Semua tugas beres. Istirahat yang layak." : "Tulis 1 sampai 3 hal untuk sesi ini. Tambah ~2 di akhir untuk perkiraan 2 sesi."}
        </p>
      )}

      {done.length > 0 && (
        <div className="mt-3 border-t border-white/8 pt-2">
          <button type="button" onClick={() => setShowDone((v) => !v)} aria-expanded={showDone} className="flex w-full items-center justify-between py-1 text-[12px] font-semibold text-white/55 hover:text-white">
            Selesai hari ini ({done.length})
            <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", showDone && "rotate-180")} />
          </button>
          <AnimatePresence initial={false}>
            {showDone && (
              <motion.ul initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                {done.map((t) => (
                  <li key={t.id} className="flex items-center gap-2 py-1.5">
                    <button type="button" role="checkbox" aria-checked aria-label={`Batalkan selesai ${t.text}`} onClick={() => toggle(t.id)} className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full bg-[#5fd3a2] text-night">
                      <Check className="h-3 w-3" strokeWidth={3} />
                    </button>
                    <span className="min-w-0 flex-1 truncate text-[12px] text-white/50 line-through">{t.text}</span>
                    <Dots t={t} size="sm" />
                  </li>
                ))}
                <li>
                  <button type="button" onClick={clearFinished} className="mt-1 text-[11px] font-semibold text-white/45 hover:text-white">Bersihkan yang selesai</button>
                </li>
              </motion.ul>
            )}
          </AnimatePresence>
        </div>
      )}
    </section>
  );
}
