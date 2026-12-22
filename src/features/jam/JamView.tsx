"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { Bell, Check, Heart, Palette, RotateCcw, Sparkles, Trophy as TrophyIcon } from "lucide-react";
import { Countdown } from "@/components/feed/CommunityCards";
import { KaryaTile } from "@/components/karya/KaryaTile";
import { Avatar, Chip, CreatorLink, Pill } from "@/components/ui/primitives";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { CountUp, ScrollProgress, Stagger, StaggerItem } from "@/components/ui/motion";
import { findJam } from "@/lib/data/community";
import { findCreator } from "@/lib/data/creators";
import { CRAFT_LABEL } from "@/lib/core/labels";
import { MONTHS, trendEntries } from "@/lib/core/trends";
import type { Craft, Jam } from "@/lib/core/types";
import { useAuthAction } from "@/lib/stores/intent";
import { useSession } from "@/lib/stores/session";
import { cn } from "@/lib/utils";
import { AWARD_LABEL, Podium, RankList, useLeaderboard } from "@/features/trends/Leaderboard";
import { TrendStage, TrendWelcome, skinVars } from "@/features/trends/Stage";
import { shouldWelcome, useHydrateTrendPrefs, useTrendPrefs, type Intensity } from "@/features/trends/store";
import { THEMES, TIER_LABEL, skinOf, type Skin } from "@/features/trends/themes";
import { Trophy } from "@/features/trends/Trophy";
import { useDuniaAktif } from "@/features/trends/dunia/keadaan";

type Tab = "klasemen" | "entri" | "tim" | "diskusi" | "aturan";

const STATUS: Record<Jam["status"], { label: string; color: string }> = {
  segera: { label: "Segera dibuka", color: "#f2c46d" },
  berlangsung: { label: "Berlangsung", color: "#5fd3a2" },
  voting: { label: "Periode vote", color: "#f2c46d" },
  selesai: { label: "Selesai", color: "#c9b8ff" },
};

export function StatusBadge({ jam }: { jam: Jam }) {
  const s = STATUS[jam.status];
  return (
    <span className="flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: s.color }}>
      <span className={cn("h-1.5 w-1.5 rounded-full", jam.status === "berlangsung" && "[animation:pulse-dot_2.4s_ease-in-out_infinite]")} style={{ background: s.color }} /> {s.label}
    </span>
  );
}

const INTENSITY: { value: Intensity; label: string }[] = [
  { value: 0, label: "Mati" },
  { value: 1, label: "Tenang" },
  { value: 2, label: "Sedang" },
  { value: 3, label: "Meriah" },
];

