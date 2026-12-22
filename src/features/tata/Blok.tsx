"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { useMemo, useState, type ReactNode } from "react";
import { ArrowUpRight, BookOpen, Coffee, Hammer, Headphones, Link2, MapPin, MessageCircle, Plus, Sprout } from "lucide-react";
import { KaryaArt } from "@/components/art/KaryaArt";
import { KaryaTile } from "@/components/karya/KaryaTile";
import { Avatar, AvatarStack, Pill, StatusChip } from "@/components/ui/primitives";
import { Button } from "@/components/ui/Button";
import { CountUp } from "@/components/ui/motion";
import { EmbedTile, ItemTile } from "@/features/profil/Bento";
import { Mosaik, type Tambahan } from "@/features/profil/kartu/Mosaik";
import { useKartuProfil } from "@/features/profil/kartu/store";
import { ShareProfile } from "@/features/profil/ShareProfile";
import { SocialIcon, SocialLinksEditor, useCreatorLinks } from "@/features/profil/SocialLinks";
import { Rumah } from "@/features/rumah/Rumah";
import { barangById } from "@/features/toko/katalog";
import { Bentuk, Bingkai, LabelLangka, PratinjauBarang, Stiker } from "@/features/toko/Seni";
import type { Milik } from "@/features/toko/store";
import { CRAFT_LABEL, formatCount } from "@/lib/core/labels";
import { pageHref, type LinkItem, type LinkPage } from "@/lib/core/links";
import { embedFromUrl, embedOf, SOCIAL } from "@/lib/core/social";
import type { SocialPlatform } from "@/lib/core/types";
import { crews, ruang } from "@/lib/data/community";
import { findCreator, getCreator } from "@/lib/data/creators";
import { getKarya, karyaBy } from "@/lib/data/karya";
import { useAuthAction } from "@/lib/stores/intent";
import { useSession, type MyPost } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { cn, rng } from "@/lib/utils";
import type { KartuData } from "@/lib/kartu/types";
import { Alat, Angka, Buka, KartuNama, Proyek, Tanya, Waktu } from "./BlokKreator";
import type { Blok, RumahDoc, Tema } from "./types";

/**
 * Isi setiap jenis blok. Komponen situs lain (KaryaTile, Avatar, Button)
 * ikut tema profil karena token warnanya dipetakan ulang di Kanvas.
 */

export interface BlokCtx {
  handle: string;
  isOwn: boolean;
  tema: Tema;
  pages: LinkPage[];
  milik: Milik[];
  /** data kartu tautan dari server (features/profil/kartu) */
  kartu: KartuData[];
  rumah: RumahDoc;
  onRumah?: (patch: RumahDoc | null) => void;
  /** warna mengikuti Trend yang sedang diikuti penonton (dunia.css .tata-ikut) */
  ikutTrend?: boolean;
  /** sedang di Mode Tata: tampilkan petunjuk untuk blok kosong */
  edit: boolean;
}

function Kosong({ children, ctx }: { children: ReactNode; ctx: BlokCtx }) {
  if (!ctx.isOwn && !ctx.edit) return <p className="tata-muted flex h-full items-center justify-center p-4 text-center text-[13px]">Belum diisi.</p>;
  return <p className="tata-muted flex h-full items-center justify-center rounded-[calc(var(--p-radius)*0.6)] border border-dashed tata-garis p-4 text-center text-[13px]">{children}</p>;
}

export function NamaEfek({ nama, efek, className }: { nama: string; efek: Tema["efekNama"]; className?: string }) {
  return <span className={cn(efek !== "tanpa" && `efek-${efek}`, className)} data-text={nama}>{nama}</span>;
}

// ── identitas ───────────────────────────────────────────────────────

