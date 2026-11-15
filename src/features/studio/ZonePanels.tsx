"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { BookOpen, Check, Copy, Droplet, Eye, Plus, Send, StickyNote, Trash2, Wind } from "lucide-react";
import { KaryaArt } from "@/components/art/KaryaArt";
import { Avatar } from "@/components/ui/primitives";
import { findCreator } from "@/lib/data/creators";
import { getKarya } from "@/lib/data/karya";
import { canChat, type ZoneId } from "@/lib/studio/protocol";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";
import { Desk, useSeats, useSlowNow } from "./parts";
import { recentNews } from "./residents";
import { peerStatusOf, useStudio } from "./store";
import { useAmbient } from "./useAmbient";
import { myPeerId, sendChat } from "./useStudioRoom";
import { TABLES, ZONE, ZONES } from "./zones";

/*
 * Panel per zona. Setiap zona punya alat sendiri (target harian, rak baca,
 * meja topik, papan tempel, mesin kopi), dan semua catatan pribadi disimpan
 * di peramban ini per hari. Tidak ada yang dikirim ke server kecuali
 * kehadiran, sapaan, dan obrolan.
 */

// ── Util ──────────────────────────────────────────────────────────────

const dayKey = () => new Date().toISOString().slice(0, 10);

/** State yang disimpan di localStorage. Dibaca setelah hidrasi supaya HTML server dan klien sama. */
function useStored<T>(key: string, initial: T, daily = false) {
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

function usePeopleIn(zone: ZoneId) {
  const room = useStudio((s) => s.room);
  const now = useSlowNow();
  const seats = useSeats(room, now);
  return useMemo(() => seats.filter((s) => s.zone === zone), [seats, zone]);
}

export function useZoneCounts() {
  const room = useStudio((s) => s.room);
  const myZone = useStudio((s) => s.zone);
  const now = useSlowNow();
  const seats = useSeats(room, now);
  return useMemo(() => {
    const c = Object.fromEntries(ZONES.map((z) => [z.id, 0])) as Record<ZoneId, number>;
    let meCounted = false;
    for (const s of seats) {
      c[s.zone]++;
      if (s.me) meCounted = true;
    }
    if (!meCounted) c[myZone]++;
    return c;
  }, [seats, myZone]);
}

function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cn("rounded-[var(--radius-lg)] border border-white/10 bg-white/[0.03] p-5", className)}>{children}</section>;
}

function Title({ children, aside }: { children: ReactNode; aside?: ReactNode }) {
  return (
    <p className="eyebrow flex items-center justify-between gap-3 text-white/45">
      <span className="flex items-center gap-2">{children}</span>
      {aside && <span className="tabular normal-case tracking-normal">{aside}</span>}
    </p>
  );
}

// ── Tab zona ─────────────────────────────────────────────────────────

export function ZoneTabs() {
  const zone = useStudio((s) => s.zone);
  const setZone = useStudio((s) => s.setZone);
  const counts = useZoneCounts();
  return (
    <div className="no-scrollbar mt-3 flex gap-1.5 overflow-x-auto" role="group" aria-label="Pilih zona">
      {ZONES.map((z) => (
        <button
          key={z.id}
          type="button"
          onClick={() => setZone(z.id)}
          aria-pressed={zone === z.id}
          className={cn(
            "relative flex h-10 shrink-0 items-center gap-2 rounded-full border px-3.5 text-[13px] font-semibold transition-colors",
            zone === z.id ? "border-white/25 bg-white/12 text-white" : "border-white/8 text-white/60 hover:bg-white/5 hover:text-white",
          )}
        >
          <span aria-hidden>{z.icon}</span>
          {z.name}
          <span className="tabular rounded-full bg-white/10 px-1.5 text-[11px] text-white/70">{counts[z.id]}</span>
          {zone === z.id && <motion.span layoutId="zone-tab" className="absolute inset-x-4 -bottom-px h-[2px] rounded-full" style={{ background: z.hue }} />}
        </button>
      ))}
    </div>
  );
}

function ZoneHeader({ zone }: { zone: ZoneId }) {
  const z = ZONE[zone];
  const n = usePeopleIn(zone).length;
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="flex items-center gap-2.5 text-[1.6rem] font-medium tracking-[-0.025em]">
          <span aria-hidden>{z.icon}</span> {z.name}
        </p>
        <p className="mt-1 max-w-xl text-[14px] text-white/55">{z.tagline}</p>
      </div>
      <div className="flex items-center gap-2 text-[12.5px]">
        <span className="rounded-full border px-3 py-1 font-semibold" style={{ borderColor: `${z.hue}55`, color: z.hue }}>
          {z.rule}
        </span>
        <span className="tabular text-white/45">{n} orang di sini</span>
      </div>
    </div>
  );
}

