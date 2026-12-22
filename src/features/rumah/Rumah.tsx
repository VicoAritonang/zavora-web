"use client";

import Link from "next/link";
import { AnimatePresence, motion, useSpring, useTransform, useVelocity, type MotionValue } from "motion/react";
import { useCallback, useEffect, useMemo, useState, type KeyboardEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import { ArrowRight, ChevronLeft, ChevronRight, Paintbrush, X } from "lucide-react";
import { Avatar } from "@/components/ui/primitives";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useCreatorLinks } from "@/features/profil/SocialLinks";
import { crews } from "@/lib/data/community";
import { creators, DEMO_HANDLE, findCreator, getCreator, kreatorContoh } from "@/lib/data/creators";
import { getKarya, karyaBy } from "@/lib/data/karya";
import type { Karya } from "@/lib/core/types";
import { useAuthAction } from "@/lib/stores/intent";
import { useSession, type Intent, myHandle } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { cn, hashString } from "@/lib/utils";
import { medalsOf, trophiesOf } from "./achievements";
import { ACCESSORIES, defaultRumah, DESK_LABEL, FLOORS, FRAMES, HAIRS, LIGHTS, MAX_GALERI, ROOMS, timeOfDay, VIEWS, WALLS, type RoomId, type RumahConfig } from "./config";
import dynamic from "next/dynamic";

// Panel dekorasi hanya untuk pemilik yang sedang menata: tidak ikut bundel server.
const Dekorasi = dynamic(() => import("./Dekorasi").then((m) => m.Dekorasi), { ssr: false });
import { elemenBawaan } from "./benda";
import type { TataElemen } from "./Elemen";
import type { Elemen, RumahDoc } from "@/features/tata/types";
import { presenceAkun, presenceOf } from "./presence";
import { GaleriRoom, PrestasiRoom, StudioRoom, TamuRoom, type Focus, type GalleryItem } from "./rooms";
import { useHydrateRumah, useRumah, type GuestNote } from "./store";

/** Jam bergerak pelan: cukup untuk kehadiran & cahaya tanpa merender ulang tiap detik. */
function useSlowNow(ms = 30_000) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const first = window.setTimeout(() => setNow(Date.now()), 0);
    const t = window.setInterval(() => setNow(Date.now()), ms);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(t);
    };
  }, [ms]);
  return now;
}

const LINES = [
  "Mampir lihat galerinya. Warnanya hangat banget!",
  "Kopinya enak, kapan-kapan kolab ya?",
  "Karya terbarumu bikin aku berhenti scroll.",
  "Lampu tumblr-nya bikin betah lama-lama di sini.",
  "Salam dari Studio Hours. Semangat fokusnya!",
  "Ditunggu karya berikutnya 🌱",
  "Rak pialanya keren, semoga cepat penuh.",
  "Aku tinggalkan stiker kecil di sini ✦",
];

/** Catatan contoh dari tetangga: deterministik per rumah, dan hanya di rumah kreator contoh. */
function seedNotes(handle: string): GuestNote[] {
  if (!kreatorContoh(handle)) return [];
  const h = hashString(handle);
  const pool = creators.filter((c) => c.handle !== handle && c.handle !== DEMO_HANDLE);
  return Array.from({ length: 4 }, (_, i) => {
    const c = pool[(h + i * 7) % pool.length];
    return { id: `seed-${i}`, author: c.handle, body: LINES[(h >>> (i * 3)) % LINES.length], tone: (h + i) % 5, at: 0 };
  });
}

/** Gabungkan tatanan bawaan dengan dokumen profil; nilai yang tidak dikenal diabaikan. */
export function cfgDari(base: RumahConfig, doc: RumahDoc | undefined): RumahConfig {
  if (!doc) return base;
  const ok = <T extends string>(v: unknown, set: Record<string, unknown>, d: T) => (typeof v === "string" && v in set ? (v as T) : d);
  const p = doc.penghuni;
  return {
    ...base,
    dinding: ok(doc.dinding, WALLS, base.dinding),
    lantai: ok(doc.lantai, FLOORS, base.lantai),
    jendela: ok(doc.jendela, VIEWS, base.jendela),
    cahaya: ok(doc.cahaya, LIGHTS, base.cahaya),
    bingkai: ok(doc.bingkai, FRAMES, base.bingkai),
    meja: ok(doc.meja, DESK_LABEL, base.meja),
    galeri: Array.isArray(doc.galeri) ? doc.galeri.slice(0, MAX_GALERI) : base.galeri,
    motto: typeof doc.motto === "string" ? doc.motto : base.motto,
    penghuni: p ? { ...base.penghuni, ...p, rambut: (HAIRS as readonly string[]).includes(p.rambut) ? p.rambut : base.penghuni.rambut, aksesori: ok(p.aksesori, ACCESSORIES, base.penghuni.aksesori) } : base.penghuni,
    ruangan: Array.isArray(doc.ruangan) ? (doc.ruangan.filter((r) => ROOMS.some((x) => x.id === r)) as RoomId[]) : base.ruangan,
    posisi: doc.posisi === "sofa" ? "sofa" : doc.posisi === "meja" ? "meja" : base.posisi,
  };
}

