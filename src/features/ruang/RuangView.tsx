"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useState, type CSSProperties } from "react";
import { CalendarDays, Flag, Orbit, Pin, Sparkles } from "lucide-react";
import { KaryaTile } from "@/components/karya/KaryaTile";
import { Avatar, CreatorLink, EmptyState, Pill } from "@/components/ui/primitives";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { CountUp, ScrollProgress, Stagger, StaggerItem } from "@/components/ui/motion";
import { findRuang } from "@/lib/data/community";
import { findCreator } from "@/lib/data/creators";
import { karya } from "@/lib/data/karya";
import { seedGalaxies } from "@/lib/galaksi/catalog";
import { seedPlanetsOfRuang } from "@/lib/galaksi/seed";
import type { Thread } from "@/lib/core/types";
import { useAuthAction } from "@/lib/stores/intent";
import { useSession, useMyHandle } from "@/lib/stores/session";
import { cn } from "@/lib/utils";
import { TurTombol } from "@/components/tur/TurTombol";
import { Bendera } from "./Bendera";
import { JoinRuangButton } from "./JoinRuangButton";
import { Blok, Sambutan, Sampul } from "./Sampul";
import { StudioIdentitas } from "./StudioIdentitas";
import { useHydrateIdentitas, useIdentitas } from "./store";

type Tab = "obrolan" | "karya" | "event" | "tentang";

const TYPE_TONE: Record<Thread["type"], "tint" | "success" | "warning" | "muted"> = {
  Sambutan: "success",
  Pertanyaan: "warning",
  "Show & Tell": "tint",
  Diskusi: "muted",
  Pengumuman: "tint",
};