function People({ zone, quiet, title }: { zone: ZoneId; quiet?: boolean; title: string }) {
  const people = usePeopleIn(zone);
  const lit = people.filter((s) => s.focus).length;
  return (
    <section>
      <Title aside={`${lit} dari ${people.length} sedang fokus`}>{title}</Title>
      {people.length ? (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {people.map((s) => (
            <Desk key={s.id} seat={s} quiet={quiet} />
          ))}
        </ul>
      ) : (
        <p className="mt-4 rounded-2xl border border-dashed border-white/10 px-4 py-6 text-center text-[13.5px] text-white/45">Belum ada yang duduk di sini. Jadilah yang pertama.</p>
      )}
    </section>
  );
}

// ── Obrolan per zona ─────────────────────────────────────────────────

const PLACEHOLDER: Partial<Record<ZoneId, string>> = {
  kerja: "Cerita sedikit, sambil regangkan bahu",
  diskusi: "Ikut bicara di meja ini",
  meeting: "Catatan cepat untuk yang di ruangan",
  pantry: "Ngobrol santai sambil ngopi",
};

export function ZoneChat({ zone, title = "Obrolan ruang", children }: { zone: ZoneId; title?: string; children?: ReactNode }) {
  const events = useStudio((s) => s.events);
  const status = useStudio((s) => peerStatusOf(s));
  const online = useStudio((s) => s.online);
  const room = useStudio((s) => s.room);
  const now = useSlowNow(30_000);
  const [text, setText] = useState("");
  const list = useRef<HTMLUListElement>(null);
  const me = typeof window === "undefined" ? "" : myPeerId();
  const chats = useMemo(() => events.filter((e) => e.kind === "obrol" && (e.zone ?? "kerja") === zone).slice(-24), [events, zone]);
  const waves = useMemo(() => events.filter((e) => e.kind === "sapa" && e.to === me).slice(-3), [events, me]);
  const news = useMemo(() => (zone !== "kerja" || now == null ? [] : recentNews(room, now, 4)), [zone, room, now]);
  const open = canChat(zone, status);
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight });
  }, [chats.length]);
  return (
    <Card className="flex min-h-[280px] flex-col">
      <Title>{title}</Title>
      <ul ref={list} className="mt-3 max-h-[300px] flex-1 space-y-2 overflow-y-auto text-[13.5px]">
        {waves.map((e) => (
          <li key={e.seq} className="text-lavender">
            {e.fromName} menyapamu 👋
          </li>
        ))}
        {news.map((n) => (
          <li key={n.id} className="text-white/40">
            {n.text} <span className="tabular text-white/25">· {n.minutes} mnt lalu</span>
          </li>
        ))}
        {chats.map((e) => (
          <li key={e.seq}>
            <b className="font-semibold text-white/85">{e.from === me ? "Kamu" : e.fromName}</b> <span className="text-white/70">{e.text}</span>
          </li>
        ))}
        {!chats.length && !news.length && !waves.length && <li className="text-white/35">Belum ada obrolan. Buka dengan sapaan ringan.</li>}
      </ul>
      {children}
      {!open ? (
        <p className="mt-3 rounded-xl bg-white/5 px-3 py-2.5 text-[12.5px] text-white/50">Obrolan dibuka saat istirahat. Sekarang, sapa saja dari meja mereka, atau pindah ke Meja Diskusi.</p>
      ) : (
        <form
          className="mt-3 flex items-center gap-2 rounded-full border border-white/15 p-1 pl-3.5 focus-within:border-lavender"
          onSubmit={(e) => {
            e.preventDefault();
            if (!text.trim()) return;
            sendChat(text.trim());
            setText("");
          }}
        >
          <label htmlFor={`obrol-${zone}`} className="sr-only">
            Tulis pesan untuk ruang
          </label>
          <input id={`obrol-${zone}`} value={text} onChange={(e) => setText(e.target.value)} maxLength={140} placeholder={online ? PLACEHOLDER[zone] : "Menyambung ke ruang"} className="h-8 min-w-0 flex-1 bg-transparent text-[13.5px] outline-none placeholder:text-white/35" />
          <button type="submit" aria-label="Kirim pesan" disabled={!text.trim()} className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-lavender text-night disabled:opacity-30">
            <Send className="h-3.5 w-3.5" />
          </button>
        </form>
      )}
    </Card>
  );
}