function Identitas({ b, ctx }: { b: Extract<Blok, { jenis: "identitas" }>; ctx: BlokCtx }) {
  const c = getCreator(ctx.handle);
  const run = useAuthAction();
  const following = useSession((s) => s.following.includes(ctx.handle));
  const toggle = useSession((s) => s.toggle);
  const toast = useUI((s) => s.toast);
  const first = c.name.split(" ")[0];
  const crafts = c.crafts.map((cr) => CRAFT_LABEL[cr]).join(" · ");
  const v = b.isi.varian;
  const center = v === "tengah";
  const avatar = (size: number) => (
    <Bingkai id={ctx.tema.bingkai} size={size}>
      <Avatar handle={ctx.handle} size={size} className="ring-4 ring-[var(--p-surface)]" />
    </Bingkai>
  );
  const actions = (
    <div className={cn("flex flex-wrap gap-2", center && "justify-center")}>
      {!ctx.isOwn && <Button variant={following ? "secondary" : "primary"} onClick={() => run({ type: "ikuti", handle: ctx.handle, to: c.name }, () => toggle("following", ctx.handle))}>{following ? "Diikuti" : "Ikuti"}</Button>}
      {!ctx.isOwn && <Button variant="outline" icon={<MessageCircle className="h-4 w-4" />} onClick={() => run({ type: "ikuti", handle: ctx.handle, to: c.name }, () => toast({ title: "Pesan langsung", body: "DM tidak dibangun di showcase." }))}>Pesan</Button>}
      {!ctx.isOwn && v !== "ringkas" && <Button variant="outline" icon={<Coffee className="h-4 w-4" />} onClick={() => toast({ title: `Traktir ${first}`, body: "QRIS / e-wallet via Midtrans, disimulasikan." })}>Traktir</Button>}
      <ShareProfile handle={ctx.handle} isOwn={ctx.isOwn} />
    </div>
  );
  if (v === "ringkas")
    return (
      <div className="flex h-full flex-wrap items-center gap-5 p-5 sm:p-7">
        {avatar(84)}
        <div className="min-w-0 flex-1">
          <h1 className="tata-judul text-[clamp(1.8rem,3.6vw,3rem)] leading-[1] tracking-[-0.03em]"><NamaEfek nama={c.name} efek={ctx.tema.efekNama} /></h1>
          <p className="tata-muted mt-1.5 text-[14px]">{[`@${c.handle}`, crafts, c.city].filter(Boolean).join(" · ")}</p>
          {(b.isi.tagline || c.bio) && <p className="mt-2 max-w-xl text-[15px]">{b.isi.tagline || c.bio}</p>}
        </div>
        {actions}
      </div>
    );
  return (
    <div className={cn("flex h-full flex-col p-6 sm:p-8", center ? "items-center justify-center text-center" : "justify-center")}>
      <div className={cn("flex items-end gap-3", center && "flex-col items-center")}>
        {avatar(center ? 112 : 96)}
        {c.statuses.length > 0 && <div className="mb-1 flex flex-wrap gap-1.5">{c.statuses.map((st) => <StatusChip key={st} status={st} />)}</div>}
      </div>
      <h1 className="tata-judul mt-5 text-balance text-[clamp(2.4rem,5.4vw,4.6rem)] leading-[0.95] tracking-[-0.035em]">
        <NamaEfek nama={c.name} efek={ctx.tema.efekNama} />
      </h1>
      <p className="tata-muted mt-3 flex flex-wrap items-center gap-x-2 text-[14px]">
        <span className="font-semibold" style={{ color: "var(--b-tinta, var(--p-ink))" }}>@{c.handle}</span>
        {crafts && <><span aria-hidden>·</span> {crafts}</>}
        {c.city && <><span aria-hidden>·</span> <span className="inline-flex items-center gap-1"><MapPin className="h-3.5 w-3.5" /> {c.city}</span></>}
      </p>
      {(b.isi.tagline || c.bio) && <p className={cn("tata-judul mt-4 max-w-xl text-pretty text-[1.3rem] leading-snug", center && "mx-auto")}>{b.isi.tagline || c.bio}</p>}
      <div className="mt-6">{actions}</div>
    </div>
  );
}

// ── tautan ──────────────────────────────────────────────────────────

