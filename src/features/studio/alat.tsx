"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { BookOpen, Check, Droplet, Eye, Plus, StickyNote, Trash2, Wind } from "lucide-react";
import { KaryaArt } from "@/components/art/KaryaArt";
import { findCreator } from "@/lib/data/creators";
import { getKarya } from "@/lib/data/karya";
import { cn } from "@/lib/utils";
import { useSlowNow } from "./parts";
import { useStudio } from "./store";
import { JudulKartu, Kartu } from "./suasana/Panggung";

/*
 * Alat kecil di tiap tempat: target hari ini (di kereta: stasiun tujuan),
 * rak baca perpustakaan, mesin kopi, air putih, peregangan, papan tempel.
 * Semua catatan pribadi disimpan di peramban ini per hari; tidak ada yang
 * dikirim ke server kecuali kehadiran.
 */

const dayKey = () => new Date().toISOString().slice(0, 10);

/** State di localStorage, dibaca setelah hidrasi supaya HTML server dan klien sama. */
export function useStored<T>(key: string, initial: T, daily = false) {
  const full = daily ? `${key}:${dayKey()}` : key;
  const [v, setV] = useState<T>(initial);
  const loaded = useRef(false);
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        const raw = localStorage.getItem(full);
        if (raw) setV(JSON.parse(raw));
      } catch {}
      loaded.current = true;
    }, 0);
    return () => window.clearTimeout(t);
  }, [full]);
  useEffect(() => {
    if (!loaded.current) return;
    try {
      localStorage.setItem(full, JSON.stringify(v));
    } catch {}
  }, [full, v]);
  return [v, setV] as const;
}

// ── Target hari ini / stasiun tujuan ──────────────────────────────────

interface Goal {
  id: string;
  text: string;
  done: boolean;
}

export function TargetHariIni({ i = 0, kereta = false }: { i?: number; kereta?: boolean }) {
  const [goals, setGoals] = useStored<Goal[]>("zavora-studio-target", [], true);
  const [text, setText] = useState("");
  const done = goals.filter((g) => g.done).length;
  const all = goals.length > 0 && done === goals.length;
  return (
    <Kartu i={i}>
      <JudulKartu aside={goals.length ? `${done}/${goals.length}` : undefined}>{kereta ? "Stasiun tujuan" : "Target hari ini"}</JudulKartu>
      {kereta ? (
        <div className="relative mt-4 h-2">
          <span className="absolute inset-x-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full bg-white/10" />
          <motion.span className="absolute left-0 top-1/2 h-[3px] -translate-y-1/2 rounded-full sh-tombol" animate={{ width: goals.length ? `${(done / goals.length) * 100}%` : "0%" }} transition={{ type: "spring", stiffness: 140, damping: 20 }} />
          {goals.map((g, n) => (
            <span key={g.id} className={cn("absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2", g.done ? "border-transparent sh-tombol" : "border-white/40 bg-[#05060f]")} style={{ left: `${((n + 1) / goals.length) * 100}%` }} />
          ))}
          <motion.span className="absolute top-1/2 -translate-x-1/2 -translate-y-[130%] text-[15px]" animate={{ left: goals.length ? `${(done / goals.length) * 100}%` : "0%" }} transition={{ type: "spring", stiffness: 140, damping: 20 }} aria-hidden>
            🚆
          </motion.span>
        </div>
      ) : (
        <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/8">
          <motion.div className="h-full rounded-full sh-tombol" animate={{ width: goals.length ? `${(done / goals.length) * 100}%` : "0%" }} transition={{ type: "spring", stiffness: 140, damping: 20 }} />
        </div>
      )}
      <ul className="mt-3 space-y-1.5">
        <AnimatePresence initial={false}>
          {goals.map((g, n) => (
            <motion.li key={g.id} layout initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 8 }} className="group flex items-center gap-2.5">
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-lg px-1 py-1 hover:bg-white/5">
                <input type="checkbox" checked={g.done} onChange={() => setGoals((l) => l.map((x) => (x.id === g.id ? { ...x, done: !x.done } : x)))} className="peer sr-only" />
                <span className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-white", g.done ? "border-transparent sh-tombol" : "border-white/25")}>{g.done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</span>
                <span className={cn("truncate text-[14px] transition-colors", g.done ? "text-white/40 line-through" : "text-white/85")}>
                  {kereta && <span className="tabular mr-1.5 text-white/35">St. {n + 1}</span>}
                  {g.text}
                </span>
              </label>
              <button type="button" onClick={() => setGoals((l) => l.filter((x) => x.id !== g.id))} aria-label={`Hapus target ${g.text}`} className="h-7 w-7 shrink-0 items-center justify-center rounded-full text-white/35 hover:bg-white/10 hover:text-white group-hover:inline-flex sm:hidden">
                <Trash2 className="mx-auto h-3.5 w-3.5" />
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {all && <p className="mt-2 text-[13px] font-semibold sh-aksen">{kereta ? "Sampai di stasiun terakhir. Perjalanan yang bagus 🎉" : "Semua target tercapai. Hari yang bagus 🎉"}</p>}
      {goals.length < 6 && (
        <form
          className="mt-3 flex items-center gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const t = text.trim();
            if (!t) return;
            setGoals((l) => [...l, { id: `${Date.now()}`, text: t, done: false }]);
            setText("");
          }}
        >
          <label htmlFor="target-baru" className="sr-only">
            {kereta ? "Stasiun berikutnya" : "Target baru"}
          </label>
          <input id="target-baru" value={text} onChange={(e) => setText(e.target.value)} maxLength={60} placeholder={kereta ? "Stasiun berikutnya: mis. bab 3 selesai" : goals.length ? "Satu lagi?" : "Mis. selesaikan line art halaman 3"} className="h-9 min-w-0 flex-1 rounded-full border border-white/12 bg-white/5 px-3.5 text-[13px] outline-none placeholder:text-white/30 focus:border-[color:var(--sh-accent)]" />
          <button type="submit" aria-label="Tambah target" disabled={!text.trim()} className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/15 disabled:opacity-30">
            <Plus className="h-4 w-4" />
          </button>
        </form>
      )}
    </Kartu>
  );
}