// ── Ruang Kerja ──────────────────────────────────────────────────────

interface Goal {
  id: string;
  text: string;
  done: boolean;
}

function TargetHariIni() {
  const [goals, setGoals] = useStored<Goal[]>("zavora-studio-target", [], true);
  const [text, setText] = useState("");
  const done = goals.filter((g) => g.done).length;
  const all = goals.length > 0 && done === goals.length;
  return (
    <Card>
      <Title aside={goals.length ? `${done}/${goals.length}` : undefined}>Target hari ini</Title>
      <div className="mt-3 h-1 overflow-hidden rounded-full bg-white/8">
        <motion.div className="h-full rounded-full bg-[#f2c46d]" animate={{ width: goals.length ? `${(done / goals.length) * 100}%` : "0%" }} transition={{ type: "spring", stiffness: 140, damping: 20 }} />
      </div>
      <ul className="mt-3 space-y-1.5">
        <AnimatePresence initial={false}>
          {goals.map((g) => (
            <motion.li key={g.id} layout initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 8 }} className="group flex items-center gap-2.5">
              <label className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-lg px-1 py-1 hover:bg-white/5">
                <input type="checkbox" checked={g.done} onChange={() => setGoals((l) => l.map((x) => (x.id === g.id ? { ...x, done: !x.done } : x)))} className="peer sr-only" />
                <span className={cn("flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-lavender", g.done ? "border-[#f2c46d] bg-[#f2c46d] text-night" : "border-white/25")}>{g.done && <Check className="h-3.5 w-3.5" strokeWidth={3} />}</span>
                <span className={cn("truncate text-[14px] transition-colors", g.done ? "text-white/40 line-through" : "text-white/85")}>{g.text}</span>
              </label>
              <button type="button" onClick={() => setGoals((l) => l.filter((x) => x.id !== g.id))} aria-label={`Hapus target ${g.text}`} className="h-7 w-7 shrink-0 items-center justify-center rounded-full text-white/35 hover:bg-white/10 hover:text-white group-hover:inline-flex sm:hidden">
                <Trash2 className="mx-auto h-3.5 w-3.5" />
              </button>
            </motion.li>
          ))}
        </AnimatePresence>
      </ul>
      {all && <p className="mt-2 text-[13px] font-semibold text-[#f2c46d]">Semua target tercapai. Hari yang bagus 🎉</p>}
      {goals.length < 5 && (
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
            Target baru
          </label>
          <input id="target-baru" value={text} onChange={(e) => setText(e.target.value)} maxLength={60} placeholder={goals.length ? "Satu lagi?" : "Mis. selesaikan line art halaman 3"} className="h-9 min-w-0 flex-1 rounded-full border border-white/12 bg-white/5 px-3.5 text-[13.5px] outline-none placeholder:text-white/30 focus:border-lavender" />
          <button type="submit" aria-label="Tambah target" disabled={!text.trim()} className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/15 disabled:opacity-30">
            <Plus className="h-4 w-4" />
          </button>
        </form>
      )}
    </Card>
  );
}

function KerjaPanel() {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <People zone="kerja" title="Meja-meja yang menyala" />
      <div className="space-y-4">
        <TargetHariIni />
        <ZoneChat zone="kerja" />
      </div>
    </div>
  );
}

// ── Perpustakaan ─────────────────────────────────────────────────────

const RAK = ["t-stasiun-tugu", "t-peta-belum-selesai", "b-kos-angker", "b-zine-hujan", "k-gadis-payung", "a-tongkonan"];
const JALUR = [
  { t: "Dari nol ke ilustrasi karakter", d: "8 minggu · 24 karya komunitas" },
  { t: "Lo-fi pertamamu, dari kamar kos", d: "4 minggu · stem terbuka" },
  { t: "Godot untuk game jam", d: "6 minggu · devlog dari Jejak" },
];
const KUTIPAN = [
  ["Inspirasi itu untuk amatir. Sisanya dari kita muncul dan bekerja.", "Chuck Close"],
  ["Kerjakan yang kecil setiap hari. Yang besar akan datang sendiri.", "pepatah studio"],
  ["Selesai lebih baik daripada sempurna.", "dinding kantor mana saja"],
  ["Kreativitas adalah kecerdasan yang sedang bersenang-senang.", "sering dikaitkan ke Einstein"],
];