function TautanIsi({ b, ctx }: { b: Extract<Blok, { jenis: "tautan" }>; ctx: BlokCtx }) {
  const c = getCreator(ctx.handle);
  const socials = useCreatorLinks(ctx.handle, c.links);
  const primary = b.isi.halaman ? ctx.pages.find((p) => p.primary) : undefined;
  const items = useMemo(() => primary?.items.filter((i) => i.enabled && i.kind !== "header") ?? [], [primary]);
  if (!socials.length && !items.length) return ctx.isOwn ? null : <Kosong ctx={ctx}>Belum ada tautan.</Kosong>;
  if (b.isi.tampilan === "ikon")
    return (
      <ul className="flex h-full flex-wrap content-center items-center justify-center gap-3 p-4">
        {socials.map(([p, url]) => (
          <li key={p}>
            <a href={url} target="_blank" rel="noopener noreferrer me" aria-label={`${c.name} di ${SOCIAL[p].label}`} title={SOCIAL[p].label} className="flex h-14 w-14 items-center justify-center rounded-full text-white shadow-[0_8px_20px_-10px_rgba(0,0,0,0.6)] transition-transform hover:-translate-y-1 hover:rotate-[-6deg]" style={{ background: SOCIAL[p].color }}>
              <SocialIcon platform={p} className="h-6 w-6" />
            </a>
          </li>
        ))}
        {items.map((it) =>
          it.kind === "link" && it.url ? (
            <li key={it.id}>
              <a href={it.url} target="_blank" rel="noopener noreferrer nofollow ugc" className="inline-flex h-14 items-center gap-2 rounded-full border tata-garis px-5 text-[14px] font-semibold">
                {it.label} <ArrowUpRight className="h-4 w-4" />
              </a>
            </li>
          ) : null,
        )}
      </ul>
    );
  if (b.isi.tampilan === "daftar")
    return (
      <ul className="flex h-full flex-col justify-center gap-2 overflow-y-auto p-4">
        {socials.map(([p, url]) => (
          <li key={p}>
            <a href={url} target="_blank" rel="noopener noreferrer me" aria-label={`${c.name} di ${SOCIAL[p].label}`} className="group flex items-center gap-3 rounded-[calc(var(--p-radius)*0.6)] border tata-garis px-3 py-2.5 transition-colors hover:bg-[color-mix(in_srgb,var(--p-accent)_10%,transparent)]">
              <span className="flex h-8 w-8 items-center justify-center rounded-full text-white" style={{ background: SOCIAL[p].color }}><SocialIcon platform={p} className="h-4 w-4" /></span>
              <span className="flex-1 text-[14px] font-semibold">{SOCIAL[p].label}</span>
              <ArrowUpRight className="h-4 w-4 opacity-60 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
            </a>
          </li>
        ))}
        {items.map((it) =>
          it.kind === "link" && it.url ? (
            <li key={it.id}>
              <a href={it.url} target="_blank" rel="noopener noreferrer nofollow ugc" className="flex items-center gap-3 rounded-[calc(var(--p-radius)*0.6)] border tata-garis px-3 py-2.5 text-[14px] font-semibold">{it.label} <ArrowUpRight className="ml-auto h-4 w-4 opacity-60" /></a>
            </li>
          ) : null,
        )}
      </ul>
    );
  return <TautanKartu b={b} ctx={ctx} socials={socials} items={items} page={primary?.slug} />;
}

const LEBAR_PAPAN = 1100;
/** Kartu per platform yang mengisi blok tepat, berapa pun jumlahnya (lihat profil/kartu). */
function TautanKartu({ b, ctx, socials, items, page }: { b: Extract<Blok, { jenis: "tautan" }>; ctx: BlokCtx; socials: [SocialPlatform, string][]; items: LinkItem[]; page?: string }) {
  const c = getCreator(ctx.handle);
  const kartu = useKartuProfil(ctx.handle, socials, ctx.kartu);
  const track = !ctx.isOwn;
  const tambahan = useMemo<Tambahan[]>(
    () => items.map((it) => ({ id: it.id, bobot: it.kind === "karya" ? 1.1 : 0.9, rasio: 2.2, isi: (w: number, h: number) => <ItemTile item={it} handle={ctx.handle} page={page ?? ""} track={track} w={w} h={h} /> })),
    [items, ctx.handle, page, track],
  );
  // ukuran blok sebelum diukur di klien: baris kisi 40 px + jarak 12 px, dikurangi baris tombol
  const perkiraan = { w: ((LEBAR_PAPAN + 12) / 12) * b.w - 36, h: b.h * 52 - 36 };
  return (
    <div className="h-full p-3">
      <Mosaik socials={socials} kartu={kartu} owner={c.name} tambahan={tambahan} perkiraan={perkiraan} />
    </div>
  );
}

function Tautan({ b, ctx }: { b: Extract<Blok, { jenis: "tautan" }>; ctx: BlokCtx }) {
  const c = getCreator(ctx.handle);
  const socials = useCreatorLinks(ctx.handle, c.links);
  const [atur, setAtur] = useState(false);
  const others = b.isi.halaman ? ctx.pages.filter((p) => !p.primary) : [];
  return (
    <div role="region" aria-label={`Tautan ${c.name}`} className="flex h-full flex-col">
      <div className="min-h-0 flex-1">
        <TautanIsi b={b} ctx={ctx} />
      </div>
      {(others.length > 0 || (ctx.isOwn && !ctx.edit)) && (
        <div className="flex flex-wrap items-center gap-2 px-4 pb-3 text-[12px]">
          {others.map((p) => (
            <Link key={p.slug} href={pageHref(ctx.handle, p)} className="inline-flex h-8 items-center gap-1.5 rounded-full border tata-garis px-3 font-semibold">
              <Link2 className="h-3.5 w-3.5 opacity-60" /> {p.title}
            </Link>
          ))}
          {ctx.isOwn && !ctx.edit && (
            <>
              <button type="button" onClick={() => setAtur(true)} className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 font-semibold tata-aksen hover:bg-[color-mix(in_srgb,var(--p-accent)_12%,transparent)]">
                <Plus className="h-3.5 w-3.5" /> {socials.length ? "Atur platform" : "Hubungkan Spotify, Instagram, …"}
              </button>
              <Link href="/pengaturan/tautan" className="inline-flex h-8 items-center rounded-full px-3 font-semibold tata-muted hover:underline">Halaman tautan</Link>
              <SocialLinksEditor key={String(atur)} open={atur} onClose={() => setAtur(false)} current={socials} />
            </>
          )}
        </div>
      )}
    </div>
  );
}