/** Panel kustomisasi: nuansa tampilan tiap Trend + intensitas efek + putar ulang penyambut. */
export function AppearancePanel({ jam, skin, onReplay }: { jam: Jam; skin: Skin; onReplay?: () => void }) {
  const setSkin = useTrendPrefs((s) => s.setSkin);
  const intensity = useTrendPrefs((s) => s.intensity);
  const setIntensity = useTrendPrefs((s) => s.setIntensity);
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.3, ease: [0.2, 0, 0, 1] }}
      className="overflow-hidden"
    >
      <div className="mt-6 grid gap-5 rounded-md border border-white/15 bg-black/25 p-4 backdrop-blur sm:grid-cols-[1fr_auto] sm:p-5">
        <fieldset>
          <legend className="eyebrow text-white/55">Nuansa</legend>
          <div className="mt-2.5 flex flex-wrap gap-2">
            {THEMES[jam.vibe].skins.map((s) => (
              <button
                key={s.id}
                type="button"
                aria-pressed={s.id === skin.id}
                onClick={() => setSkin(jam.slug, s.id)}
                className={cn("flex items-center gap-2 rounded-full border py-1 pl-1 pr-3 text-[12px] font-semibold transition-colors", s.id === skin.id ? "border-white/70 bg-white/15" : "border-white/15 hover:bg-white/10")}
              >
                <span className="h-6 w-6 rounded-full border border-white/20" style={{ background: `radial-gradient(circle at 30% 30%, ${s.accent}, ${s.bg[1]} 60%, ${s.bg[0]})` }} />
                {s.label}
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend className="eyebrow text-white/55">Efek</legend>
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-full bg-white/10 p-1">
              {INTENSITY.map((o) => (
                <button key={o.value} type="button" aria-pressed={intensity === o.value} onClick={() => setIntensity(o.value)} className={cn("relative h-8 rounded-full px-3 text-[12px] font-semibold", intensity === o.value ? "text-night" : "text-white/70 hover:text-white")}>
                  {intensity === o.value && <motion.span layoutId={`fx-${jam.slug}`} className="absolute inset-0 rounded-full bg-[var(--trend-accent)]" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
                  <span className="relative">{o.label}</span>
                </button>
              ))}
            </div>
            {onReplay && (
              <button type="button" onClick={onReplay} className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold text-white/70 hover:bg-white/10 hover:text-white">
                <RotateCcw className="h-3.5 w-3.5" /> Putar penyambut
              </button>
            )}
          </div>
        </fieldset>
      </div>
    </motion.div>
  );
}

export function JamView({ slug }: { slug: string }) {
  useHydrateTrendPrefs();
  const jam = findJam(slug)!;
  const theme = THEMES[jam.vibe];
  const skin = skinOf(jam.vibe, useTrendPrefs((s) => s.skins[slug]));
  const intensity = useTrendPrefs((s) => s.intensity);
  const reduced = useReducedMotion();
  const [welcome, setWelcome] = useState(false);
  const [customize, setCustomize] = useState(false);
  const [tab, setTab] = useState<Tab>(jam.status === "segera" ? "aturan" : "klasemen");
  const [craft, setCraft] = useState<Craft | null>(null);
  const [showAll, setShowAll] = useState(false);
  const run = useAuthAction();
  const joined = useSession((s) => s.jams.includes(slug));
  const toggle = useSession((s) => s.toggle);
  const { rows, awards, live, last } = useLeaderboard(jam);
  const entries = trendEntries(slug);
  const shown = craft ? entries.filter((k) => k.craft === craft) : entries;
  const crafts = Array.from(new Set(entries.map((k) => k.craft)));
  const closeWelcome = useCallback(() => setWelcome(false), []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- sessionStorage hanya ada setelah hidrasi
    if (!reduced && shouldWelcome(slug)) setWelcome(true);
  }, [slug, reduced]);

  const label = `Trend #${jam.number}`;
  const cta =
    jam.status === "berlangsung" ? (
      <Button size="lg" className={cn("sm:ml-auto", joined ? "!bg-white/10 !text-white" : "!bg-[var(--trend-accent)] !text-night")} icon={joined ? <Check className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />} onClick={() => run({ type: "ikut-jam", slug, label }, () => toggle("jams", slug))}>
        {joined ? "Kamu ikut" : "Ikut Trend"}
      </Button>
    ) : jam.status === "segera" ? (
      <Button size="lg" className={cn("sm:ml-auto", joined ? "!bg-white/10 !text-white" : "!bg-[var(--trend-accent)] !text-night")} icon={joined ? <Check className="h-4 w-4" /> : <Bell className="h-4 w-4" />} onClick={() => run({ type: "ikut-jam", slug, label }, () => toggle("jams", slug))}>
        {joined ? "Kamu akan diingatkan" : "Ingatkan aku"}
      </Button>
    ) : (
      <Button size="lg" className="!bg-[var(--trend-accent)] !text-night sm:ml-auto" icon={<TrophyIcon className="h-4 w-4" />} onClick={() => setTab("klasemen")}>
        Lihat pemenang
      </Button>
    );

  return (
    <div className="mx-auto max-w-[1100px]" style={skinVars(skin)}>
      <ScrollProgress />
      <AnimatePresence>{welcome && <TrendWelcome jam={jam} skin={skin} onDone={closeWelcome} />}</AnimatePresence>

      <TrendStage jam={jam} skin={skin} intensity={intensity} vibeKey={skin.id} className="rounded-xl p-6 sm:p-10">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <Pill className="!bg-white/10 !text-white">Trend {MONTHS[jam.month]} {jam.year}</Pill>
          <StatusBadge jam={jam} />
          {jam.sponsor && <span className="text-[12px] text-white/50">· disponsori {jam.sponsor}</span>}
          <button type="button" aria-expanded={customize} onClick={() => setCustomize((v) => !v)} className={cn("ml-auto inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-[12px] font-semibold backdrop-blur transition-colors", customize ? "bg-white text-night" : "bg-white/10 hover:bg-white/20")}>
            <Palette className="h-4 w-4" /> Tampilan
          </button>
        </div>

        <div className="mt-6 grid items-end gap-6 sm:grid-cols-[1fr_auto]">
          <div>
            <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
              <motion.span initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8, ease: [0.3, 0, 0, 1] }} className="font-display text-[clamp(4.5rem,13vw,8.5rem)] font-light leading-[0.8] tracking-[-0.05em]">#{jam.number}</motion.span>
              <motion.h1 initial={{ opacity: 0, x: -16 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.8, delay: 0.15, ease: [0.3, 0, 0, 1] }} className="pb-2 font-display text-[clamp(2.4rem,6vw,4rem)] italic leading-none text-[var(--trend-accent)]">{jam.theme}</motion.h1>
            </div>
            <p className="mt-6 max-w-2xl text-[16px] leading-relaxed text-white/75">{jam.brief}</p>
          </div>
          <motion.div className="hidden justify-self-center sm:block" initial={{ opacity: 0, y: 30, rotate: -6 }} animate={{ opacity: 1, y: [0, -10, 0], rotate: 0 }} transition={{ opacity: { duration: 0.6 }, rotate: { duration: 0.8 }, y: { duration: 4, repeat: Infinity, ease: "easeInOut" } }}>
            <Trophy vibe={jam.vibe} accent={skin.accent} size={132} locked={jam.status === "segera"} title={`${theme.trophy} ${TIER_LABEL.emas}`} />
          </motion.div>
        </div>

        <div className="mt-8 flex flex-wrap items-end gap-8">
          {(jam.status === "berlangsung" || jam.status === "segera") && (
            <div data-jev="jam-timer">
              <p className="eyebrow text-white/50">{jam.status === "segera" ? "Dibuka dalam" : "Sisa waktu"}</p>
              <Countdown hours={jam.endsInHours} className="mt-1 text-[clamp(2rem,5vw,3.2rem)] font-light tracking-tight" />
            </div>
          )}
          {jam.status !== "segera" && (
            <div className="tabular text-[14px] text-white/60">
              <b className="text-2xl font-light text-white"><CountUp value={jam.entries} /></b> entri<br />
              {jam.crafts} craft
            </div>
          )}
          {jam.status === "selesai" && rows[0] && (
            <div className="flex items-center gap-3">
              <Avatar handle={rows[0].karya.owner} size={40} />
              <div className="text-[13px] text-white/60">
                Juara 1<br />
                <b className="text-[15px] text-white">{findCreator(rows[0].karya.owner)?.name}</b>
              </div>
            </div>
          )}
          {cta}
        </div>
        <SuasanaTrend jam={jam} joined={joined} />

        <AnimatePresence>{customize && <AppearancePanel jam={jam} skin={skin} onReplay={() => setWelcome(true)} />}</AnimatePresence>
      </TrendStage>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
        <Segmented
          className="max-w-full overflow-x-auto [&>button]:shrink-0 [&>button]:whitespace-nowrap"
          label="Bagian Trend"
          value={tab}
          onChange={setTab}
          options={[
            { value: "klasemen", label: "Klasemen" },
            { value: "entri", label: "Entri" },
            { value: "tim", label: "Cari tim" },
            { value: "diskusi", label: "Diskusi" },
            { value: "aturan", label: "Aturan & hadiah" },
          ]}
        />
        {joined && jam.status === "berlangsung" && <ButtonLink href={`/buat?jam=${slug}`} size="sm">Kirim entri</ButtonLink>}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="mt-5">
          {tab === "klasemen" && (
            <TrendStage jam={jam} skin={skin} intensity={0} className="rounded-xl p-5 sm:p-8">
              {rows.length ? (
                <>
                  <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <p className="heading-3">{jam.status === "selesai" ? "Pemenang & klasemen akhir" : "Klasemen sementara"}</p>
                      <p className="mt-1 text-[13px] text-white/60">Skor = 55% suka + 45% daya tarik (simpan, bagikan, kunjungan), dibandingkan entri teratas.</p>
                    </div>
                    {live && (
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[12px] font-semibold">
                        <span className="h-1.5 w-1.5 rounded-full bg-[#5fd3a2] [animation:pulse-dot_2s_infinite]" /> Live · suka berdatangan
                      </span>
                    )}
                  </div>
                  <Podium jam={jam} skin={skin} rows={rows} awards={awards} />
                  <div className="mt-6">
                    <RankList jam={jam} rows={rows} last={last} awards={awards} limit={showAll ? rows.length : 10} />
                  </div>
                  {rows.length > 10 && (
                    <button type="button" onClick={() => setShowAll((v) => !v)} className="mt-4 w-full rounded-full border border-white/15 py-2 text-[13px] font-semibold text-white/70 hover:bg-white/5 hover:text-white">
                      {showAll ? "Ringkas" : `Lihat semua ${rows.length} entri`}
                    </button>
                  )}
                </>
              ) : (
                <ComingSoon jam={jam} skin={skin} />
              )}
            </TrendStage>
          )}
          {tab === "entri" &&
            (entries.length ? (
              <>
                <div className="flex flex-wrap gap-1.5">
                  <Chip as="button" active={!craft} onClick={() => setCraft(null)}>Semua</Chip>
                  {crafts.map((c) => <Chip key={c} as="button" active={craft === c} onClick={() => setCraft(c)}>{CRAFT_LABEL[c]}</Chip>)}
                </div>
                <Stagger key={craft ?? "semua"} className="mt-5 columns-2 gap-4 md:columns-3 [&>*]:mb-6">
                  {shown.map((k) => (
                    <StaggerItem key={k.id} className="break-inside-avoid">
                      <KaryaTile karya={k} />
                      {(() => {
                        const r = rows.find((x) => x.karya.id === k.id);
                        return r ? <p className="tabular mt-1.5 flex items-center gap-1.5 text-[12px] text-muted">#{r.rank} · <Heart className="h-3 w-3" /> {r.stats.likes} · {r.score} poin</p> : null;
                      })()}
                    </StaggerItem>
                  ))}
                </Stagger>
              </>
            ) : (
              <p className="rounded-lg border border-dashed border-line-strong p-5 text-[14px] text-muted">Entri dibuka {MONTHS[jam.month]} {jam.year}. Siapkan idemu dari sekarang.</p>
            ))}
          {tab === "tim" && (
            <Stagger as="ul" className="grid gap-3 sm:grid-cols-2">
              {["bima", "dimas.px", "intan", "fajar.3d"].map((h, i) => {
                const c = findCreator(h)!;
                return (
                  <StaggerItem as="li" key={h} className="flex items-center gap-4 rounded-lg border border-line bg-surface p-4 transition-shadow hover:shadow-md">
                    <Avatar handle={h} size={44} />
                    <div className="min-w-0 flex-1">
                      <CreatorLink handle={h} />
                      <p className="text-[13px] text-muted">{c.role} · {c.city}</p>
                      <p className="mt-1 text-[12px] font-semibold text-accent">Mencari: {["pixel artist & komposer", "programmer", "kolaborator lintas craft", "game designer"][i]}</p>
                    </div>
                    <Button size="sm" variant="outline" onClick={() => run({ type: "lamar-crew", crew: "kos-angker-studio", crewTitle: `tim ${label}`, role: "Anggota" })}>Ajak</Button>
                  </StaggerItem>
                );
              })}
            </Stagger>
          )}
          {tab === "diskusi" && (
            <ul className="space-y-4">
              {theme.discussion.map(([h, b]) => (
                <li key={b} className="flex gap-3"><Avatar handle={h} size={34} /><div><CreatorLink handle={h} /><p className="text-[15px]">{b}</p></div></li>
              ))}
            </ul>
          )}
          {tab === "aturan" && <Rules jam={jam} skin={skin} />}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/** Satu baris di bawah tombol ikut: apa yang terjadi pada tampilan Zavora, dan cara mengubahnya. */
function SuasanaTrend({ jam, joined }: { jam: Jam; joined: boolean }) {
  const terpasang = useDuniaAktif((s) => s.aktif?.jam.slug === jam.slug);
  const masuk = useSession((s) => !!s.user);
  const { setDunia } = useTrendPrefs.getState();
  const lewat = jam.status === "selesai";
  const cls = "rounded-full bg-white/10 px-3.5 py-1.5 font-semibold text-white transition-colors hover:bg-white/20";
  return (
    <div data-tur="suasana" className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-white/15 pt-4 text-[13px] text-white/70">
      {terpasang ? (
        <>
          <span>Seluruh Zavora sedang bersuasana {jam.theme}.</span>
          <button type="button" data-dunia-tombol onClick={() => useDuniaAktif.getState().setPanel(true)} className={cls}>Atur suasana</button>
          <button type="button" onClick={() => setDunia(lewat ? { slug: null, aktif: joined } : { aktif: false })} className="rounded-full px-2 py-1.5 font-semibold hover:text-white">Lepas</button>
        </>
      ) : joined || (lewat && masuk) ? (
        <button type="button" onClick={() => setDunia({ slug: jam.slug, aktif: true })} className={cls}>Pakai suasana {jam.theme} di seluruh Zavora</button>
      ) : (
        <span>{lewat ? "Masuk untuk memakai suasana ini di seluruh Zavora." : `Begitu kamu ikut, seluruh Zavora berganti suasana menjadi ${jam.theme}.`}</span>
      )}
    </div>
  );
}

function ComingSoon({ jam, skin }: { jam: Jam; skin: Skin }) {
  return (
    <div className="flex flex-col items-center py-8 text-center">
      <Trophy vibe={jam.vibe} accent={skin.accent} size={96} locked />
      <p className="mt-4 heading-3">Klasemen dibuka {MONTHS[jam.month]} {jam.year}</p>
      <p className="mt-1 max-w-md text-[14px] text-white/60">Begitu Trend dibuka, setiap suka dan simpan dari sesama kreator langsung menggerakkan klasemen ini.</p>
    </div>
  );
}

function Rules({ jam, skin }: { jam: Jam; skin: Skin }) {
  const theme = THEMES[jam.vibe];
  const tiers = ["emas", "perak", "perunggu"] as const;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-lg border border-line bg-surface p-5">
          <p className="heading-3">Aturan</p>
          <ul className="mt-3 space-y-2 text-[14px]">
            <li>• Satu tema sebulan penuh. Semua craft boleh ikut, solo atau Crew.</li>
            <li>• Karya dibuat selama bulan Trend berjalan.</li>
            <li>• Label AI wajib diisi jujur.</li>
            <li>• Suka & simpan dari akunmu sendiri tidak dihitung.</li>
          </ul>
        </div>
        <div className="rounded-lg border border-accent/25 bg-tint/50 p-5">
          <p className="heading-3">Hadiah</p>
          <p className="mt-3 text-[15px]">{jam.prize ?? "Sorotan di beranda + Signal Trend"}</p>
          <p className="mt-2 text-[13px] text-muted">Penilaian: 55% suka + 45% daya tarik. Daya tarik = simpan ×4 + bagikan ×6 + kunjungan ÷20, supaya karya yang membuat orang kembali ikut menang.</p>
        </div>
      </div>
      <TrendStage jam={jam} skin={skin} intensity={0} className="rounded-xl p-6 sm:p-8">
        <p className="heading-3">Piala & pencapaian</p>
        <p className="mt-1 text-[13px] text-white/60">{theme.trophy} hanya ada di Trend ini dan dipajang permanen di profil pemenangnya.</p>
        <div className="mt-6 grid grid-cols-3 gap-3">
          {tiers.map((t, i) => (
            <motion.div key={t} initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }} className="flex flex-col items-center text-center">
              <Trophy vibe={jam.vibe} tier={t} accent={skin.accent} size={i === 0 ? 86 : 70} title={`${theme.trophy} ${TIER_LABEL[t]}`} />
              <p className="mt-2 text-[13px] font-semibold">{TIER_LABEL[t]}</p>
              <p className="text-[11px] text-white/55">Juara {i + 1}</p>
            </motion.div>
          ))}
        </div>
        <ul className="mt-6 flex flex-wrap gap-2">
          {(["pilihan-komunitas", "paling-memikat"] as const).map((a) => (
            <li key={a} className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[12px]">
              <b className="text-[var(--trend-accent)]">{AWARD_LABEL[a]}</b> · {a === "pilihan-komunitas" ? "suka terbanyak" : "daya tarik tertinggi"}
            </li>
          ))}
          <li className="rounded-full border border-white/15 bg-white/5 px-3 py-1.5 text-[12px]">
            <b className="text-[var(--trend-accent)]">Lencana Peserta {jam.theme}</b> · semua yang mengirim entri
          </li>
        </ul>
      </TrendStage>
    </div>
  );
}