// ── Perpustakaan: rak bersama & kartu pinjam ──────────────────────────

const RAK = ["t-stasiun-tugu", "t-peta-belum-selesai", "b-kos-angker", "b-zine-hujan", "k-gadis-payung", "a-tongkonan"];
const KUTIPAN = [
  ["Inspirasi itu untuk amatir. Sisanya dari kita muncul dan bekerja.", "Chuck Close"],
  ["Kerjakan yang kecil setiap hari. Yang besar akan datang sendiri.", "pepatah studio"],
  ["Selesai lebih baik daripada sempurna.", "dinding kantor mana saja"],
  ["Membaca adalah bercakap dengan orang-orang terbaik dari abad-abad lalu.", "Descartes"],
];

export function RakBaca({ i = 0 }: { i?: number }) {
  const setTask = useStudio((s) => s.setTask);
  const [pinjam, setPinjam] = useStored<{ id: string; at: number } | null>("zavora-studio-pinjam", null, true);
  const books = useMemo(() => RAK.map((id) => getKarya(id)).filter((k): k is NonNullable<typeof k> => !!k), []);
  const borrowed = books.find((b) => b.id === pinjam?.id);
  return (
    <Kartu i={i}>
      <JudulKartu aside={`${books.length} judul`}>
        <BookOpen className="h-3.5 w-3.5" /> Rak bersama
      </JudulKartu>
      <ul className="mt-4 grid grid-cols-3 gap-3 sm:grid-cols-6">
        {books.map((b, n) => {
          const mine = pinjam?.id === b.id;
          return (
            <motion.li key={b.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: n * 0.05 }} className="group">
              <button
                type="button"
                onClick={() => {
                  setPinjam(mine ? null : { id: b.id, at: Date.now() });
                  if (!mine) setTask(`membaca ${b.title}`.slice(0, 80));
                }}
                aria-pressed={mine}
                aria-label={mine ? `Kembalikan ${b.title}` : `Pinjam ${b.title}`}
                className="block w-full text-left"
              >
                <span className={cn("relative block overflow-hidden rounded-md ring-1 transition-all duration-500 [transform:perspective(700px)_rotateY(-10deg)] group-hover:[transform:perspective(700px)_rotateY(0deg)_translateY(-4px)]", mine ? "ring-2 ring-[color:var(--sh-accent)]" : "ring-white/10")}>
                  <KaryaArt karya={b} ratio={3 / 4} fit="cover" className="aspect-[3/4] w-full" grain={false} />
                  <span aria-hidden className="absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-black/45 to-transparent" />
                </span>
                <span className="mt-1.5 block truncate text-[12px] font-semibold">{b.title}</span>
                <span className="block truncate text-[11px] text-white/45">{mine ? "Dipinjam" : (findCreator(b.owner)?.name ?? b.owner)}</span>
              </button>
            </motion.li>
          );
        })}
      </ul>
      {borrowed && (
        <div className="relative mt-4 rounded-md border border-dashed border-[color:var(--sh-accent)]/40 bg-black/20 p-4 font-mono text-[12px] text-white/70">
          <p>JUDUL · {borrowed.title}</p>
          <p className="mt-1">PEMINJAM · Kamu</p>
          <p className="mt-1">TANGGAL · {new Date(pinjam!.at).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}</p>
          <Link href={`/k/${borrowed.id}`} className="mt-2 inline-block font-sans text-[12px] font-semibold sh-aksen hover:underline">
            Buka karyanya
          </Link>
          <span key={borrowed.id} className="absolute right-3 top-3 rounded-md border-2 border-[#ff9ab0] px-2 py-0.5 text-[12px] font-bold tracking-widest text-[#ff9ab0] motion-safe:animate-[stamp-in_0.5s_ease-out_both]" style={{ transform: "rotate(-10deg)" }}>
            DIPINJAM
          </span>
        </div>
      )}
    </Kartu>
  );
}