// ── karya ───────────────────────────────────────────────────────────

function MyPostTile({ post }: { post: MyPost }) {
  return (
    <div>
      <div className="overflow-hidden rounded-md border tata-garis">
        {post.thumb ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={post.thumb} alt={post.title} className="block h-auto w-full" />
        ) : (
          <div className="flex aspect-square" aria-hidden>{post.palette.map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}</div>
        )}
      </div>
      <p className="mt-2 truncate text-[14px] font-semibold">{post.title}</p>
    </div>
  );
}

const NO_POSTS: MyPost[] = [];

function KaryaBlok({ b, ctx }: { b: Extract<Blok, { jenis: "karya" }>; ctx: BlokCtx }) {
  const all = useMemo(() => karyaBy(ctx.handle), [ctx.handle]);
  const posts = useSession((s) => (ctx.isOwn ? s.posts : NO_POSTS));
  const list = b.isi.sumber === "pilihan" ? b.isi.ids.map((id) => getKarya(id)).filter((k): k is NonNullable<typeof k> => !!k) : b.isi.sumber === "jejak" ? all.filter((k) => k.jejak) : all;
  if (!list.length && !(b.isi.sumber === "semua" && posts.length)) return <Kosong ctx={ctx}>{b.isi.sumber === "pilihan" ? "Pilih karya yang ingin dipajang dari pengaturan blok." : "Karya yang kamu unggah akan tampil di sini."}</Kosong>;
  if (b.isi.tampilan === "pita")
    return (
      <div className="no-scrollbar flex h-full snap-x gap-3 overflow-x-auto p-4">
        {list.map((k) => (
          <Link key={k.id} href={`/k/${k.id}`} className="group relative h-full w-[min(260px,70%)] shrink-0 snap-start overflow-hidden rounded-[calc(var(--p-radius)*0.7)]">
            <KaryaArt karya={k} ratio={0.8} fit="cover" sizes="260px" className="h-full w-full transition-transform duration-700 group-hover:scale-105" />
            <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent p-3 text-[14px] font-semibold text-white">{k.title}</span>
          </Link>
        ))}
      </div>
    );
  const cols = Math.max(1, Math.min(5, b.isi.kolom));
  if (b.isi.tampilan === "kisi")
    return (
      <div className="grid h-full content-start gap-3 overflow-y-auto p-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {list.map((k) => (
          <Link key={k.id} href={`/k/${k.id}`} className="group overflow-hidden rounded-[calc(var(--p-radius)*0.6)]">
            <KaryaArt karya={k} ratio={1} fit="cover" sizes="300px" className="aspect-square w-full transition-transform duration-700 group-hover:scale-105" />
          </Link>
        ))}
      </div>
    );
  return (
    <div className="h-full overflow-y-auto p-4" style={{ columnCount: cols, columnGap: 16 }}>
      {b.isi.sumber === "semua" && posts.map((p) => <div key={p.id} className="mb-5 break-inside-avoid"><MyPostTile post={p} /></div>)}
      {list.map((k) => <div key={k.id} className="mb-5 break-inside-avoid"><KaryaTile karya={k} /></div>)}
    </div>
  );
}

// ── favorit, pengaruh, kurasi ───────────────────────────────────────

