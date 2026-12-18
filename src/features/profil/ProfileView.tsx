"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useMemo, useState } from "react";
import { Coffee, HelpCircle, MapPin, MessageCircle } from "lucide-react";
import { KaryaArt } from "@/components/art/KaryaArt";
import { KaryaTile } from "@/components/karya/KaryaTile";
import { Avatar, AvatarStack, EmptyState, Pill, StatusChip } from "@/components/ui/primitives";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { Sheet } from "@/components/ui/Sheet";
import { Penjelas } from "@/components/poligon/Penjelas";
import { CountUp, Stagger, StaggerItem } from "@/components/ui/motion";
import { crews, ruang } from "@/lib/data/community";
import { DEMO_HANDLE, getCreator } from "@/lib/data/creators";
import { karyaBy } from "@/lib/data/karya";
import { CRAFT_LABEL, formatCount } from "@/lib/core/labels";
import { useAuthAction } from "@/lib/stores/intent";
import { useSession, type MyPost } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { rng } from "@/lib/utils";
import { Rumah } from "@/features/rumah/Rumah";
import { useLinkPages } from "@/features/tautan/LinkPageView";
import type { LinkPage } from "@/lib/core/links";
import { rasaOf } from "./art";
import { Bento } from "./Bento";
import { sidikScript } from "./penjelas";
import { ShareProfile } from "./ShareProfile";
import { SidikRasa } from "./SidikRasa";
import { useCreatorLinks } from "./SocialLinks";

type Tab = "karya" | "jejak" | "crew" | "rak" | "tentang";

const NO_POSTS: MyPost[] = [];

function MyPostTile({ post }: { post: MyPost }) {
  return (
    <div>
      <div className="overflow-hidden rounded-md border border-line bg-surface">
        {post.thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={post.thumb} alt={post.title} className="block h-auto w-full" />
        ) : (
          <div className="flex aspect-square" aria-hidden>
            {post.palette.map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}
          </div>
        )}
      </div>
      <p className="mt-2 truncate text-[14px] font-semibold text-ink">{post.title}</p>
      <p className="text-[12px] text-muted">{CRAFT_LABEL[post.craft]} · baru tayang</p>
    </div>
  );
}

function ContributionGraph({ handle }: { handle: string }) {
  const c = getCreator(handle);
  const r = rng(c.hue * 7);
  const weeks = 26;
  return (
    <div>
      <div className="flex gap-[3px]" aria-label={`Grafik berkarya ${weeks} minggu`}>
        {Array.from({ length: weeks }, (_, i) => {
          const recent = weeks - i <= c.signal.minggu;
          const v = recent ? 0.35 + r() * 0.65 : r() * 0.25;
          return (
            <motion.span
              key={i}
              className="h-7 flex-1 origin-bottom rounded-[3px]"
              style={{ background: `color-mix(in oklab, var(--accent) ${Math.round(v * 100)}%, var(--surface-sunken))` }}
              title={`Minggu ${i + 1}`}
              initial={{ scaleY: 0.15, opacity: 0 }}
              animate={{ scaleY: 1, opacity: 1 }}
              transition={{ delay: i * 0.025, duration: 0.4, ease: [0.2, 0, 0, 1] }}
            />
          );
        })}
      </div>
      <p className="mt-2 flex justify-between text-[11px] text-faint"><span>Mei</span><span>Agu</span><span>Nov</span></p>
    </div>
  );
}

const NO_PAGES: LinkPage[] = [];