function Perpustakaan() {
  const setTask = useStudio((s) => s.setTask);
  const status = useStudio((s) => s.status);
  const mode = useStudio((s) => s.mode);
  const { kind, set } = useAmbient();
  const [pinjam, setPinjam] = useStored<{ id: string; at: number } | null>("zavora-studio-pinjam", null, true);
  const books = useMemo(() => RAK.map((id) => getKarya(id)).filter((k): k is NonNullable<typeof k> => !!k), []);
  const now = useSlowNow(60_000);
  const quote = KUTIPAN[now == null ? 0 : Math.floor(now / 3_600_000) % KUTIPAN.length];
  const borrowed = books.find((b) => b.id === pinjam?.id);
  const deep = () => {
    const st = useStudio.getState();
    if (st.mode === "bersama" || st.status === "jalan") return;
    st.setPreset("50");
    useStudio.getState().start();
  };
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-6">
        <Card>
          <Title aside={`${books.length} judul`}>
            <BookOpen className="h-3.5 w-3.5" /> Rak bersama
          </Title>
          <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {books.map((b, i) => {
              const mine = pinjam?.id === b.id;
              return (
                <motion.li key={b.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }} className="group">
                  <div className={cn("relative overflow-hidden rounded-xl ring-1 transition-all duration-500 [transform:perspective(700px)_rotateY(-8deg)] group-hover:[transform:perspective(700px)_rotateY(0deg)_translateY(-3px)]", mine ? "ring-[#9bb4ff]" : "ring-white/10")}>
                    <KaryaArt karya={b} ratio={3 / 4} fit="cover" className="aspect-[3/4] w-full" grain={false} />
                    <span aria-hidden className="absolute inset-y-0 left-0 w-2 bg-gradient-to-r from-black/40 to-transparent" />
                  </div>
                  <p className="mt-2 truncate text-[13px] font-semibold">{b.title}</p>
                  <p className="truncate text-[11.5px] text-white/45">{findCreator(b.owner)?.name ?? b.owner}</p>
                  <div className="mt-1.5 flex gap-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setPinjam({ id: b.id, at: Date.now() });
                        setTask(`membaca ${b.title}`.slice(0, 80));
                      }}
                      aria-pressed={mine}
                      className={cn("h-7 rounded-full px-2.5 text-[11.5px] font-semibold transition-colors", mine ? "bg-[#9bb4ff] text-night" : "bg-white/10 hover:bg-white/15")}
                    >
                      {mine ? "Dipinjam" : "Pinjam"}
                    </button>
                    <Link href={`/k/${b.id}`} className="inline-flex h-7 items-center rounded-full px-2 text-[11.5px] font-semibold text-white/55 hover:text-white">
                      Buka
                    </Link>
                  </div>
                </motion.li>
              );
            })}
          </ul>
        </Card>
        <Card>
          <Title>Jalur belajar</Title>
          <ul className="mt-3 divide-y divide-white/8">
            {JALUR.map((j) => (
              <li key={j.t} className="flex items-center justify-between gap-3 py-2.5">
                <span className="min-w-0">
                  <span className="block truncate text-[14px] font-semibold">{j.t}</span>
                  <span className="block text-[12px] text-white/45">{j.d}</span>
                </span>
                <Link href="/belajar" className="shrink-0 text-[12.5px] font-semibold text-[#9bb4ff] hover:underline">
                  Lihat
                </Link>
              </li>
            ))}
          </ul>
        </Card>
        <People zone="perpustakaan" quiet title="Sedang membaca & kerja dalam" />
      </div>
      <div className="space-y-4">
        <Card className="relative overflow-hidden">
          <Title>Kartu pinjam</Title>
          {borrowed ? (
            <div className="relative mt-3 rounded-xl border border-dashed border-[#9bb4ff]/40 bg-[#9bb4ff]/[0.06] p-4 font-mono text-[12px] text-white/70">
              <p>JUDUL · {borrowed.title}</p>
              <p className="mt-1">PEMINJAM · Kamu</p>
              <p className="mt-1">TANGGAL · {new Date(pinjam!.at).toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" })}</p>
              <span key={borrowed.id} className="absolute right-3 top-3 rounded-md border-2 border-[#ff9ab0] px-2 py-0.5 text-[12px] font-bold tracking-widest text-[#ff9ab0] motion-safe:animate-[stamp-in_0.5s_ease-out_both]" style={{ transform: "rotate(-10deg)" }}>
                DIPINJAM
              </span>
            </div>
          ) : (
            <p className="mt-3 text-[13.5px] text-white/50">Pinjam satu judul dari rak. Mejamu akan menunjukkan apa yang sedang kamu baca.</p>
          )}
        </Card>
        <Card>
          <Title>Kerja dalam</Title>
          <p className="mt-2 text-[13.5px] text-white/55">50 menit tanpa gangguan, 10 menit istirahat. Obrolan dan notifikasi di sini dimatikan.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={deep} disabled={mode === "bersama" || status === "jalan"} className="h-10 rounded-full bg-[#9bb4ff] px-4 text-[13.5px] font-semibold text-night disabled:opacity-40">
              Fokus 50 menit
            </button>
            <button type="button" onClick={() => set(kind === "halaman" ? null : "halaman")} aria-pressed={kind === "halaman"} className={cn("h-10 rounded-full border px-4 text-[13.5px] font-semibold", kind === "halaman" ? "border-[#9bb4ff] bg-[#9bb4ff]/15" : "border-white/15 hover:bg-white/5")}>
              Suara ruang baca
            </button>
          </div>
        </Card>
        <Card>
          <blockquote className="font-display text-[1.25rem] font-light italic leading-snug text-white/85">&ldquo;{quote[0]}&rdquo;</blockquote>
          <p className="mt-2 text-[12px] text-white/40">{quote[1]}</p>
        </Card>
        <p className="px-1 text-[12.5px] text-white/40">Perlu ngobrol? Meja Diskusi ada di sebelah. Di sini, sapaan berubah jadi anggukan.</p>
      </div>
    </div>
  );
}