export function Kutipan({ i = 0 }: { i?: number }) {
  const now = useSlowNow(60_000);
  const q = KUTIPAN[now == null ? 0 : Math.floor(now / 3_600_000) % KUTIPAN.length];
  return (
    <Kartu i={i}>
      <blockquote className="font-display text-[1.25rem] font-light italic leading-snug text-white/85">&ldquo;{q[0]}&rdquo;</blockquote>
      <p className="mt-2 text-[12px] text-white/40">{q[1]}</p>
    </Kartu>
  );
}

// ── Kafe & meja kerja: kopi ────────────────────────────────────────────

export function Kopi({ i = 0 }: { i?: number }) {
  const [cups, setCups] = useStored<number>("zavora-studio-kopi", 0, true);
  const [brewing, setBrewing] = useState(false);
  const brew = () => {
    if (brewing) return;
    setBrewing(true);
    window.setTimeout(() => {
      setBrewing(false);
      setCups((c) => c + 1);
    }, 2600);
  };
  return (
    <Kartu i={i} className="flex items-center gap-5">
      <div className="relative h-24 w-20 shrink-0" aria-hidden>
        <span className="absolute inset-x-1 top-0 h-8 rounded-t-xl bg-[#3a3160]" />
        <span className="absolute left-1/2 top-8 h-3 w-1.5 -translate-x-1/2 bg-[#2a2142]" />
        {brewing && <span className="absolute left-1/2 top-11 h-5 w-[3px] -translate-x-1/2 rounded-full bg-[#8a5a3c]" />}
        <span className="absolute bottom-0 left-1/2 h-10 w-12 -translate-x-1/2 overflow-hidden rounded-b-xl rounded-t-sm border-2 border-white/30">
          <span key={brewing ? "seduh" : "siap"} className={cn("absolute inset-x-0 bottom-0 h-full origin-bottom bg-[#8a5a3c]", brewing ? "motion-safe:animate-[cup-fill_2.6s_ease-in_both]" : cups ? "" : "scale-y-0")} />
        </span>
        {!brewing && cups > 0 && (
          <span className="studio-steam absolute -top-1 left-1/2 -translate-x-1/2">
            <svg width="24" height="16" viewBox="0 0 24 16" fill="none" stroke="#e9e6f5" strokeOpacity=".6" strokeWidth="1.5" strokeLinecap="round">
              <path d="M8 14c-3-4 3-6 0-11" />
              <path d="M16 14c-3-4 3-6 0-11" style={{ animationDelay: "0.9s" }} />
            </svg>
          </span>
        )}
      </div>
      <div className="min-w-0">
        <p className="text-[15px] font-semibold">Pesan kopi</p>
        <p className="mt-0.5 text-[13px] text-white/55">{brewing ? "Barista sedang menyeduh…" : cups ? `${cups} cangkir hari ini. ${cups >= 3 ? "Mungkin air putih dulu? 😄" : "Nikmati pelan-pelan."}` : "Istirahat lebih enak dengan secangkir kopi virtual."}</p>
        <button type="button" onClick={brew} disabled={brewing} className="mt-3 h-9 rounded-full px-4 text-[13px] font-semibold sh-tombol disabled:opacity-50">
          {brewing ? "Menyeduh…" : "Seduh kopi"}
        </button>
      </div>
    </Kartu>
  );
}