export function RuangView({ slug }: { slug: string }) {
  useHydrateIdentitas();
  const r = findRuang(slug)!;
  const id = useIdentitas(slug);
  const [studio, setStudio] = useState(false);
  const [cheer, setCheer] = useState(false);
  useEffect(() => {
    if (!cheer) return;
    const t = window.setTimeout(() => setCheer(false), 2800);
    return () => window.clearTimeout(t);
  }, [cheer]);
  const [tab, setTab] = useState<Tab>("obrolan");
  const [open, setOpen] = useState<string | null>(null);
  const [intro, setIntro] = useState("");
  const [posted, setPosted] = useState(false);
  const run = useAuthAction();
  const user = useSession((s) => s.user);
  const completeStep = useSession((s) => s.completeStep);
  const me = useMyHandle();
  const works = karya.filter((k) => k.ruang === slug || r.crafts.includes(k.craft)).slice(0, 8);
  const orbits = seedPlanetsOfRuang(slug).map((p) => ({ p, g: seedGalaxies.find((g) => g.slug === p.galaxy)! }));

  return (
    <div
      className={cn("ruang-theme mx-auto max-w-[1000px] rounded-xl px-2 pb-8 pt-2 sm:px-3", `ruang-huruf-${id.huruf}`, id.latar !== "polos" && `ruang-latar-${id.latar}`)}
      style={{ "--ruang-h": id.hue } as CSSProperties}
    >
      <ScrollProgress />
      <header data-tur="ruang-sampul">
        <Sampul id={id} flag={<Bendera spec={id.bendera} pole className="h-auto w-full" title={`Bendera ${r.name}`} />}>
          <p className="eyebrow flex items-center justify-between gap-3 text-muted">
            <span>Ruang{r.city && ` · ${r.city}`} · {id.emoji}</span>
            <TurTombol id="ruang" className="text-ink" />
          </p>
          <h1 className="ruang-judul mt-2 text-[clamp(2rem,4.4vw,2.9rem)] leading-[1.08]">{r.name}</h1>
          <p className="mt-3 max-w-xl text-[15px] text-muted">{r.description}</p>
          <div className="mt-4 flex flex-wrap items-center gap-4 text-[13px] text-muted">
            <span className="flex flex-wrap items-center gap-2">{id.host}: {r.hosts.map((h) => <span key={h} className="flex items-center gap-1.5"><Avatar handle={h} size={22} /><CreatorLink handle={h} /></span>)}</span>
            <span className="tabular flex items-center gap-1.5"><span aria-hidden className="h-1.5 w-1.5 rounded-full bg-success [animation:pulse-dot_2.4s_ease-in-out_infinite]" /><b className="text-ink"><CountUp value={r.activeThisWeek} /></b> aktif minggu ini · <CountUp value={r.members} /> {id.anggota}</span>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <span data-tur="gabung">
              <JoinRuangButton slug={slug} name={r.name} size="md" onJoined={() => setCheer(true)} />
            </span>
            {user && (
              <Button data-tur="atur-identitas" size="md" variant={studio ? "secondary" : "outline"} icon={<Flag className="h-4 w-4" />} onClick={() => setStudio((v) => !v)} aria-expanded={studio}>
                {studio ? "Selesai menata" : "Atur identitas"}
              </Button>
            )}
            <Link href={`/ruang/${slug}/planet`} data-tur="planet" className="inline-flex h-10 items-center gap-2 rounded-full border border-line px-4 text-[14px] font-semibold hover:border-line-strong">
              <Orbit className="h-4 w-4" /> Planet
            </Link>
          </div>
          {orbits.length > 0 && (
            <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-muted">
              Mengorbit di
              {orbits.map(({ p, g }) => (
                <Link key={p.id} href={`/galaksi/${g.slug}?planet=${p.id}`} className="font-semibold text-ink hover:text-accent">
                  {g.name} <span className="font-normal text-muted">({p.name})</span>
                </Link>
              ))}
            </p>
          )}
        </Sampul>
      </header>
      <AnimatePresence initial={false}>
        {user && studio && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
            <div className="pt-4">
              <StudioIdentitas ruang={r} id={id} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <Blok r={r} id={id} />
      <Sambutan show={cheer} id={id} name={r.name} n={r.members + 1} />

      <div data-tur="ringkasan" className="mt-5 rounded-lg border border-accent/20 bg-tint/50 p-4">
        <p className="flex items-center gap-2 text-[13px] font-semibold text-accent-soft-fg"><Sparkles className="h-4 w-4" /> Yang kamu lewatkan minggu ini</p>
        <ul className="mt-2 space-y-1 text-[14px]">
          <li>• Critique Night Jumat ini membedah 5 karya WIP, daftar di thread Pengumuman.</li>
          <li>• Diskusi &ldquo;gaya sendiri&rdquo; sepakat: gaya lahir dari keterbatasan yang diterima.</li>
          <li>• 3 pendatang baru belum disapa. Satu sapaan darimu berarti banyak.</li>
        </ul>
        <p className="mt-2 text-[11px] text-faint">Dirapikan dengan AI · disetujui host · tautan ke balasan asli tersedia</p>
      </div>

      <div data-tur="bagian" className="mt-6">
        <Segmented label="Bagian Ruang" value={tab} onChange={setTab} options={[{ value: "obrolan", label: "Obrolan" }, { value: "karya", label: "Karya" }, { value: "event", label: "Event" }, { value: "tentang", label: "Tentang" }]} />
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="mt-5">
          {tab === "obrolan" &&
            (r.threads.length ? (
              <Stagger as="ul" className="divide-y divide-line overflow-hidden rounded-lg border border-line bg-surface">
                {r.threads.map((t) => (
                  <StaggerItem as="li" key={t.id}>
                    <button type="button" onClick={() => setOpen(open === t.id ? null : t.id)} aria-expanded={open === t.id} className={cn("flex w-full gap-4 p-5 text-left transition-colors hover:bg-sunken/60", t.pinned && "bg-success/[0.04]")}>
                      <Avatar handle={t.author} size={38} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          {t.pinned && <Pin className="h-3.5 w-3.5 text-success" />}
                          <Pill tone={TYPE_TONE[t.type]}>{t.type}</Pill>
                          <span className="text-[12px] text-muted">{findCreator(t.author)?.name} · {t.lastActive}</span>
                        </div>
                        <p className="mt-1.5 text-[15px] font-semibold leading-snug">{t.title}</p>
                        <p className="mt-1 line-clamp-1 text-[13px] text-muted">{t.excerpt}</p>
                      </div>
                      <span className="tabular flex shrink-0 items-center gap-1.5 self-center text-[13px] text-muted">
                        {t.replies} balasan
                        <motion.span aria-hidden animate={{ rotate: open === t.id ? 90 : 0 }} className="text-faint">›</motion.span>
                      </span>
                    </button>
                    <AnimatePresence>
                      {open === t.id && (
                        <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="overflow-hidden">
                          <div className="space-y-4 border-t border-line bg-sunken/40 px-5 py-5 sm:pl-[78px]">
                            <p className="text-[15px] leading-relaxed">{t.excerpt}</p>
                            {t.type === "Sambutan" && (
                              <>
                                {["sari", "dimas.px"].map((h) => (
                                  <div key={h} className="flex gap-3">
                                    <Avatar handle={h} size={30} />
                                    <div className="rounded-md bg-surface p-3 text-[14px]">
                                      <b>{findCreator(h)?.name}</b> <span className="text-[12px] text-success">🌱 baru</span>
                                      <p>{h === "sari" ? "Halo! Aku Sari, karyawan di Jakarta, baru mulai gambar 2 bulan. Lagi belajar menggambar tangan." : "Halo semua, aku Dimas dari Medan. Pixel artist, mau cari tim game jam."}</p>
                                      <p className="mt-1.5 text-[12px] text-accent">↳ {findCreator(r.hosts[0])?.name} (host) membalas</p>
                                    </div>
                                  </div>
                                ))}
                                {posted ? (
                                  <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex gap-3">
                                    <Avatar handle={me} size={30} />
                                    <div className="rounded-md border border-accent/30 bg-tint p-3 text-[14px]">
                                      <b>{user?.name ?? "Kamu"}</b> <span className="text-[12px] text-success">🌱 baru saja</span>
                                      <p>{intro}</p>
                                      <p className="mt-1.5 text-[12px] text-muted">Host sudah diberi tahu. Biasanya dibalas dalam beberapa jam.</p>
                                    </div>
                                  </motion.div>
                                ) : (
                                  <form
                                    onSubmit={(e) => {
                                      e.preventDefault();
                                      if (!intro.trim()) return;
                                      run({ type: "gabung-ruang", slug, name: r.name }, () => {
                                        setPosted(true);
                                        completeStep("kenalan");
                                        useSession.getState().toggle("joinedRooms", slug, true);
                                      });
                                    }}
                                    className="flex gap-2"
                                  >
                                    <input value={intro} onChange={(e) => setIntro(e.target.value)} placeholder="Perkenalkan dirimu: siapa, sedang mengerjakan apa…" aria-label="Perkenalan" className="h-11 flex-1 rounded-full border border-line bg-surface px-4 text-[14px] outline-none focus:border-accent" />
                                    <Button type="submit" disabled={!intro.trim()}>Kenalan</Button>
                                  </form>
                                )}
                              </>
                            )}
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </StaggerItem>
                ))}
              </Stagger>
            ) : (
              <EmptyState title="Ruang ini baru dibuka" body="Belum ada thread. Jadilah yang pertama memulai obrolan." />
            ))}
          {tab === "karya" && (
            <Stagger className="columns-2 gap-4 md:columns-3 [&>*]:mb-6">
              {works.map((k) => <StaggerItem key={k.id} className="break-inside-avoid"><KaryaTile karya={k} /></StaggerItem>)}
            </Stagger>
          )}
          {tab === "event" && (
            <ul className="space-y-3">
              {[
                ["15", "NOV", "Critique Night", "Jumat · 20.00 WIB · online", 42],
                ["23", "NOV", "Kopdar & Sketsa Bareng", "Sabtu · 10.00 · Taman Lansia Bandung", 18],
              ].map(([d, m, t, w, n]) => (
                <li key={t as string} className="flex items-center gap-4 rounded-lg border border-line bg-surface p-4">
                  <span className="flex w-16 flex-col items-center rounded-md bg-tint py-2 text-accent-soft-fg"><span className="tabular text-2xl font-light">{d}</span><span className="eyebrow">{m}</span></span>
                  <div className="flex-1"><p className="font-semibold">{t}</p><p className="text-[13px] text-muted">{w}</p></div>
                  <span className="tabular hidden text-[13px] text-muted sm:block">{n} hadir</span>
                  <Button size="sm" variant="outline" icon={<CalendarDays className="h-4 w-4" />} onClick={() => run({ type: "gabung-ruang", slug, name: r.name })}>RSVP</Button>
                </li>
              ))}
            </ul>
          )}
          {tab === "tentang" && (
            <div>
            <div className="rounded-lg border border-line bg-surface p-5">
              <p className="heading-3">Aturan Ruang</p>
              <ol className="mt-3 space-y-2">
                {r.rules.map((x, i) => <li key={x} className="flex gap-3 text-[15px]"><span className="tabular font-semibold text-accent">{i + 1}.</span>{x}</li>)}
              </ol>
              <p className="mt-6 text-[13px] text-muted">Ruang yang terlalu besar akan disarankan dipecah per sub-minat atau kota, supaya tetap terasa dekat.</p>
              <Link href="/ruang" className="mt-3 inline-block text-sm font-semibold text-accent">Lihat Ruang lain →</Link>
            </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