// ── Meja Diskusi ─────────────────────────────────────────────────────

const PEMBUKA = ["Lagi ngerjain apa hari ini?", "Ada yang mau kritik cepat?", "Tips biar konsisten tiap hari?", "Tools favorit minggu ini?"];
const REAKSI = ["👏", "🔥", "💡", "😂", "🙏"];

function Diskusi() {
  const spot = useStudio((s) => s.spot);
  const setZone = useStudio((s) => s.setZone);
  const people = usePeopleIn("diskusi");
  const [floats, setFloats] = useState<{ id: number; e: string; x: number }[]>([]);
  const seq = useRef(0);
  const sendReaction = (e: string) => {
    const id = ++seq.current;
    setFloats((f) => [...f.slice(-8), { id, e, x: 10 + ((id * 37) % 80) }]);
    window.setTimeout(() => setFloats((f) => f.filter((x) => x.id !== id)), 1800);
    sendChat(e);
  };
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-4">
        <Title>Pilih meja</Title>
        <ul className="grid gap-3 md:grid-cols-3">
          {TABLES.map((t, n) => {
            const here = spot === t.id;
            const seated = Math.max(0, Math.round(people.length / TABLES.length) + ((n * 2) % 3) - 1);
            return (
              <li key={t.id}>
                <button
                  type="button"
                  onClick={() => setZone("diskusi", t.id)}
                  aria-pressed={here}
                  className={cn("flex h-full w-full flex-col rounded-2xl border p-4 text-left transition-all duration-300 hover:-translate-y-0.5", here ? "border-[#ff9ab0]/60 bg-[#ff9ab0]/10" : "border-white/10 bg-white/[0.03] hover:border-white/20")}
                >
                  <span className="text-[22px]" aria-hidden>
                    {n === 0 ? "🎨" : n === 1 ? "💸" : "🌧️"}
                  </span>
                  <span className="mt-2 text-[14.5px] font-semibold leading-snug">{t.topic}</span>
                  <span className="mt-3 flex items-center gap-2 text-[12px] text-white/50">
                    <Avatar handle={t.host} size={20} /> host {findCreator(t.host)?.name.split(" ")[0] ?? t.host} · {seated + (here ? 1 : 0)} duduk
                  </span>
                  <span className={cn("mt-3 text-[12.5px] font-semibold", here ? "text-[#ff9ab0]" : "text-white/70")}>{here ? "Kamu duduk di sini" : "Duduk di meja ini →"}</span>
                </button>
              </li>
            );
          })}
        </ul>
        <Card>
          <Title>Pembuka obrolan</Title>
          <div className="mt-3 flex flex-wrap gap-2">
            {PEMBUKA.map((p) => (
              <button key={p} type="button" onClick={() => sendChat(p)} className="h-8 rounded-full border border-white/12 px-3 text-[12.5px] text-white/75 transition-colors hover:border-[#ff9ab0]/50 hover:text-white">
                {p}
              </button>
            ))}
          </div>
        </Card>
        <People zone="diskusi" title="Di meja diskusi" />
      </div>
      <ZoneChat zone="diskusi" title={spot ? `Obrolan · ${TABLES.find((t) => t.id === spot)?.topic.split(":")[0] ?? "meja"}` : "Obrolan meja diskusi"}>
        <div className="relative mt-3 flex items-center gap-1">
          {REAKSI.map((e) => (
            <button key={e} type="button" onClick={() => sendReaction(e)} aria-label={`Kirim reaksi ${e}`} className="h-9 w-9 rounded-full text-[18px] transition-transform hover:scale-125 hover:bg-white/5 active:scale-95">
              {e}
            </button>
          ))}
          <span aria-hidden className="pointer-events-none absolute inset-x-0 bottom-full h-40">
            <AnimatePresence>
              {floats.map((f) => (
                <motion.span key={f.id} className="absolute bottom-0 text-[22px]" style={{ left: `${f.x}%` }} initial={{ opacity: 0, y: 0, scale: 0.6 }} animate={{ opacity: [0, 1, 0], y: -140, scale: 1.2 }} transition={{ duration: 1.7, ease: "easeOut" }}>
                  {f.e}
                </motion.span>
              ))}
            </AnimatePresence>
          </span>
        </div>
      </ZoneChat>
    </div>
  );
}