export function Air({ i = 0 }: { i?: number }) {
  const [glasses, setGlasses] = useStored<number>("zavora-studio-air", 0, true);
  return (
    <Kartu i={i}>
      <JudulKartu aside={`${glasses}/8 gelas`}>
        <Droplet className="h-3.5 w-3.5" /> Air putih
      </JudulKartu>
      <div className="mt-3 flex gap-1.5">
        {Array.from({ length: 8 }, (_, n) => (
          <button key={n} type="button" onClick={() => setGlasses(n < glasses ? n : n + 1)} aria-label={`${n + 1} gelas`} aria-pressed={n < glasses} className="relative h-10 flex-1 overflow-hidden rounded-b-lg rounded-t-sm border border-white/20 transition-transform hover:-translate-y-0.5">
            <motion.span className="absolute inset-x-0 bottom-0 bg-[#8fc6ff]/70" initial={false} animate={{ height: n < glasses ? "80%" : "0%" }} transition={{ type: "spring", stiffness: 160, damping: 18 }} />
          </button>
        ))}
      </div>
      <p className="mt-2 text-[12px] text-white/45">{glasses >= 8 ? "Target air hari ini tercapai 💧" : "Ketuk gelas setiap kali minum."}</p>
    </Kartu>
  );
}

// ── Peregangan terpandu (untuk fase istirahat) ─────────────────────────

const STRETCH = [
  { id: "napas", icon: Wind, title: "Napas kotak", body: "Tarik 4 detik, tahan, hembus 4 detik.", secs: 48 },
  { id: "mata", icon: Eye, title: "20-20-20", body: "Lihat benda sejauh 6 meter selama 20 detik.", secs: 20 },
  { id: "leher", icon: Wind, title: "Putar bahu", body: "Putar bahu ke belakang pelan, 10 kali.", secs: 30 },
] as const;