function Favorit({ b, ctx }: { b: Extract<Blok, { jenis: "favorit" }>; ctx: BlokCtx }) {
  const list = b.isi.ids.slice(0, b.isi.jumlah).map((id) => getKarya(id));
  if (!list.some(Boolean)) return <Kosong ctx={ctx}>Pilih {b.isi.jumlah} karya yang paling membentuk caramu berkarya. Boleh karya siapa saja.</Kosong>;
  return (
    <ol className="grid h-full gap-3 p-4" style={{ gridTemplateColumns: `repeat(${b.isi.jumlah}, minmax(0, 1fr))` }}>
      {Array.from({ length: b.isi.jumlah }, (_, i) => {
        const k = list[i];
        return (
          <li key={i} className="relative min-h-0">
            {k ? (
              <Link href={`/k/${k.id}`} className="group block h-full overflow-hidden rounded-[calc(var(--p-radius)*0.6)] shadow-[0_14px_30px_-18px_rgba(0,0,0,0.6)] transition-transform duration-300 hover:-translate-y-1 hover:rotate-[-1.5deg]" title={`${k.title} · ${findCreator(k.owner)?.name ?? k.owner}`}>
                <KaryaArt karya={k} ratio={0.67} fit="cover" sizes="240px" className="h-full w-full" />
                <span className="absolute inset-x-0 bottom-0 translate-y-full bg-black/70 p-2 text-[12px] font-semibold text-white transition-transform group-hover:translate-y-0">{k.title}</span>
              </Link>
            ) : (
              <span className="block h-full rounded-[calc(var(--p-radius)*0.6)] border border-dashed tata-garis" />
            )}
            <span className="tata-judul absolute -left-1 -top-2 text-[1.6rem] leading-none tata-aksen drop-shadow">{i + 1}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Pengaruh({ b, ctx }: { b: Extract<Blok, { jenis: "pengaruh" }>; ctx: BlokCtx }) {
  const items = b.isi.items.filter((x) => findCreator(x.handle));
  if (!items.length) return <Kosong ctx={ctx}>Siapa yang membentuk caramu berkarya? Tambahkan kreator dan satu kalimat alasannya.</Kosong>;
  return (
    <ul className="flex h-full flex-col justify-center gap-3 overflow-y-auto p-4">
      {items.map((x) => {
        const c = findCreator(x.handle)!;
        return (
          <li key={x.handle}>
            <Link href={`/@${x.handle}`} className="group flex items-center gap-3">
              <Avatar handle={x.handle} size={42} />
              <span className="min-w-0">
                <span className="block text-[14px] font-semibold group-hover:underline">{c.name}</span>
                {x.catatan && <span className="tata-muted block text-[13px] leading-snug">{x.catatan}</span>}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

function Kurasi({ b, ctx }: { b: Extract<Blok, { jenis: "kurasi" }>; ctx: BlokCtx }) {
  const list = b.isi.ids.map((id) => getKarya(id)).filter((k): k is NonNullable<typeof k> => !!k);
  const owners = [...new Set(list.map((k) => k.owner))];
  return (
    <div className="flex h-full flex-col p-4">
      <div className="flex gap-4">
        <div className="grid h-28 w-28 shrink-0 grid-cols-2 overflow-hidden rounded-[calc(var(--p-radius)*0.5)] shadow-lg sm:h-32 sm:w-32">
          {Array.from({ length: 4 }, (_, i) => (list[i] ? <KaryaArt key={i} karya={list[i]} ratio={1} fit="cover" sizes="64px" className="h-full w-full" grain={false} /> : <span key={i} className="bg-[color-mix(in_srgb,var(--p-accent)_18%,transparent)]" />))}
        </div>
        <div className="min-w-0 self-end">
          <p className="eyebrow tata-aksen">Kurasi</p>
          <p className="tata-judul mt-1 text-[1.6rem] leading-tight">{b.isi.judul || "Tanpa judul"}</p>
          {b.isi.deskripsi && <p className="tata-muted mt-1 line-clamp-2 text-[13px]">{b.isi.deskripsi}</p>}
          <p className="tata-muted mt-1 text-[12px]">{list.length} karya · {owners.length} kreator</p>
        </div>
      </div>
      {list.length ? (
        <ol className="mt-4 min-h-0 flex-1 divide-y tata-garis overflow-y-auto">
          {list.map((k, i) => (
            <li key={k.id}>
              <Link href={`/k/${k.id}`} className="flex items-center gap-3 py-2 hover:opacity-80">
                <span className="tabular tata-muted w-5 text-right text-[12px]">{i + 1}</span>
                <KaryaArt karya={k} ratio={1} fit="cover" sizes="40px" className="h-10 w-10 shrink-0 rounded-md" grain={false} />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[14px] font-semibold">{k.title}</span>
                  <span className="tata-muted block truncate text-[12px]">{findCreator(k.owner)?.name ?? k.owner} · {CRAFT_LABEL[k.craft]}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      ) : (
        <div className="mt-4 flex-1"><Kosong ctx={ctx}>Kumpulkan karya siapa saja menjadi satu album, seperti playlist.</Kosong></div>
      )}
    </div>
  );
}

// ── teks, sedang, perjalanan ────────────────────────────────────────

const UKURAN = { kecil: "text-[15px] leading-relaxed", sedang: "text-[19px] leading-relaxed", besar: "text-[clamp(1.4rem,2.6vw,2.1rem)] leading-snug", raksasa: "text-[clamp(2.2rem,5.6vw,4.8rem)] leading-[0.95] tracking-[-0.03em]" };

function Teks({ b, ctx }: { b: Extract<Blok, { jenis: "teks" }>; ctx: BlokCtx }) {
  const { isi, ukuran, gaya } = b.isi;
  if (!isi.trim()) return <Kosong ctx={ctx}>Tulis manifesto, cerita, atau satu kalimat yang mewakilimu.</Kosong>;
  return (
    <div className={cn("flex h-full flex-col justify-center overflow-y-auto p-6", b.gaya.rata === "tengah" && "items-center text-center")}>
      {gaya === "kutipan" && <span aria-hidden className="tata-judul tata-aksen -mb-4 text-[5rem] leading-none">&ldquo;</span>}
      <p className={cn("whitespace-pre-line text-pretty", UKURAN[ukuran], gaya !== "biasa" && "tata-judul", gaya === "manifesto" && "uppercase")}>{isi}</p>
    </div>
  );
}

function Sedang({ b, ctx }: { b: Extract<Blok, { jenis: "sedang" }>; ctx: BlokCtx }) {
  const rows = [
    { icon: Hammer, label: "Mengerjakan", v: b.isi.mengerjakan },
    { icon: Headphones, label: "Mendengarkan", v: b.isi.mendengarkan },
    { icon: BookOpen, label: "Membaca", v: b.isi.membaca },
    { icon: Sprout, label: "Belajar", v: b.isi.belajar },
  ].filter((r) => r.v.trim());
  if (!rows.length) return <Kosong ctx={ctx}>Apa yang sedang kamu kerjakan, dengarkan, baca, dan pelajari?</Kosong>;
  return (
    <ul className="flex h-full flex-col justify-center gap-3 p-5">
      {rows.map(({ icon: Icon, label, v }) => (
        <li key={label} className="flex items-start gap-3">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[color-mix(in_srgb,var(--p-accent)_16%,transparent)] tata-aksen"><Icon className="h-4 w-4" /></span>
          <span className="min-w-0">
            <span className="tata-muted block text-[11px] font-semibold uppercase tracking-[0.12em]">{label}</span>
            <span className="block text-[15px] font-medium leading-snug">{v}</span>
          </span>
        </li>
      ))}
    </ul>
  );
}

function Perjalanan({ b, ctx }: { b: Extract<Blok, { jenis: "perjalanan" }>; ctx: BlokCtx }) {
  if (!b.isi.items.length) return <Kosong ctx={ctx}>Tambahkan tonggak penting: karya pertama, pameran, kolaborasi.</Kosong>;
  return (
    <ol className="relative h-full overflow-y-auto p-5 pl-9">
      <span aria-hidden className="absolute bottom-5 left-[22px] top-5 w-px bg-[var(--p-line)]" />
      {b.isi.items.map((it, i) => (
        <li key={i} className="relative pb-4 last:pb-0">
          <svg viewBox="0 0 12 12" aria-hidden className="absolute -left-[21px] top-1 h-3 w-3"><path d="M6 0 L12 6 L6 12 L0 6 Z" fill="var(--p-accent)" /></svg>
          <span className="tabular tata-judul tata-aksen block text-[1.1rem] leading-none">{it.tahun}</span>
          <span className="mt-1 block text-[14px] leading-snug">{it.teks}</span>
        </li>
      ))}
    </ol>
  );
}

// ── etalase, pemutar, hiasan ────────────────────────────────────────

function Etalase({ b, ctx }: { b: Extract<Blok, { jenis: "etalase" }>; ctx: BlokCtx }) {
  const items = b.isi.ids.map((id) => ({ b: barangById(id), m: ctx.milik.find((m) => m.id === id) })).filter((x) => x.b && x.m);
  if (!items.length) return <Kosong ctx={ctx}>Pamerkan barang langka dari koleksimu. Kunjungi Toko untuk mendapatkannya.</Kosong>;
  return (
    <ul className="grid h-full content-center gap-3 overflow-y-auto p-4" style={{ gridTemplateColumns: `repeat(${Math.min(4, items.length)}, minmax(0, 1fr))` }}>
      {items.map(({ b: it, m }) => (
        <li key={it!.id} className="flex flex-col items-center rounded-[calc(var(--p-radius)*0.6)] border tata-garis p-3 text-center" style={{ boxShadow: `inset 0 -40px 60px -40px hsl(${it!.hue} 80% 60% / .45)` }}>
          <PratinjauBarang barang={it!} className="h-20 w-20" />
          <span className="mt-2 line-clamp-1 text-[13px] font-semibold">{it!.nama}</span>
          <LabelLangka barang={it!} serial={m!.serial} />
        </li>
      ))}
    </ul>
  );
}

function Pemutar({ b, ctx }: { b: Extract<Blok, { jenis: "pemutar" }>; ctx: BlokCtx }) {
  const c = getCreator(ctx.handle);
  const links = useCreatorLinks(ctx.handle, c.links);
  const found = embedFromUrl(b.isi.url) ?? links.map(([p, url]) => ({ platform: p, url, embed: embedOf(p, url) })).find((x) => x.embed) ?? null;
  if (!found?.embed) return <Kosong ctx={ctx}>Tempel tautan lagu, album, playlist, atau video dari Spotify, YouTube, SoundCloud, atau Apple Music.</Kosong>;
  return (
    <div className="grid h-full grid-cols-2 grid-rows-2 p-3">
      <EmbedTile platform={found.platform} url={found.url} embed={found.embed} owner={c.name} />
    </div>
  );
}

function Hiasan({ b }: { b: Extract<Blok, { jenis: "hiasan" }> }) {
  const { bentuk, warna, putar, gerak, teks } = b.isi;
  const stiker = bentuk.startsWith("stiker-");
  return (
    <div className="flex h-full flex-col items-center justify-center p-3">
      <div className={cn("relative h-full max-h-full min-h-0 w-full flex-1", gerak !== "diam" && `gerak-${gerak}`)} style={{ transform: `rotate(${putar}deg)` }}>
        {stiker ? <Stiker id={bentuk} className="h-full w-full" /> : <Bentuk id={bentuk} warna={warna} className="h-full w-full drop-shadow-[0_10px_20px_rgba(0,0,0,0.2)]" />}
      </div>
      {teks && <p className="tata-judul mt-2 text-center text-[15px]">{teks}</p>}
    </div>
  );
}

// ── signal, crew ────────────────────────────────────────────────────

function Grafik({ handle }: { handle: string }) {
  const c = getCreator(handle);
  const r = rng(c.hue * 7);
  return (
    <div className="flex h-10 gap-[3px]" aria-label="Grafik berkarya 26 minggu">
      {Array.from({ length: 26 }, (_, i) => {
        const recent = 26 - i <= c.signal.minggu;
        const v = recent ? 0.35 + r() * 0.65 : r() * 0.25;
        return (
          <motion.span
            key={i}
            className="flex-1 origin-bottom rounded-[3px]"
            style={{ background: `color-mix(in oklab, var(--p-accent) ${Math.round(v * 100)}%, color-mix(in srgb, var(--p-ink) 8%, transparent))` }}
            initial={{ scaleY: 0.15, opacity: 0 }}
            whileInView={{ scaleY: 1, opacity: 1 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.025, duration: 0.4 }}
          />
        );
      })}
    </div>
  );
}

function Signal({ ctx }: { ctx: BlokCtx }) {
  const c = getCreator(ctx.handle);
  return (
    <div className="flex h-full flex-col justify-center gap-3 p-5">
      <div className="flex flex-wrap gap-x-6 gap-y-1 text-[14px]">
        <span className="tabular"><b className="tata-judul text-[1.5rem]">✦ <CountUp value={c.signal.minggu} /></b> mgg berkarya</span>
        <span className="tabular"><b className="tata-judul text-[1.5rem]"><CountUp value={c.signal.kritikBerguna} /></b> kritik berguna</span>
        <span className="tabular"><b className="tata-judul text-[1.5rem]"><CountUp value={c.signal.proyekRilis} /></b> proyek rilis</span>
      </div>
      <Grafik handle={ctx.handle} />
    </div>
  );
}

function CrewBlok({ ctx }: { ctx: BlokCtx }) {
  const mine = crews.filter((cr) => cr.owner === ctx.handle || cr.roles.some((r) => r.filledBy === ctx.handle));
  const hosted = ruang.filter((r) => r.hosts.includes(ctx.handle));
  if (!mine.length && !hosted.length) return <Kosong ctx={ctx}>Crew dan Ruang yang kamu ikuti akan muncul di sini.</Kosong>;
  return (
    <ul className="grid h-full content-start gap-2 overflow-y-auto p-4">
      {mine.map((cr) => (
        <li key={cr.slug}>
          <Link href={`/crew/${cr.slug}`} className="flex items-center gap-3 rounded-[calc(var(--p-radius)*0.5)] border tata-garis p-3 hover:opacity-90">
            <Pill tone={cr.status === "Rilis" ? "success" : "tint"}>{cr.status}</Pill>
            <span className="min-w-0 flex-1 truncate font-semibold">{cr.title}</span>
            <AvatarStack handles={cr.roles.filter((r) => r.filledBy).map((r) => r.filledBy!)} size={22} />
          </Link>
        </li>
      ))}
      {hosted.map((r) => (
        <li key={r.slug}>
          <Link href={`/ruang/${r.slug}`} className="flex items-center gap-3 rounded-[calc(var(--p-radius)*0.5)] border tata-garis p-3 hover:opacity-90">
            <Pill>Host</Pill>
            <span className="min-w-0 flex-1 truncate font-semibold">{r.name}</span>
            <span className="tabular tata-muted text-[12px]">{formatCount(r.members)} anggota</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

// ── pembungkus ──────────────────────────────────────────────────────

/**
 * Blok yang belum punya isi. Pengunjung tidak perlu melihat kotak kosong:
 * Kanvas melewatkannya, pemiliknya tetap melihat petunjuk untuk mengisinya.
 */
export function blokKosong(b: Blok, handle: string, adaHalaman: boolean): boolean {
  const c = findCreator(handle);
  switch (b.jenis) {
    case "proyek":
    case "tanya":
    case "angka":
    case "pengaruh":
    case "perjalanan":
      return !b.isi.items.length;
    case "alat":
      return !b.isi.items.length && !c?.tools.length;
    case "buka":
      return !b.isi.untuk.length && !b.isi.catatan;
    case "teks":
      return !b.isi.isi.trim();
    case "sedang":
      return !Object.values(b.isi).some((v) => v.trim());
    case "favorit":
    case "kurasi":
    case "etalase":
      return !b.isi.ids.length;
    case "karya":
      return b.isi.sumber === "pilihan" ? !b.isi.ids.length : !karyaBy(handle).some((k) => b.isi.sumber === "semua" || k.jejak);
    case "tautan":
      return !adaHalaman && !Object.values(c?.links ?? {}).some(Boolean);
    case "signal":
      return !c || c.signal.minggu + c.signal.kritikBerguna + c.signal.proyekRilis === 0;
    case "crew":
      return !crews.some((x) => x.owner === handle || x.roles.some((r) => r.filledBy === handle)) && !ruang.some((r) => r.hosts.includes(handle));
    default:
      return false;
  }
}

export function BlokIsi({ b, ctx }: { b: Blok; ctx: BlokCtx }) {
  const kosong = (teks: string) => <Kosong ctx={ctx}>{teks}</Kosong>;
  switch (b.jenis) {
    case "identitas":
      return <Identitas b={b} ctx={ctx} />;
    case "kartunama":
      return <KartuNama b={b} ctx={ctx} />;
    case "proyek":
      return <Proyek b={b} ctx={ctx} kosong={kosong} />;
    case "buka":
      return <Buka b={b} ctx={ctx} kosong={kosong} />;
    case "angka":
      return <Angka b={b} ctx={ctx} kosong={kosong} />;
    case "alat":
      return <Alat b={b} ctx={ctx} kosong={kosong} />;
    case "tanya":
      return <Tanya b={b} ctx={ctx} kosong={kosong} />;
    case "waktu":
      return <Waktu b={b} ctx={ctx} />;
    case "tautan":
      return <Tautan b={b} ctx={ctx} />;
    case "rumah":
      return <Rumah handle={ctx.handle} doc={ctx.rumah} onChange={ctx.onRumah} fill />;
    case "karya":
      return <KaryaBlok b={b} ctx={ctx} />;
    case "favorit":
      return <Favorit b={b} ctx={ctx} />;
    case "pengaruh":
      return <Pengaruh b={b} ctx={ctx} />;
    case "kurasi":
      return <Kurasi b={b} ctx={ctx} />;
    case "teks":
      return <Teks b={b} ctx={ctx} />;
    case "sedang":
      return <Sedang b={b} ctx={ctx} />;
    case "perjalanan":
      return <Perjalanan b={b} ctx={ctx} />;
    case "etalase":
      return <Etalase b={b} ctx={ctx} />;
    case "pemutar":
      return <Pemutar b={b} ctx={ctx} />;
    case "hiasan":
      return <Hiasan b={b} />;
    case "signal":
      return <Signal ctx={ctx} />;
    case "crew":
      return <CrewBlok ctx={ctx} />;
  }
}

/** Blok tanpa kartu & tanpa judul: Rumah dan Hiasan mengisi kotaknya sendiri. */
export const tanpaPadding = (b: Blok) => b.jenis === "rumah" || b.jenis === "waktu";