// ── Ruang Meeting ────────────────────────────────────────────────────

interface Note {
  id: string;
  text: string;
  color: string;
  x: number;
  y: number;
}
const NOTE_COLORS = ["#f2c46d", "#ff9ab0", "#7bd8b4", "#c9b8ff", "#9bb4ff"];

function useStopwatch() {
  const [start] = useState(() => Date.now());
  const [now, setNow] = useState(start);
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const s = Math.floor((now - start) / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
}

function Meeting() {
  const room = useStudio((s) => s.room);
  const toast = useUI((s) => s.toast);
  const people = usePeopleIn("meeting");
  const others = people.filter((p) => !p.me);
  const elapsed = useStopwatch();
  const [agenda, setAgenda] = useStored<Goal[]>(`zavora-meeting-agenda:${room}`, [
    { id: "a1", text: "Kabar singkat tiap orang (2 menit)", done: false },
    { id: "a2", text: "Satu hal yang menghambat", done: false },
    { id: "a3", text: "Siapa mengerjakan apa sampai pertemuan berikutnya", done: false },
  ]);
  const [notes, setNotes] = useStored<Note[]>(`zavora-meeting-board:${room}`, [
    { id: "n1", text: "Moodboard sampul EP", color: "#c9b8ff", x: 6, y: 12 },
    { id: "n2", text: "Tenggat mixing: Jumat", color: "#f2c46d", x: 38, y: 30 },
    { id: "n3", text: "Cari vokalis tamu?", color: "#ff9ab0", x: 68, y: 10 },
  ]);
  const [draft, setDraft] = useState("");
  const [agendaDraft, setAgendaDraft] = useState("");
  const board = useRef<HTMLDivElement>(null);
  const invite = useCallback(async () => {
    const url = `${window.location.origin}/studio-hours?zona=meeting`;
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: "Tautan undangan disalin", body: "Siapa pun yang membukanya langsung masuk Ruang Meeting.", tone: "success" });
    } catch {
      toast({ title: "Salin manual", body: url });
    }
  }, [toast]);
  const busy = others.length > 0;
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-4">
        <Card className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className={cn("h-3 w-3 rounded-full", busy ? "bg-[#ff6b7a] shadow-[0_0_12px_#ff6b7a]" : "bg-[#5fd3a2] shadow-[0_0_12px_#5fd3a2]")} />
            <div>
              <p className="text-[15px] font-semibold">{busy ? `Sedang rapat · ${others.length + 1} orang` : "Ruangan milikmu sekarang"}</p>
              <p className="text-[12.5px] text-white/50">
                Di ruangan <span className="tabular">{elapsed}</span> · pintu kaca, suara tidak keluar ruangan
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="flex -space-x-2">
              {people.slice(0, 5).map((p) => (
                <span key={p.id} className="rounded-full ring-2 ring-night">
                  <Avatar handle={p.handle} size={28} />
                </span>
              ))}
            </span>
            <button type="button" onClick={() => void invite()} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#7bd8b4] px-3.5 text-[13px] font-semibold text-night">
              <Copy className="h-3.5 w-3.5" /> Salin undangan
            </button>
          </div>
        </Card>

        <Card>
          <Title aside="seret untuk memindah">
            <StickyNote className="h-3.5 w-3.5" /> Papan tempel
          </Title>
          <div ref={board} className="relative mt-3 h-[280px] overflow-hidden rounded-xl bg-[#e9e6f5]/[0.06] [background-image:radial-gradient(rgba(255,255,255,0.08)_1px,transparent_1px)] [background-size:18px_18px]">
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
                  setNotes((l) => l.map((x) => (x.id === n.id ? { ...x, x: Math.max(0, Math.min(80, x.x + (info.offset.x / r.width) * 100)), y: Math.max(0, Math.min(75, x.y + (info.offset.y / r.height) * 100)) } : x)));
                }}
                className="group absolute w-[132px] cursor-grab rounded-md p-2.5 text-[12.5px] font-medium leading-snug text-night shadow-[0_10px_20px_-8px_rgba(0,0,0,0.6)] active:cursor-grabbing"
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
              setNotes((l) => [...l.slice(-11), { id: `n${Date.now()}`, text: t, color: NOTE_COLORS[l.length % NOTE_COLORS.length], x: 8 + Math.random() * 60, y: 8 + Math.random() * 55 }]);
              setDraft("");
            }}
          >
            <label htmlFor="catatan-baru" className="sr-only">
              Catatan baru
            </label>
            <input id="catatan-baru" value={draft} onChange={(e) => setDraft(e.target.value)} maxLength={60} placeholder="Tulis ide, tempel di papan" className="h-9 min-w-0 flex-1 rounded-full border border-white/12 bg-white/5 px-3.5 text-[13.5px] outline-none placeholder:text-white/30 focus:border-[#7bd8b4]" />
            <button type="submit" disabled={!draft.trim()} className="h-9 rounded-full bg-white/10 px-3.5 text-[13px] font-semibold hover:bg-white/15 disabled:opacity-30">
              Tempel
            </button>
          </form>
        </Card>
      </div>
      <div className="space-y-4">
        <Card>
          <Title aside={`${agenda.filter((a) => a.done).length}/${agenda.length}`}>Agenda</Title>
          <ol className="mt-3 space-y-1.5">
            {agenda.map((a, i) => (
              <li key={a.id}>
                <label className="flex cursor-pointer items-start gap-2.5 rounded-lg px-1 py-1 hover:bg-white/5">
                  <input type="checkbox" checked={a.done} onChange={() => setAgenda((l) => l.map((x) => (x.id === a.id ? { ...x, done: !x.done } : x)))} className="peer sr-only" />
                  <span className={cn("tabular mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[11px] font-bold peer-focus-visible:ring-2 peer-focus-visible:ring-lavender", a.done ? "border-[#7bd8b4] bg-[#7bd8b4] text-night" : "border-white/25 text-white/60")}>{a.done ? <Check className="h-3 w-3" strokeWidth={3} /> : i + 1}</span>
                  <span className={cn("text-[13.5px]", a.done ? "text-white/40 line-through" : "text-white/85")}>{a.text}</span>
                </label>
              </li>
            ))}
          </ol>
          <form
            className="mt-3 flex items-center gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              const t = agendaDraft.trim();
              if (!t) return;
              setAgenda((l) => [...l, { id: `a${Date.now()}`, text: t, done: false }].slice(-8));
              setAgendaDraft("");
            }}
          >
            <label htmlFor="agenda-baru" className="sr-only">
              Agenda baru
            </label>
            <input id="agenda-baru" value={agendaDraft} onChange={(e) => setAgendaDraft(e.target.value)} maxLength={70} placeholder="Tambah poin agenda" className="h-9 min-w-0 flex-1 rounded-full border border-white/12 bg-white/5 px-3.5 text-[13.5px] outline-none placeholder:text-white/30 focus:border-[#7bd8b4]" />
            <button type="submit" aria-label="Tambah agenda" disabled={!agendaDraft.trim()} className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/15 disabled:opacity-30">
              <Plus className="h-4 w-4" />
            </button>
          </form>
        </Card>
        <ZoneChat zone="meeting" title="Obrolan ruangan" />
      </div>
    </div>
  );
}