export function ProfileView({ handle, linkPages = NO_PAGES }: { handle: string; linkPages?: LinkPage[] }) {
  const c = getCreator(handle);
  const list = karyaBy(handle);
  const [tab, setTab] = useState<Tab>("karya");
  const [signalOpen, setSignalOpen] = useState(false);
  const run = useAuthAction();
  const following = useSession((s) => s.following.includes(handle));
  const toggle = useSession((s) => s.toggle);
  const toast = useUI((s) => s.toast);
  const myCrews = crews.filter((cr) => cr.roles.some((r) => r.filledBy === handle));
  const hosted = ruang.filter((r) => r.hosts.includes(handle));
  const jejak = list.filter((k) => k.jejak);
  const myPosts = useSession((s) => s.posts);
  const mine = useSession((s) => s.user?.handle ?? DEMO_HANDLE);
  const posts = handle === mine ? myPosts : NO_POSTS;

  const rasa = useMemo(() => rasaOf(handle, karyaBy(handle)), [handle]);
  const socials = useCreatorLinks(handle, c.links);
  const pages = useLinkPages(handle, linkPages);
  const isOwn = useSession((s) => s.user?.handle === handle);
  const first = c.name.split(" ")[0];
  const crafts = c.crafts.map((cr) => CRAFT_LABEL[cr]).join(" · ");
  const [aboutRasa, setAboutRasa] = useState(false);
  const closeRasa = useCallback(() => setAboutRasa(false), []);
  const script = useMemo(() => {
    const works = karyaBy(handle);
    return sidikScript(getCreator(handle).name, works, rasaOf(handle, works));
  }, [handle]);
  const copyBio = async () => {
    const url = `${location.origin}/@${handle}`;
    try {
      await navigator.clipboard.writeText(url);
      toast({ title: "Tautan bio disalin", body: `${location.host}/@${handle} · tempel di bio Instagram, TikTok, atau YouTube.`, tone: "success" });
    } catch {
      toast({ title: "Tidak bisa menyalin", body: url });
    }
  };

  return (
    <div className="mx-auto max-w-[1100px]">
      {/* Poster identitas: siapa dia lebih dulu, lalu ke mana saja karyanya, lalu rumahnya. */}
      <header className="relative overflow-hidden rounded-xl border border-line bg-surface">
        <div className="grid lg:grid-cols-[minmax(0,1.12fr)_minmax(0,1fr)]">
          <div className="relative order-2 flex flex-col p-6 sm:p-8 lg:order-1 lg:p-10">
            <div className="-mt-16 flex items-end gap-3 lg:mt-0">
              <Avatar handle={handle} size={92} className="ring-4 ring-surface" />
              {c.statuses.length > 0 && <div className="mb-1 flex flex-wrap gap-1.5">{c.statuses.map((st) => <StatusChip key={st} status={st} />)}</div>}
            </div>
            <h1 className="mt-5 text-balance font-display text-[clamp(2.5rem,5.6vw,4.4rem)] font-light leading-[0.95] tracking-[-0.035em]">{c.name}</h1>
            <p className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-[14px] text-muted">
              <span className="font-semibold text-ink">@{c.handle}</span>
              {isOwn && <Link href="/pengaturan" className="text-[12px] font-semibold text-accent hover:underline">Ubah @</Link>}
              <span aria-hidden>·</span> {crafts} <span aria-hidden>·</span>
              <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {c.city}</span>
            </p>
            <p className="mt-5 max-w-xl text-pretty font-display text-[1.3rem] leading-snug">&ldquo;{c.bio}&rdquo;</p>
            {c.isNew && <p className="mt-3 text-[13px] text-success">🌱 Perjalanan dimulai {c.joined}. Sapa dia!</p>}
            <div className="mt-7 flex flex-wrap gap-2">
              {!isOwn && <Button variant={following ? "secondary" : "primary"} onClick={() => run({ type: "ikuti", handle, to: c.name }, () => toggle("following", handle))}>{following ? "Diikuti" : "Ikuti"}</Button>}
              {!isOwn && <Button variant="outline" icon={<MessageCircle className="h-4 w-4" />} onClick={() => run({ type: "ikuti", handle, to: c.name }, () => toast({ title: "Pesan langsung", body: "DM tidak dibangun di showcase (lihat dokumen arsitektur)." }))}>Pesan</Button>}
              {!isOwn && <Button variant="outline" icon={<Coffee className="h-4 w-4" />} onClick={() => toast({ title: `Traktir ${first}`, body: "QRIS / e-wallet via Midtrans, disimulasikan." })}>Traktir</Button>}
              <ShareProfile handle={handle} isOwn={isOwn} />
            </div>
          </div>
          <div className="relative order-1 h-[240px] text-ink sm:h-[300px] lg:order-2 lg:h-auto lg:min-h-[420px]">
            <SidikRasa handle={handle} hue={c.hue} rasa={rasa} className="absolute inset-0 h-full w-full" />
            <button type="button" onClick={() => setAboutRasa(true)} className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-surface/80 lg:left-3 lg:right-auto px-3 py-1.5 text-[12px] font-semibold text-ink backdrop-blur transition-colors hover:bg-surface">
              Sidik Rasa · dari {list.length || "contoh"} karya <HelpCircle className="h-3.5 w-3.5 text-muted" />
            </button>
          </div>
        </div>
        <div className="border-t border-line px-6 sm:px-8 lg:px-10">
          <button type="button" onClick={() => setSignalOpen((o) => !o)} aria-expanded={signalOpen} className="flex w-full flex-wrap items-center gap-x-6 gap-y-2 py-4 text-left">
            <span className="eyebrow text-accent">Signal</span>
            <span className="tabular text-[14px]"><b>✦ <CountUp value={c.signal.minggu} /></b> mgg berkarya</span>
            <span className="tabular text-[14px]"><b><CountUp value={c.signal.kritikBerguna} /></b> kritik berguna</span>
            <span className="tabular text-[14px]"><b><CountUp value={c.signal.proyekRilis} /></b> proyek rilis</span>
            {c.signal.mengajar && <span className="tabular text-[14px]">mengajar <b>{c.signal.mengajar}</b> orang</span>}
            {c.signal.host && <span className="text-[14px]">Host <b>{c.signal.host}</b></span>}
            <span className="ml-auto text-[12px] font-semibold text-muted">{signalOpen ? "Tutup" : "Detail per craft"}</span>
          </button>
          <AnimatePresence>
            {signalOpen && (
              <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                <div className="grid gap-6 pb-6 md:grid-cols-[1fr_1.2fr]">
                  <div className="space-y-3">
                    {c.crafts.map((cr, i) => (
                      <div key={cr} className="rounded-md bg-sunken p-4">
                        <p className="font-semibold">{CRAFT_LABEL[cr]}</p>
                        <p className="tabular mt-1 text-[13px] text-muted">{Math.round(c.signal.kritikBerguna / (i + 1))} kritik berguna · {Math.max(1, c.signal.proyekRilis - i)} rilis · level {i === 0 ? "senior" : "berkembang"}</p>
                      </div>
                    ))}
                    <p className="text-[12px] text-faint">Signal dihitung per craft dan tidak bisa dibeli. Endorsement hanya dari orang yang pernah kerja bareng.</p>
                  </div>
                  <div>
                    <p className="eyebrow text-muted">Grafik berkarya · mingguan</p>
                    <div className="mt-3"><ContributionGraph handle={handle} /></div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </header>

      <Bento handle={handle} name={c.name} socials={socials} pages={pages} isOwn={isOwn} onCopy={copyBio} />

      <section aria-label={`Rumah ${c.name}`} className="mt-10">
        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <h2 className="heading-2">Rumah {first}</h2>
          <p className="text-[13px] text-muted">Geser atau pakai panah untuk berkeliling ruangannya.</p>
        </div>
        <Rumah handle={handle} />
      </section>

      <Sheet open={aboutRasa} onClose={closeRasa} label="Tentang Sidik Rasa" className="sm:!max-w-lg">
        <div className="p-6 pt-12">
          <Penjelas script={script} eyebrow="Apa itu Sidik Rasa?" />
        </div>
      </Sheet>

      <div className="mt-10">
        <Segmented
          label="Bagian profil"
          value={tab}
          onChange={setTab}
          options={[
            { value: "karya", label: <>Karya <span className="tabular text-faint">{list.length + posts.length}</span></> },
            { value: "jejak", label: "Jejak" },
            { value: "crew", label: "Crew" },
            { value: "rak", label: "Rak" },
            { value: "tentang", label: "Tentang" },
          ]}
        />
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={tab} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="mt-6">
          {tab === "karya" &&
            (list.length + posts.length ? (
              <Stagger className="columns-2 gap-4 md:columns-3 [&>*]:mb-6">
                {posts.map((p) => <StaggerItem key={p.id} className="break-inside-avoid"><MyPostTile post={p} /></StaggerItem>)}
                {list.map((k, i) => (
                  <StaggerItem key={k.id} className="break-inside-avoid">
                    {i === 0 && <p className="mb-1.5 text-[11px] font-semibold text-accent">📌 Disematkan</p>}
                    <KaryaTile karya={k} />
                  </StaggerItem>
                ))}
              </Stagger>
            ) : (
              <EmptyState title="Belum ada karya" body="Profil baru tidak pernah terlihat kosong: Jejak pertama akan tampil di sini sebagai sorotan." />
            ))}
          {tab === "jejak" &&
            (jejak.length ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {jejak.map((k) => (
                  <Link key={k.id} href={`/k/${k.id}`} className="rounded-lg border border-dashed border-line-strong p-4">
                    <div className="grid grid-cols-4 gap-1.5">
                      {k.jejak!.map((s) => (
                        <div key={s.label} className="overflow-hidden rounded-md bg-sunken">
                          <KaryaArt karya={k} ratio={1} stage={s.stage} fit="cover" className="aspect-square w-full" />
                          <p className="py-1 text-center text-[11px] font-semibold text-muted">{s.label}</p>
                        </div>
                      ))}
                    </div>
                    <p className="mt-3 font-semibold">{k.title}</p>
                  </Link>
                ))}
              </div>
            ) : (
              <EmptyState title="Belum ada Jejak" body="Proses juga konten. Sketsa dan WIP akan tampil di sini." />
            ))}
          {tab === "crew" && (
            <div className="grid gap-4 sm:grid-cols-2">
              {myCrews.map((cr) => (
                <Link key={cr.slug} href={`/crew/${cr.slug}`} className="rounded-lg border border-line bg-surface p-5 hover:shadow-md">
                  <Pill tone={cr.status === "Rilis" ? "success" : "tint"}>{cr.status}</Pill>
                  <p className="mt-3 font-display text-xl">{cr.title}</p>
                  <p className="mt-1 text-[13px] text-muted">Peran: {cr.roles.find((r) => r.filledBy === handle)?.title}</p>
                  <div className="mt-3"><AvatarStack handles={cr.roles.filter((r) => r.filledBy).map((r) => r.filledBy!)} /></div>
                </Link>
              ))}
              {hosted.map((r) => (
                <Link key={r.slug} href={`/ruang/${r.slug}`} className="rounded-lg border border-line bg-surface p-5 hover:shadow-md">
                  <Pill>Host Ruang</Pill>
                  <p className="mt-3 font-display text-xl">{r.name}</p>
                  <p className="tabular mt-1 text-[13px] text-muted">{formatCount(r.members)} anggota</p>
                </Link>
              ))}
              {myCrews.length + hosted.length === 0 && <EmptyState title="Belum ada Crew" body="Crew muncul di sini setelah bergabung atau merilis proyek bersama." />}
            </div>
          )}
          {tab === "rak" && <EmptyState title="Rak masih kosong" body="Rak-mu masih kosong. Simpan karya yang bikin kamu berhenti scroll." action={<Link href="/jelajah" className="text-sm font-semibold text-accent">Jelajah karya →</Link>} />}
          {tab === "tentang" && (
            <dl className="grid gap-6 rounded-lg border border-line bg-surface p-5 sm:grid-cols-2">
              <div><dt className="eyebrow text-muted">Tools</dt><dd className="mt-2 flex flex-wrap gap-1.5">{c.tools.map((t) => <span key={t} className="rounded-full bg-sunken px-2.5 py-1 text-[13px]">{t}</span>)}</dd></div>
              <div><dt className="eyebrow text-muted">Bergabung</dt><dd className="mt-2">{c.joined}</dd></div>
              <div><dt className="eyebrow text-muted">Pengikut</dt><dd className="tabular mt-2 text-[14px] text-muted">{formatCount(c.followers)} · sengaja tidak ditonjolkan</dd></div>
              <div><dt className="eyebrow text-muted">Peran</dt><dd className="mt-2">{c.role}</dd></div>
            </dl>
          )}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