export function Peregangan({ i = 0 }: { i?: number }) {
  const [active, setActive] = useState<(typeof STRETCH)[number]["id"] | null>(null);
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!active) return;
    const t = window.setInterval(() => setLeft((l) => (l <= 1 ? 0 : l - 1)), 1000);
    return () => window.clearInterval(t);
  }, [active]);
  useEffect(() => {
    if (active && left === 0) {
      const t = window.setTimeout(() => setActive(null), 600);
      return () => window.clearTimeout(t);
    }
  }, [active, left]);
  const cur = STRETCH.find((s) => s.id === active);
  const phase = cur?.id === "napas" ? (["Tarik", "Tahan", "Hembus", "Tahan"][Math.floor(((cur.secs - left) % 16) / 4)] ?? "Tarik") : null;
  return (
    <Kartu i={i}>
      <JudulKartu>Peregangan terpandu</JudulKartu>
      <AnimatePresence mode="wait">
        {cur ? (
          <motion.div key="on" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="mt-4 flex flex-col items-center py-2 text-center">
            <div className="relative flex h-32 w-32 items-center justify-center">
              <span className={cn("absolute inset-0 rounded-full bg-[color:var(--sh-accent)]/20", cur.id === "napas" && "motion-safe:animate-[breathe-guide_16s_ease-in-out_infinite]")} style={cur.id === "napas" ? undefined : { transform: `scale(${0.55 + 0.45 * (left / cur.secs)})`, transition: "transform 1s linear" }} />
              <span className="absolute inset-3 rounded-full border border-[color:var(--sh-accent)]/40" />
              <span className="relative">
                <span className="tabular block text-[2rem] font-light leading-none">{left}</span>
                <span className="mt-1 block text-[12px] font-semibold sh-aksen">{phase ?? cur.title}</span>
              </span>
            </div>
            <p className="mt-3 text-[13px] text-white/60">{cur.body}</p>
            <button type="button" onClick={() => setActive(null)} className="mt-3 h-8 rounded-full px-3 text-[12px] font-semibold text-white/55 hover:text-white">
              Berhenti
            </button>
          </motion.div>
        ) : (
          <motion.ul key="off" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="mt-3 space-y-2">
            {STRETCH.map((s) => (
              <li key={s.id}>
                <button
                  type="button"
                  onClick={() => {
                    setLeft(s.secs);
                    setActive(s.id);
                  }}
                  className="flex w-full items-center gap-3 rounded-xl border border-white/8 px-3 py-2.5 text-left transition-colors hover:bg-white/[0.04]"
                >
                  <s.icon className="h-4 w-4 shrink-0 sh-aksen" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-semibold">{s.title}</span>
                    <span className="block truncate text-[12px] text-white/45">{s.body}</span>
                  </span>
                  <span className="tabular text-[12px] text-white/40">{s.secs}s</span>
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </Kartu>
  );
}

// ── Meja kerja: papan tempel ───────────────────────────────────────────

interface Note {
  id: string;
  text: string;
  color: string;
  x: number;
  y: number;
}
const NOTE_COLORS = ["#f2c46d", "#ff9ab0", "#7bd8b4", "#c9b8ff", "#9bb4ff"];

export function PapanTempel({ kode, i = 0 }: { kode: string; i?: number }) {
  const [notes, setNotes] = useStored<Note[]>(`zavora-rumah-papan:${kode}`, [
    { id: "n1", text: "Satu hal dulu, sampai selesai", color: "#7bd8b4", x: 6, y: 12 },
    { id: "n2", text: "Istirahat = jauh dari layar", color: "#f2c46d", x: 44, y: 38 },
  ]);
  const [draft, setDraft] = useState("");
  const board = useRef<HTMLDivElement>(null);
  return (
    <Kartu i={i}>
      <JudulKartu aside="seret untuk memindah">
        <StickyNote className="h-3.5 w-3.5" /> Papan tempel
      </JudulKartu>
      <div ref={board} className="relative mt-3 h-[220px] overflow-hidden rounded-xl bg-white/[0.04] [background-image:radial-gradient(rgba(255,255,255,0.08)_1px,transparent_1px)] [background-size:18px_18px]">
        {notes.map((n) => (
          <motion.div
            key={n.id}
            drag
            dragConstraints={board}
            dragMomentum={false}
            whileDrag={{ scale: 1.06, rotate: 0, zIndex: 10 }}
            onDragEnd={(_, info) => {
              const el = board.current;
              if (!el) return;
              const r = el.getBoundingClientRect();
              setNotes((l) => l.map((x) => (x.id === n.id ? { ...x, x: Math.max(0, Math.min(72, x.x + (info.offset.x / r.width) * 100)), y: Math.max(0, Math.min(70, x.y + (info.offset.y / r.height) * 100)) } : x)));
            }}
            className="group absolute w-[132px] cursor-grab rounded-md p-2.5 text-[12px] font-medium leading-snug text-night shadow-[0_10px_20px_-8px_rgba(0,0,0,0.6)] active:cursor-grabbing"
            style={{ left: `${n.x}%`, top: `${n.y}%`, background: n.color, rotate: `${(n.id.charCodeAt(n.id.length - 1) % 7) - 3}deg` }}
          >
            {n.text}
            <button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={() => setNotes((l) => l.filter((x) => x.id !== n.id))} aria-label={`Lepas catatan ${n.text}`} className="absolute -right-2 -top-2 hidden h-5 w-5 items-center justify-center rounded-full bg-night text-[11px] text-white group-hover:flex">
              ×
            </button>
          </motion.div>
        ))}
      </div>
      <form
        className="mt-3 flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const t = draft.trim();
          if (!t) return;
          setNotes((l) => [...l.slice(-11), { id: `n${Date.now()}`, text: t, color: NOTE_COLORS[l.length % NOTE_COLORS.length], x: 8 + Math.random() * 55, y: 8 + Math.random() * 50 }]);
          setDraft("");
        }}
      >
        <label htmlFor="catatan-baru" className="sr-only">
          Catatan baru
        </label>
        <input id="catatan-baru" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={60} placeholder="Tulis ide, tempel di papan" className="h-9 min-w-0 flex-1 rounded-full border border-white/12 bg-white/5 px-3.5 text-[13px] outline-none placeholder:text-white/30 focus:border-[color:var(--sh-accent)]" />
        <button type="submit" disabled={!draft.trim()} className="h-9 rounded-full bg-white/10 px-3.5 text-[13px] font-semibold hover:bg-white/15 disabled:opacity-30">
          Tempel
        </button>
      </form>
    </Kartu>
  );
}