// ── Dapur & Teras ────────────────────────────────────────────────────

function Kopi() {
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
    <Card className="flex items-center gap-5">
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
        <p className="text-[15px] font-semibold">Mesin kopi bersama</p>
        <p className="mt-0.5 text-[13px] text-white/55">{brewing ? "Menyeduh… wangi sampai ke Ruang Kerja." : cups ? `${cups} cangkir hari ini. ${cups >= 3 ? "Mungkin air putih dulu? 😄" : "Nikmati pelan-pelan."}` : "Istirahat lebih enak dengan secangkir kopi virtual."}</p>
        <button type="button" onClick={brew} disabled={brewing} className="mt-3 h-9 rounded-full bg-[#ffb38a] px-4 text-[13px] font-semibold text-night disabled:opacity-50">
          {brewing ? "Menyeduh…" : "Seduh kopi"}
        </button>
      </div>
    </Card>
  );
}

function Air() {
  const [glasses, setGlasses] = useStored<number>("zavora-studio-air", 0, true);
  return (
    <Card>
      <Title aside={`${glasses}/8 gelas`}>
        <Droplet className="h-3.5 w-3.5" /> Air putih
      </Title>
      <div className="mt-3 flex gap-1.5">
        {Array.from({ length: 8 }, (_, i) => (
          <button key={i} type="button" onClick={() => setGlasses(i < glasses ? i : i + 1)} aria-label={`${i + 1} gelas`} aria-pressed={i < glasses} className="relative h-10 flex-1 overflow-hidden rounded-b-lg rounded-t-sm border border-white/20 transition-transform hover:-translate-y-0.5">
            <motion.span className="absolute inset-x-0 bottom-0 bg-[#8fc6ff]/70" initial={false} animate={{ height: i < glasses ? "80%" : "0%" }} transition={{ type: "spring", stiffness: 160, damping: 18 }} />
          </button>
        ))}
      </div>
      <p className="mt-2 text-[12.5px] text-white/45">{glasses >= 8 ? "Target air hari ini tercapai 💧" : "Ketuk gelas setiap kali minum."}</p>
    </Card>
  );
}