export function useRumahConfig(handle: string, works: Karya[], doc: RumahDoc | undefined) {
  const c = getCreator(handle);
  const isOwn = useSession((s) => s.user?.handle === handle);
  const posts = useSession((s) => s.posts);
  const rak = useSession((s) => s.rak);
  const base = useMemo(() => defaultRumah(c, works.map((k) => k.id)), [c, works]);
  return useMemo<RumahConfig>(() => {
    const cfg = cfgDari(base, doc);
    // Akun yang belum punya karya: galerinya dimulai dari unggahan sendiri, lalu Rak.
    if (isOwn && !doc?.galeri && !works.length) return { ...cfg, galeri: [...posts.map((p) => p.id), ...rak].slice(0, MAX_GALERI) };
    return cfg;
  }, [base, doc, isOwn, posts, rak, works.length]);
}

/** Semua yang bisa digantung: karya sendiri, unggahan sendiri, dan karya di Rak. */
export function useGalleryPool(handle: string, works: Karya[]): GalleryItem[] {
  const isOwn = useSession((s) => s.user?.handle === handle);
  const posts = useSession((s) => s.posts);
  const rak = useSession((s) => s.rak);
  return useMemo(() => {
    const out: GalleryItem[] = works.map((k) => ({ id: k.id, title: k.title, body: k.description, href: `/k/${k.id}`, karya: k }));
    if (isOwn) {
      for (const p of posts) out.push({ id: p.id, title: p.title, body: "Unggahanmu", thumb: p.thumb, palette: p.palette });
      for (const id of rak) {
        const k = getKarya(id);
        if (k && !out.some((x) => x.id === id)) out.push({ id: k.id, title: k.title, body: `Dari Rak · karya ${findCreator(k.owner)?.name ?? k.owner}`, href: `/k/${k.id}`, karya: k });
      }
    }
    return out;
  }, [works, isOwn, posts, rak]);
}

function RoomPanel({ i, pos, children }: { i: number; pos: MotionValue<number>; children: (offset: MotionValue<number>) => ReactNode }) {
  const offset = useTransform(pos, (p) => i - p);
  return <div className="relative h-full w-full shrink-0 overflow-hidden">{children(offset)}</div>;
}

const ROOM_GLYPH: Record<RoomId, string> = { studio: "⌨", galeri: "▣", piala: "♛", tamu: "☕" };

/**
 * doc: tatanan dari dokumen profil (sama untuk semua pengunjung).
 * onChange: ada bila yang melihat adalah pemiliknya; tanpa ini rumah hanya bisa dikunjungi.
 * fill: mengisi kotak induknya (blok Tata Profil), bukan rasio 16:10 sendiri.
 */