const STRETCH = [
  { id: "napas", icon: Wind, title: "Napas kotak", body: "Tarik 4 detik, tahan, hembus 4 detik.", secs: 48 },
  { id: "mata", icon: Eye, title: "20-20-20", body: "Lihat benda sejauh 6 meter selama 20 detik.", secs: 20 },
  { id: "leher", icon: Wind, title: "Putar bahu", body: "Putar bahu ke belakang pelan, 10 kali.", secs: 30 },
] as const;

function Peregangan() {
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
    <Card>
      <Title>Peregangan terpandu</Title>
      <AnimatePresence mode="wait">
        {cur ? (
          <motion.div key="on" initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="mt-4 flex flex-col items-center py-2 text-center">
            <div className="relative flex h-32 w-32 items-center justify-center">
              <span className={cn("absolute inset-0 rounded-full bg-[#7bd8b4]/20", cur.id === "napas" && "motion-safe:animate-[breathe-guide_16s_ease-in-out_infinite]")} style={cur.id === "napas" ? undefined : { transform: `scale(${0.55 + 0.45 * (left / cur.secs)})`, transition: "transform 1s linear" }} />
              <span className="absolute inset-3 rounded-full border border-[#7bd8b4]/40" />
              <span className="relative">
                <span className="tabular block text-[2rem] font-light leading-none">{left}</span>
                <span className="mt-1 block text-[12px] font-semibold text-[#7bd8b4]">{phase ?? cur.title}</span>
              </span>
            </div>
            <p className="mt-3 text-[13px] text-white/60">{cur.body}</p>
            <button type="button" onClick={() => setActive(null)} className="mt-3 h-8 rounded-full px-3 text-[12.5px] font-semibold text-white/55 hover:text-white">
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
                  className="flex w-full items-center gap-3 rounded-xl border border-white/8 px-3 py-2.5 text-left transition-colors hover:border-[#7bd8b4]/40 hover:bg-white/[0.03]"
                >
                  <s.icon className="h-4 w-4 shrink-0 text-[#7bd8b4]" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13.5px] font-semibold">{s.title}</span>
                    <span className="block truncate text-[12px] text-white/45">{s.body}</span>
                  </span>
                  <span className="tabular text-[12px] text-white/40">{s.secs}s</span>
                </button>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </Card>
  );
}

function Pantry() {
  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <Kopi />
          <Air />
        </div>
        <Peregangan />
        <People zone="pantry" title="Sedang rehat" />
      </div>
      <ZoneChat zone="pantry" title="Obrolan dapur" />
    </div>
  );
}

// ── Pengalih panel ───────────────────────────────────────────────────

export function ZonePanel() {
  const zone = useStudio((s) => s.zone);
  return (
    <section className="mt-10" aria-label={`Zona ${ZONE[zone].name}`}>
      <ZoneHeader zone={zone} />
      <AnimatePresence mode="wait">
        <motion.div key={zone} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.3, ease: [0.2, 0, 0, 1] }} className="mt-6">
          {zone === "kerja" && <KerjaPanel />}
          {zone === "perpustakaan" && <Perpustakaan />}
          {zone === "diskusi" && <Diskusi />}
          {zone === "meeting" && <Meeting />}
          {zone === "pantry" && <Pantry />}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}