export function Rumah({ handle, doc, onChange, fill }: { handle: string; doc?: RumahDoc; onChange?: (patch: RumahDoc | null) => void; fill?: boolean }) {
  useHydrateRumah();
  const c = getCreator(handle);
  const works = useMemo(() => karyaBy(handle), [handle]);
  const user = useSession((s) => s.user);
  const isOwn = !!user && handle === user.handle;
  const canEdit = isOwn && !!onChange;
  const cfg = useRumahConfig(handle, works, doc);
  const elemen = useMemo<Elemen[]>(() => doc?.elemen ?? elemenBawaan(cfg.dekor, c.hue), [doc?.elemen, cfg.dekor, c.hue]);
  const pool = useGalleryPool(handle, works);
  const links = useCreatorLinks(handle, c.links);
  const now = useSlowNow();
  const presence = now == null ? null : kreatorContoh(handle) ? presenceOf(handle, now) : presenceAkun(cfg.posisi);
  const tod = cfg.cahaya === "auto" ? (now == null ? "siang" : timeOfDay(new Date(now).getHours())) : cfg.cahaya;
  const rooms = useMemo(() => {
    const list = cfg.ruangan.filter((r) => ROOMS.some((x) => x.id === r));
    return list.includes("studio") ? list : (["studio", ...list] as RoomId[]);
  }, [cfg.ruangan]);
  const [index, setIndex] = useState(0);
  const [focus, setFocus] = useState<Focus | null>(null);
  const [decorating, setDecorating] = useState(false);
  const [pilih, setPilih] = useState<string | null>(null);
  const [tataBenda, setTataBenda] = useState(false);
  const [guestbook, setGuestbook] = useState(false);
  const at = Math.min(index, rooms.length - 1);

  const pos = useSpring(0, { stiffness: 120, damping: 22, mass: 0.9 });
  const vel = useVelocity(pos);
  const stripX = useTransform(pos, (p) => `${-p * 100}%`);
  // kamera sedikit mundur saat berpindah ruangan, seperti lobi game
  const cam = useTransform(vel, (v) => 1 - Math.min(0.07, Math.abs(v) * 0.03));
  useEffect(() => {
    pos.set(at);
  }, [at, pos]);

  const go = useCallback((n: number) => {
    setFocus(null);
    setIndex(() => (n + rooms.length) % rooms.length);
  }, [rooms.length]);
  const goTo = (id: RoomId) => {
    const n = rooms.indexOf(id);
    if (n >= 0) go(n);
  };

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === "ArrowRight") go(at + 1);
    else if (e.key === "ArrowLeft") go(at - 1);
    else return;
    e.preventDefault();
  };

  const notesMine = useRumah((s) => s.notes[handle]);
  const notes = useMemo(() => [...(notesMine ?? []), ...seedNotes(handle)], [notesMine, handle]);
  const addNote = useRumah((s) => s.addNote);
  // catatan yang ditulis tamu sebelum masuk dijalankan setelah login
  useEffect(() => {
    const on = (e: Event) => {
      const i = (e as CustomEvent<Intent>).detail;
      if (i.type === "buku-tamu" && i.handle === handle) addNote(handle, { author: myHandle(), body: i.body, tone: Date.now() % 5 });
    };
    window.addEventListener("zavora:intent", on);
    return () => window.removeEventListener("zavora:intent", on);
  }, [addNote, handle]);

  const galleryItems = useMemo(() => cfg.galeri.map((id) => pool.find((p) => p.id === id)).filter((x): x is GalleryItem => !!x), [cfg.galeri, pool]);
  const trophies = useMemo(() => trophiesOf(handle), [handle]);
  const medals = useMemo(() => medalsOf(c), [c]);
  const myCrews = useMemo(() => crews.filter((cr) => cr.owner === handle || cr.roles.some((r) => r.filledBy === handle)), [handle]);
  const first = c.name.split(" ")[0];
  const where: RoomId | null = isOwn ? (cfg.posisi === "meja" ? "studio" : "tamu") : presence?.state === "fokus" ? "studio" : presence?.state === "santai" ? "tamu" : null;
  const ubahElemen = useCallback((fn: (list: Elemen[]) => Elemen[]) => onChange?.({ elemen: fn(elemen) }), [onChange, elemen]);
  const tata: TataElemen | undefined =
    canEdit && decorating && tataBenda
      ? {
          pilih,
          onPilih: setPilih,
          onGeser: (id, x, y) => ubahElemen((list) => list.map((e) => (e.id === id ? { ...e, x, y } : e))),
        }
      : undefined;
  const roomProps = { cfg, tod, creator: c, presence, isOwn, onFocus: setFocus, elemen, tata };

  const status = isOwn
    ? { dot: "bg-success", text: cfg.posisi === "meja" ? "Kamu di meja kerja · pengunjung melihatmu bekerja" : "Kamu santai di ruang tamu" }
    : presence == null
      ? { dot: "bg-white/40", text: `Mengetuk pintu rumah ${first}…` }
      : presence.state === "fokus"
        ? { dot: "bg-success", text: presence.studio ? `${first} sedang fokus di meja kerja` : `${first} di meja kerja` }
        : presence.state === "santai"
          ? { dot: "bg-warning", text: presence.studio ? `${first} rehat di ruang tamu` : `${first} di ruang tamu` }
          : { dot: "bg-white/40", text: `${first} sedang keluar rumah` };

  return (
    <section aria-label={`Rumah ${c.name}`} className={fill ? "h-full" : undefined}>
      <div
        role="region"
        aria-roledescription="carousel"
        aria-label={`Ruangan di rumah ${first}. Geser atau pakai panah kiri dan kanan.`}
        tabIndex={0}
        onKeyDown={onKey}
        className={cn("relative overflow-hidden bg-night outline-none focus-visible:ring-2 focus-visible:ring-accent", fill ? "h-full w-full rounded-[var(--p-radius,20px)]" : "aspect-[5/4] rounded-xl sm:aspect-[16/10]")}
      >
        <motion.div
          className="absolute inset-0 flex touch-pan-y"
          style={{ x: stripX, scale: cam }}
          onPanEnd={(_, info) => {
            // saat menata benda, seretan menggeser benda, bukan ruangan
            if (tata) return;
            if (info.offset.x < -60 || info.velocity.x < -400) go(at + 1);
            else if (info.offset.x > 60 || info.velocity.x > 400) go(at - 1);
          }}
        >
          {rooms.map((id, i) => (
            <RoomPanel key={id} i={i} pos={pos}>
              {(offset) =>
                id === "studio" ? (
                  <StudioRoom {...roomProps} offset={offset} latest={works[0]} />
                ) : id === "galeri" ? (
                  <GaleriRoom {...roomProps} offset={offset} items={galleryItems} />
                ) : id === "piala" ? (
                  <PrestasiRoom {...roomProps} offset={offset} trophies={trophies} medals={medals} />
                ) : (
                  <TamuRoom {...roomProps} offset={offset} notes={notes} links={links} myCrews={myCrews} onWrite={() => setGuestbook(true)} />
                )
              }
            </RoomPanel>
          ))}
        </motion.div>

        {/* status kehadiran */}
        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2 sm:inset-x-4 sm:top-4">
          <button
            type="button"
            onClick={() => where && goTo(where)}
            className="pointer-events-auto flex min-w-0 items-center gap-2 rounded-full bg-night/70 py-1 pl-1 pr-3 text-[12px] font-semibold text-white backdrop-blur-md"
          >
            <span className="relative">
              <Avatar handle={handle} size={26} />
              <span className={cn("absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-night", status.dot)} />
            </span>
            <span className="truncate">{status.text}</span>
          </button>
          {canEdit && (
            <Button size="sm" variant={decorating ? "inverse" : "secondary"} className="pointer-events-auto shrink-0" icon={decorating ? <X className="h-4 w-4" /> : <Paintbrush className="h-4 w-4" />} onClick={() => {
              setDecorating((d) => !d);
              setTataBenda(false);
              setPilih(null);
            }} aria-expanded={decorating}>
              {decorating ? "Selesai" : "Dekorasi"}
            </Button>
          )}
        </div>

        {/* keterangan benda yang sedang disorot */}
        <AnimatePresence>
          {focus && (
            <motion.div
              key={focus.title}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 6 }}
              className="absolute bottom-[68px] left-3 z-10 max-w-[min(340px,calc(100%-24px))] rounded-md bg-surface/95 p-3.5 pr-9 shadow-lg backdrop-blur-md sm:left-4"
              role="status"
            >
              <button type="button" onClick={() => setFocus(null)} aria-label="Tutup keterangan" className="absolute right-2 top-2 rounded-full p-1 text-muted hover:bg-sunken"><X className="h-3.5 w-3.5" /></button>
              <p className="text-[14px] font-semibold">{focus.title}</p>
              {focus.body && <p className="mt-0.5 line-clamp-3 text-[12px] text-muted">{focus.body}</p>}
              {focus.href && (
                <Link href={focus.href} className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-accent">
                  {focus.cta ?? "Buka"} <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* panah */}
        <button type="button" onClick={() => go(at - 1)} aria-label="Ruangan sebelumnya" className="absolute left-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-night/55 text-white backdrop-blur transition hover:bg-night/80 sm:flex">
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button type="button" onClick={() => go(at + 1)} aria-label="Ruangan berikutnya" className="absolute right-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-night/55 text-white backdrop-blur transition hover:bg-night/80 sm:flex">
          <ChevronRight className="h-5 w-5" />
        </button>

        {/* dok ruangan, seperti menu lobi */}
        <div role="tablist" aria-label="Ruangan" className="absolute inset-x-0 bottom-3 mx-auto flex w-fit max-w-[calc(100%-24px)] gap-1 overflow-x-auto rounded-full bg-night/70 p-1 backdrop-blur-md">
          {rooms.map((id, i) => {
            const r = ROOMS.find((x) => x.id === id)!;
            const active = i === at;
            return (
              <button key={id} type="button" role="tab" aria-selected={active} onClick={() => go(i)} className={cn("relative flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold transition-colors sm:px-4", active ? "text-ink" : "text-white/75 hover:text-white")}>
                {active && <motion.span layoutId={`rumah-dock-${handle}`} className="absolute inset-0 rounded-full bg-surface" transition={{ type: "spring", stiffness: 480, damping: 38 }} />}
                <span aria-hidden className="relative text-[14px]">{ROOM_GLYPH[id]}</span>
                <span className={cn("relative", !active && "sr-only sm:not-sr-only")}>{r.label}</span>
                {where === id && <span aria-label={`${first} ada di sini`} className="relative h-1.5 w-1.5 rounded-full bg-success motion-safe:animate-[pulse-dot_2s_infinite]" />}
              </button>
            );
          })}
        </div>
      </div>

      <AnimatePresence initial={false}>
        {canEdit && decorating && !fill && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={{ duration: 0.3, ease: [0.2, 0, 0, 1] }} className="overflow-hidden">
            <Dekorasi
              cfg={cfg}
              pool={pool}
              onRoom={goTo}
              onChange={onChange!}
              ruang={rooms[at]}
              elemen={elemen}
              pilih={pilih}
              onPilih={setPilih}
              onTataBenda={setTataBenda}
              ubahElemen={ubahElemen}
              hue={c.hue}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {!isOwn && user && !fill && (
        <p className="mt-2 text-right text-[12px] text-muted">
          Suka rumah ini? <Link href={`/@${user?.handle ?? DEMO_HANDLE}`} className="font-semibold text-accent">Tata rumahmu sendiri →</Link>
        </p>
      )}

      {canEdit && decorating && fill && typeof document !== "undefined" &&
        createPortal(
          <div className="fixed inset-x-2 bottom-2 z-[74] max-h-[46dvh] overflow-y-auto rounded-xl shadow-[0_24px_60px_-20px_rgba(0,0,0,0.5)] sm:inset-x-auto sm:right-4 sm:w-[560px]">
            <Dekorasi
              cfg={cfg}
              pool={pool}
              onRoom={goTo}
              onChange={onChange!}
              ruang={rooms[at]}
              elemen={elemen}
              pilih={pilih}
              onPilih={setPilih}
              onTataBenda={setTataBenda}
              ubahElemen={ubahElemen}
              hue={c.hue}
            />
          </div>,
          document.body,
        )}
      <GuestbookSheet open={guestbook} onClose={() => setGuestbook(false)} handle={handle} notes={notes} isOwn={isOwn} />
    </section>
  );
}

function GuestbookSheet({ open, onClose, handle, notes, isOwn }: { open: boolean; onClose: () => void; handle: string; notes: GuestNote[]; isOwn: boolean }) {
  const c = getCreator(handle);
  const [body, setBody] = useState("");
  const run = useAuthAction();
  const addNote = useRumah((s) => s.addNote);
  const toast = useUI((s) => s.toast);
  const submit = () => {
    const text = body.trim();
    if (!text) return;
    run({ type: "buku-tamu", handle, to: c.name, body: text }, () => {
      addNote(handle, { author: myHandle(), body: text, tone: text.length % 5 });
      toast({ title: `Catatanmu tertempel di rumah ${c.name.split(" ")[0]} ✓`, tone: "success" });
    });
    setBody("");
  };
  return (
    <Sheet open={open} onClose={onClose} label="Buku tamu">
      <div className="p-6">
        <p className="eyebrow text-accent">Buku tamu</p>
        <h2 className="mt-1 heading-2">Rumah {c.name}</h2>
        {!isOwn && (
          <form
            className="mt-4"
            onSubmit={(e) => {
              e.preventDefault();
              submit();
            }}
          >
            <textarea value={body} onChange={(e) => setBody(e.target.value.slice(0, 140))} rows={3} aria-label="Isi catatan" placeholder={`Tinggalkan satu kalimat hangat untuk ${c.name.split(" ")[0]}…`} className="w-full resize-none rounded-sm border border-line bg-bg p-3 text-[14px] outline-none focus:border-accent" />
            <div className="mt-2 flex items-center justify-between">
              <span className="tabular text-[12px] text-faint">{body.length}/140</span>
              <Button type="submit" size="sm" disabled={!body.trim()}>Tempel catatan</Button>
            </div>
          </form>
        )}
        {!notes.length && <p className="mt-5 rounded-md bg-sunken p-4 text-[14px] text-muted">{isOwn ? "Belum ada catatan di rumahmu." : "Belum ada catatan. Jadilah yang pertama."}</p>}
        <ul className="mt-5 max-h-[46dvh] space-y-2 overflow-y-auto">
          {notes.map((n) => (
            <li key={n.id} className="flex gap-3 rounded-md bg-sunken p-3">
              <Avatar handle={n.author} size={30} />
              <div className="min-w-0">
                <p className="text-[13px] font-semibold">{findCreator(n.author)?.name ?? n.author}</p>
                <p className="text-[13px] text-muted">{n.body}</p>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </Sheet>
  );
}
