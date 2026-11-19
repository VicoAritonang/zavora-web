"use client";

import Link from "next/link";
import { useTransform, type MotionValue } from "motion/react";
import type { ReactNode } from "react";
import { KaryaArt } from "@/components/art/KaryaArt";
import { SocialIcon } from "@/features/profil/SocialLinks";
import { Trophy } from "@/features/trends/Trophy";
import { findCreator } from "@/lib/data/creators";
import type { Creator, Crew, Karya, SocialPlatform } from "@/lib/core/types";
import { cn } from "@/lib/utils";
import type { Medal, TrophyItem } from "./achievements";
import { FRAMES, MAX_GALERI, WALLS, type RumahConfig, type TimeOfDay } from "./config";
import type { Presence } from "./presence";
import type { GuestNote } from "./store";
import { Bookshelf, box, Cat, Desk, H, LoungerFront, mix, Neon, PendantLamp, Plant, RoomShell, Rug, Shadow, StringLights, TINT, W, Window, WorkerBack } from "./parts";

export interface Focus {
  title: string;
  body?: string;
  href?: string;
  cta?: string;
}

/** Satu benda di dinding galeri: karya seed, unggahan sendiri, atau karya dari Rak. */
export interface GalleryItem {
  id: string;
  title: string;
  body: string;
  href?: string;
  karya?: Karya;
  thumb?: string | null;
  palette?: string[];
}

export interface RoomProps {
  cfg: RumahConfig;
  tod: TimeOfDay;
  /** posisi relatif ruangan terhadap kamera: 0 = sedang dilihat */
  offset: MotionValue<number>;
  creator: Creator;
  presence: Presence | null;
  isOwn: boolean;
  onFocus: (f: Focus) => void;
}

const has = (cfg: RumahConfig, d: RumahConfig["dekor"][number]) => cfg.dekor.includes(d);
const night = (tod: TimeOfDay) => tod === "malam" || tod === "senja";

/** Kanvas 16:10. Di layar sempit tingginya mengikuti panggung dan sisi kiri-kanan terpotong. */
function Canvas({ children, overlay, tod, glows = [] }: { children: ReactNode; overlay?: ReactNode; tod: TimeOfDay; glows?: [number, number, number][] }) {
  const [tint, a] = TINT[tod];
  return (
    <div className="rumah-canvas absolute inset-y-0 left-1/2 isolate aspect-[16/10] h-full -translate-x-1/2 select-none">
      <svg viewBox={`0 0 ${W} ${H}`} className="absolute inset-0 h-full w-full" aria-hidden>
        {children}
      </svg>
      {overlay}
      <div aria-hidden className="pointer-events-none absolute inset-0 transition-[background-color,opacity] duration-1000" style={{ background: tint, opacity: a, mixBlendMode: "multiply" }} />
      {night(tod) && glows.length > 0 && (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0"
          style={{ mixBlendMode: "screen", background: glows.map(([x, y, r]) => `radial-gradient(${(r / W) * 100}cqw circle at ${(x / W) * 100}% ${(y / H) * 100}%, rgb(255 214 140 / 0.55), transparent 70%)`).join(",") }}
        />
      )}
    </div>
  );
}

/** Titik yang bisa diklik di dalam ruangan. */
function Hotspot({ x, y, w, h, label, onClick, href, children, className }: { x: number; y: number; w: number; h: number; label: string; onClick?: () => void; href?: string; children?: ReactNode; className?: string }) {
  const cls = cn("group absolute rounded-[1cqw] outline-none transition-[box-shadow,transform] duration-300 focus-visible:ring-2 focus-visible:ring-accent hover:ring-2 hover:ring-white/70", className);
  if (href)
    return (
      <Link href={href} aria-label={label} title={label} className={cls} style={box(x, y, w, h)} onClick={onClick}>
        {children}
      </Link>
    );
  return (
    <button type="button" aria-label={label} title={label} className={cls} style={box(x, y, w, h)} onClick={onClick}>
      {children}
    </button>
  );
}

// ── Studio ─────────────────────────────────────────────────────────

export function StudioRoom({ cfg, tod, offset, creator, presence, isOwn, onFocus, latest }: RoomProps & { latest?: Karya }) {
  const view = useTransform(offset, (o) => o * 70);
  const front = useTransform(offset, (o) => o * -140);
  const first = creator.name.split(" ")[0];
  const working = isOwn ? cfg.posisi === "meja" : presence?.state === "fokus";
  const away = !isOwn && presence?.state === "keluar";
  const task = isOwn ? "menata rumah" : presence && presence.state !== "keluar" ? presence.task : "";
  const lights = night(tod) || working;
  return (
    <Canvas
      tod={tod}
      glows={[
        [380, 340, 140],
        ...(has(cfg, "lampu-gantung") ? ([[500, 160, 220]] as [number, number, number][]) : []),
        ...(working ? ([[490, 305, 120]] as [number, number, number][]) : []),
      ]}
      overlay={
        <>
          {working && (
            <div className="pointer-events-none absolute -translate-x-1/2 -translate-y-full" style={{ left: "44%", top: "41%" }}>
              <span className="block max-w-[26cqw] truncate rounded-full bg-surface/95 px-[1.2cqw] py-[0.5cqw] text-[max(10px,1.25cqw)] font-semibold text-ink shadow-md">
                <span className="mr-1 inline-block h-[0.8cqw] min-h-1.5 w-[0.8cqw] min-w-1.5 rounded-full bg-success align-middle" /> {task || "sedang fokus"}
              </span>
            </div>
          )}
          {away && (
            <div className="pointer-events-none absolute rotate-[-4deg] bg-[#fff4a8] p-[0.8cqw] text-[max(9px,1.1cqw)] font-semibold leading-tight text-[#5a4a12] shadow" style={box(430, 278, 120, 66)}>
              Lagi keluar. Tinggalkan catatan di ruang tamu ya!
            </div>
          )}
          <Hotspot
            x={407}
            y={255}
            w={166}
            h={102}
            label={latest ? `Layar ${first}: ${latest.title}` : `Layar ${first}`}
            href={latest ? `/k/${latest.id}` : undefined}
            onClick={latest ? undefined : () => onFocus({ title: `Layar ${first}`, body: "Belum ada karya yang tayang." })}
          />
          <Hotspot
            x={300}
            y={250}
            w={100}
            h={130}
            label="Meja kerja"
            onClick={() =>
              onFocus(
                working
                  ? { title: isOwn ? "Kamu di meja kerja" : `${first} sedang fokus`, body: presence && presence.state === "fokus" ? `${task} · di ${presence.studio}, Studio Hours` : task, href: "/studio-hours", cta: "Fokus bareng di Studio Hours" }
                  : away
                    ? { title: `${first} sedang keluar`, body: "Kursinya kosong. Biasanya kembali sebelum sore." }
                    : { title: "Kursi masih hangat", body: `${first} sedang rehat di ruang tamu.` },
              )
            }
          />
        </>
      }
    >
      <RoomShell wall={cfg.dinding} floor={cfg.lantai} doors={[false, true]}>
        {has(cfg, "lampu-tumblr") && <StringLights on={lights} />}
        {has(cfg, "poster") && (
          <g>
            <rect x={540} y={112} width={96} height={128} fill="#fff" />
            <rect x={546} y={118} width={84} height={116} fill={`hsl(${creator.hue} 70% 85%)`} />
            <ellipse cx={598} cy={160} rx={42} ry={22} fill={`hsl(${creator.hue} 90% 72%)`} opacity={0.8} transform="rotate(-24 598 160)" />
            <ellipse cx={580} cy={190} rx={36} ry={18} fill={`hsl(${(creator.hue + 30) % 360} 85% 70%)`} opacity={0.6} transform="rotate(-24 580 190)" />
          </g>
        )}
        {has(cfg, "neon") && <Neon x={350} y={160} text={cfg.motto} hue={creator.hue} />}
        <Window x={680} y={126} w={150} h={180} view={cfg.jendela} tod={tod} trim={WALLS[cfg.dinding].trim} curtain={creator.hue} par={view} />
        {has(cfg, "rak-buku") && <Bookshelf x={150} y={212} hue={creator.hue} />}
        {has(cfg, "karpet") && <Rug cx={490} cy={545} hue={creator.hue} />}
        <Desk kind={cfg.meja} on={working} hue={creator.hue} tod={tod} />
        {working ? (
          <WorkerBack p={cfg.penghuni} x={440} y={388} working />
        ) : (
          <g>
            <Shadow cx={440} cy={538} rx={60} o={0.16} />
            <rect x={382} y={418} width={116} height={86} rx={22} fill="#3a3547" />
            <rect x={394} y={428} width={92} height={60} rx={16} fill="#48425a" />
            <g stroke="#2b2735" strokeWidth={5} strokeLinecap="round">
              <line x1={440} y1={500} x2={440} y2={528} />
              <line x1={404} y1={534} x2={476} y2={534} />
            </g>
            {!away && <path d="M394 430 q30 -10 60 4 q10 6 30 -2 v16 q-40 10 -90 0 Z" fill={`hsl(${creator.hue} 45% 60%)`} />}
          </g>
        )}
        {has(cfg, "kucing") && <Cat x={760} y={560} s={0.9} flip />}
        {has(cfg, "lampu-gantung") && <PendantLamp x={500} on={lights} />}
        {has(cfg, "tanaman") && <Plant x={930} y={610} s={1.05} par={front} />}
      </RoomShell>
    </Canvas>
  );
}

// ── Galeri ─────────────────────────────────────────────────────────

/** Tata letak salon: dua bingkai besar, empat kecil. */
const SLOTS: [number, number, number, number][] = [
  [176, 118, 196, 196],
  [400, 112, 150, 118],
  [400, 250, 150, 150],
  [578, 118, 196, 196],
  [176, 350, 120, 80],
  [654, 350, 120, 80],
];

export function GaleriRoom({ cfg, tod, offset, creator, isOwn, onFocus, items }: RoomProps & { items: GalleryItem[] }) {
  const front = useTransform(offset, (o) => o * -160);
  const frame = FRAMES[cfg.bingkai];
  const slots = SLOTS.slice(0, MAX_GALERI);
  const first = creator.name.split(" ")[0];
  return (
    <Canvas
      tod={tod}
      glows={slots.map(([x, y, w, h]) => [x + w / 2, y + h / 2, w * 0.9])}
      overlay={
        <>
          {slots.map(([x, y, w, h], i) => {
            const k = items[i];
            const style = { ...box(x, y, w, h), borderColor: frame.color, background: frame.mat, borderWidth: cfg.bingkai === "hitam" ? "0.5cqw" : "1cqw", padding: "0.9cqw", boxShadow: "-0.6cqw 1cqw 1.6cqw rgb(0 0 0 / 0.22)" };
            const info = k && { title: k.title, body: k.body, href: k.href, cta: "Lihat karya" };
            const art = k?.karya ? (
              <KaryaArt karya={k.karya} ratio={w / h} fit="cover" className="h-full w-full" grain={false} sizes="240px" />
            ) : k?.thumb ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={k.thumb} alt="" className="h-full w-full object-cover" />
            ) : (
              <span className="flex h-full w-full">{(k?.palette ?? []).map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}</span>
            );
            const label = k && <span className="absolute -bottom-[2.6cqw] left-1/2 max-w-full -translate-x-1/2 truncate rounded-[0.3cqw] bg-[#f3ece0] px-[0.8cqw] py-[0.2cqw] text-[max(8px,1cqw)] font-semibold text-[#4a3a28] shadow-sm">{k.title}</span>;
            return k && info ? (
              k.href ? (
                <Link key={k.id} href={k.href} aria-label={`Bingkai ${i + 1}: ${k.title}`} className="group absolute border-solid transition-transform duration-300 hover:-translate-y-[0.4cqw] focus-visible:ring-2 focus-visible:ring-accent" style={style} onFocus={() => onFocus(info)} onMouseEnter={() => onFocus(info)}>
                  {art}
                  {label}
                </Link>
              ) : (
                <button key={k.id} type="button" aria-label={`Bingkai ${i + 1}: ${k.title}`} className="group absolute border-solid transition-transform duration-300 hover:-translate-y-[0.4cqw] focus-visible:ring-2 focus-visible:ring-accent" style={style} onClick={() => onFocus({ title: k.title, body: k.body })}>
                  {art}
                  {label}
                </button>
              )
            ) : (
              <div key={i} className="absolute flex items-center justify-center border-[0.3cqw] border-dashed text-center text-[max(8px,1.05cqw)] font-semibold" style={{ ...box(x, y, w, h), borderColor: mix(WALLS[cfg.dinding].trim, "#000000", 0.1), color: WALLS[cfg.dinding].trim }}>
                {isOwn ? "Bingkai kosong · atur di Dekorasi" : "Menunggu karya berikutnya"}
              </div>
            );
          })}
          <div className="pointer-events-none absolute flex items-center justify-center rounded-[0.4cqw] bg-[#2b2430] text-[max(8px,1.1cqw)] font-semibold tracking-[0.2em] text-[#f3e6c8] uppercase" style={box(400, 80, 150, 26)}>
            Galeri {first}
          </div>
        </>
      }
    >
      <RoomShell wall={cfg.dinding} floor={cfg.lantai}>
        {/* rel lampu sorot */}
        <rect x={160} y={72} width={680} height={8} rx={4} fill="#2b2730" />
        {slots.map(([x, , w], i) => (
          <g key={i}>
            <path d={`M${x + w / 2 - 8} 80 h16 l6 18 h-28 Z`} fill="#3a3547" />
            {night(tod) && <path d={`M${x + w / 2 - 14} 98 L${x - 10} 330 H${x + w + 10} L${x + w / 2 + 14} 98 Z`} fill="#fff3c4" opacity={0.12} />}
          </g>
        ))}
        {has(cfg, "karpet") && <Rug cx={500} cy={560} hue={creator.hue} />}
        {/* bangku pengunjung */}
        <Shadow cx={500} cy={548} rx={150} o={0.18} />
        <rect x={360} y={492} width={280} height={22} rx={6} fill="#7a5332" />
        <rect x={376} y={514} width={12} height={34} fill="#5c3d24" />
        <rect x={612} y={514} width={12} height={34} fill="#5c3d24" />
        {has(cfg, "kucing") && <Cat x={560} y={492} s={0.6} />}
        {has(cfg, "tanaman") && <Plant x={70} y={612} s={1.1} par={front} />}
      </RoomShell>
    </Canvas>
  );
}

// ── Prestasi ───────────────────────────────────────────────────────

const MEDAL_METAL: Record<string, [string, string]> = { emas: ["#ffe58a", "#c1872a"], perak: ["#f2f5fa", "#8f99ad"], perunggu: ["#ffc79a", "#a65d2b"], kosong: ["#d6d2cc", "#a9a49c"] };

export function PrestasiRoom({ cfg, tod, offset, creator, onFocus, trophies, medals }: RoomProps & { trophies: TrophyItem[]; medals: Medal[] }) {
  const front = useTransform(offset, (o) => o * -150);
  const shown = trophies.slice(0, 5);
  const won = trophies.filter((t) => !t.locked).length;
  const earned = medals.filter((m) => m.tier).length;
  return (
    <Canvas
      tod={tod}
      glows={[
        [500, 300, 300],
        [500, 120, 200],
      ]}
      overlay={
        <>
          <div className="pointer-events-none absolute flex items-center justify-center rounded-[0.4cqw] bg-[#2b2430] text-[max(8px,1.05cqw)] font-semibold tracking-[0.16em] text-[#f3e6c8] uppercase" style={box(360, 76, 280, 24)}>
            {won} piala · {earned}/{medals.length} medali
          </div>
          {medals.map((m, i) => {
            const x = 178 + i * 82;
            const [c0, c1] = MEDAL_METAL[m.tier ?? "kosong"];
            return (
              <button
                key={m.id}
                type="button"
                aria-label={`${m.label}: ${m.sub}${m.tier ? "" : " (belum diraih)"}`}
                className={cn("group absolute flex flex-col items-center outline-none focus-visible:ring-2 focus-visible:ring-accent", !m.tier && "opacity-55")}
                style={box(x, 108, 66, 130)}
                onClick={() => onFocus({ title: m.label, body: m.tier ? `${m.sub} · tingkat ${m.tier}` : `${m.sub}. Belum diraih, tapi raknya sudah disiapkan.` })}
              >
                <svg viewBox="0 0 66 130" className="h-full w-full overflow-visible transition-transform duration-300 group-hover:-translate-y-[0.4cqw] group-hover:rotate-[-4deg]">
                  <path d="M20 0 H46 L40 60 H26 Z" fill={m.tier ? `hsl(${(creator.hue + i * 40) % 360} 55% 55%)` : "#bdb8b0"} />
                  <path d="M33 0 V60" stroke="#fff" strokeOpacity={0.4} strokeWidth={4} />
                  <circle cx={33} cy={86} r={27} fill={c1} />
                  <circle cx={33} cy={86} r={22} fill={c0} />
                  <text x={33} y={95} textAnchor="middle" fontSize={24} fill={c1}>{m.glyph}</text>
                  {m.tier && <circle cx={24} cy={76} r={5} fill="#fff" opacity={0.6} />}
                </svg>
              </button>
            );
          })}
          {shown.map((t, i) => {
            const x = 196 + i * 124;
            return (
              <Link
                key={t.id}
                href={t.href}
                aria-label={`${t.label}: ${t.sub}`}
                className={cn("group absolute flex items-end justify-center outline-none focus-visible:ring-2 focus-visible:ring-accent", t.locked && "opacity-60")}
                style={box(x, 262, 96, 128)}
                onMouseEnter={() => onFocus({ title: t.label, body: t.sub, href: t.href, cta: "Buka Trend" })}
                onFocus={() => onFocus({ title: t.label, body: t.sub, href: t.href, cta: "Buka Trend" })}
              >
                <Trophy vibe={t.vibe} tier={t.tier} accent={t.accent} locked={t.locked} className="h-full w-auto transition-transform duration-300 group-hover:-translate-y-[0.6cqw]" />
              </Link>
            );
          })}
        </>
      }
    >
      <RoomShell wall={cfg.dinding} floor={cfg.lantai}>
        {/* lemari kaca */}
        <rect x={160} y={240} width={680} height={215} fill={mix(WALLS[cfg.dinding].back, "#000000", 0.12)} />
        <rect x={160} y={388} width={680} height={14} fill="#7a5332" />
        <rect x={150} y={402} width={700} height={53} fill="#8a6443" />
        {[0, 1, 2, 3].map((i) => (
          <rect key={i} x={176 + i * 170} y={412} width={150} height={34} rx={3} fill="#9b7350" stroke="#6e4b2e" />
        ))}
        {[0, 1, 2, 3].map((i) => (
          <circle key={i} cx={251 + i * 170} cy={429} r={4} fill="#d8b98a" />
        ))}
        <rect x={160} y={232} width={680} height={10} fill="#6e4b2e" />
        <path d="M200 244 L260 386 H290 L230 244 Z M560 244 L620 386 H636 L576 244 Z" fill="#fff" opacity={0.14} />
        {/* paku medali */}
        <rect x={168} y={100} width={664} height={6} rx={3} fill="#6e4b2e" />
        {has(cfg, "lampu-tumblr") && <StringLights on={night(tod)} />}
        {has(cfg, "tanaman") && <Plant x={70} y={612} s={1} par={front} />}
        {has(cfg, "kucing") && <Cat x={820} y={575} s={0.85} flip />}
      </RoomShell>
    </Canvas>
  );
}

// ── Ruang Tamu ─────────────────────────────────────────────────────

const NOTE_TONES = ["#fff4a8", "#ffd6e0", "#d4f1dc", "#d9e8ff", "#ffe2c2"];
const NOTE_SLOTS: [number, number, number][] = [
  [174, 138, -4],
  [260, 132, 3],
  [346, 140, -2],
  [180, 226, 2],
  [266, 230, -3],
  [350, 224, 4],
];

export function TamuRoom({ cfg, tod, offset, creator, presence, isOwn, onFocus, notes, links, myCrews, onWrite }: RoomProps & { notes: GuestNote[]; links: [SocialPlatform, string][]; myCrews: Crew[]; onWrite: () => void }) {
  const front = useTransform(offset, (o) => o * -150);
  const first = creator.name.split(" ")[0];
  const lounging = isOwn ? cfg.posisi === "sofa" : presence?.state === "santai";
  const link = (p: SocialPlatform) => links.find(([q]) => q === p)?.[1];
  const objects: { p: SocialPlatform; x: number; y: number; w: number; h: number; label: string }[] = [
    { p: "spotify", x: 96, y: 410, w: 130, h: 80, label: "Piringan hitam" },
    { p: "youtube", x: 660, y: 262, w: 156, h: 112, label: "Televisi" },
    { p: "instagram", x: 470, y: 128, w: 150, h: 120, label: "Dinding polaroid" },
    { p: "tiktok", x: 530, y: 516, w: 50, h: 36, label: "Ponsel" },
  ];
  return (
    <Canvas
      tod={tod}
      glows={[
        [740, 320, 160],
        [420, 420, 220],
      ]}
      overlay={
        <>
          {NOTE_SLOTS.map(([x, y, rot], i) => {
            const n = notes[i];
            if (!n) return null;
            const author = findCreator(n.author);
            return (
              <button
                key={n.id}
                type="button"
                aria-label={`Catatan dari ${author?.name ?? n.author}: ${n.body}`}
                className="absolute overflow-hidden p-[0.6cqw] text-left shadow-[0_0.4cqw_0.8cqw_rgb(0_0_0/0.18)] outline-none transition-transform duration-300 hover:z-10 hover:scale-110 focus-visible:ring-2 focus-visible:ring-accent"
                style={{ ...box(x, y, 78, 74), background: NOTE_TONES[n.tone % NOTE_TONES.length], rotate: `${rot}deg` }}
                onClick={() => onFocus({ title: `Dari ${author?.name ?? n.author}`, body: n.body, href: author ? `/@${author.handle}` : undefined, cta: "Kunjungi rumahnya" })}
              >
                <span className="block truncate text-[max(7px,0.95cqw)] font-bold text-[#4a3a28]">{author?.name.split(" ")[0] ?? n.author}</span>
                <span className="mt-[0.2cqw] line-clamp-3 text-[max(7px,0.95cqw)] leading-tight text-[#4a3a28]/85">{n.body}</span>
              </button>
            );
          })}
          <button
            type="button"
            onClick={onWrite}
            className="absolute flex items-center justify-center gap-[0.4cqw] rounded-full bg-accent px-[1cqw] text-[max(9px,1.1cqw)] font-semibold text-on-accent shadow-md transition-transform hover:scale-105"
            style={box(206, 310, 196, 30)}
          >
            {isOwn ? "Lihat buku tamu" : "Tulis di buku tamu"}
          </button>
          {objects.map((o) => {
            const url = link(o.p);
            if (!url)
              return (
                <Hotspot key={o.p} x={o.x} y={o.y} w={o.w} h={o.h} label={o.label} onClick={() => onFocus({ title: o.label, body: isOwn ? "Tautkan akunmu lewat Atur tautan di bawah, benda ini akan membukanya." : `${first} belum menautkan akun di sini.` })} />
              );
            return (
              <a key={o.p} href={url} target="_blank" rel="noopener noreferrer me" aria-label={`${o.label}: buka ${first} di ${o.p}`} title={`${first} di ${o.p}`} className="group absolute rounded-[1cqw] outline-none hover:ring-2 hover:ring-white/70 focus-visible:ring-2 focus-visible:ring-accent" style={box(o.x, o.y, o.w, o.h)}>
                <span className="absolute -top-[2.4cqw] left-1/2 flex -translate-x-1/2 items-center gap-[0.4cqw] whitespace-nowrap rounded-full bg-surface/95 px-[0.9cqw] py-[0.3cqw] text-[max(9px,1cqw)] font-semibold text-ink opacity-0 shadow transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
                  <SocialIcon platform={o.p} className="h-[1.2cqw] min-h-2.5 w-[1.2cqw] min-w-2.5" /> Buka
                </span>
              </a>
            );
          })}
          {myCrews.slice(0, 3).map((cr, i) => (
            <Link key={cr.slug} href={`/crew/${cr.slug}`} aria-label={`Poster Crew ${cr.title}`} className="absolute flex flex-col items-center justify-center overflow-hidden rounded-[0.3cqw] p-[0.5cqw] text-center shadow-md transition-transform hover:-rotate-2 hover:scale-105" style={{ ...box(652 + i * 62, 140, 54, 80), background: `hsl(${(creator.hue + i * 70) % 360} 45% 32%)`, rotate: `${(i - 1) * 3}deg` }}>
              <span className="text-[max(6px,0.75cqw)] font-semibold tracking-wider text-white/60 uppercase">Crew</span>
              <span className="line-clamp-3 font-display text-[max(7px,1cqw)] leading-tight text-white">{cr.title}</span>
            </Link>
          ))}
          {lounging && (
            <div className="pointer-events-none absolute -translate-x-1/2 -translate-y-full" style={{ left: "42%", top: "52%" }}>
              <span className="block max-w-[24cqw] truncate rounded-full bg-surface/95 px-[1.1cqw] py-[0.45cqw] text-[max(10px,1.2cqw)] font-semibold text-ink shadow-md">☕ {isOwn ? "santai di rumah" : presence?.state === "santai" ? presence.task : ""}</span>
            </div>
          )}
        </>
      }
    >
      <RoomShell wall={cfg.dinding} floor={cfg.lantai} doors={[true, false]}>
        {/* papan gabus buku tamu */}
        <rect x={156} y={118} width={262} height={234} rx={6} fill="#7a5332" />
        <rect x={166} y={128} width={242} height={214} fill="#c99a62" />
        {Array.from({ length: 40 }, (_, i) => <circle key={i} cx={172 + ((i * 47) % 230)} cy={134 + ((i * 29) % 200)} r={1.6} fill="#a87b45" />)}
        <text x={287} y={116} textAnchor="middle" fontSize={15} fontWeight={700} fill={WALLS[cfg.dinding].trim} letterSpacing={3}>BUKU TAMU</text>
        {/* polaroid */}
        {[0, 1, 2].map((i) => (
          <g key={i} transform={`rotate(${(i - 1) * 6} ${500 + i * 46} ${180})`}>
            <rect x={478 + i * 46} y={140 + (i % 2) * 18} width={44} height={52} fill="#fff" />
            <rect x={482 + i * 46} y={144 + (i % 2) * 18} width={36} height={34} fill={`hsl(${(creator.hue + i * 50) % 360} 55% 62%)`} />
          </g>
        ))}
        {/* lemari TV */}
        <Shadow cx={740} cy={460} rx={120} o={0.15} />
        <rect x={640} y={376} width={200} height={76} rx={4} fill="#8a6443" />
        <rect x={650} y={388} width={86} height={54} fill="#9b7350" />
        <rect x={744} y={388} width={86} height={54} fill="#9b7350" />
        <rect x={664} y={262} width={152} height={108} rx={6} fill="#1e1b26" />
        <rect x={672} y={270} width={136} height={92} rx={2} fill={link("youtube") ? "#2a2440" : "#141219"} />
        {link("youtube") && <path d="M730 300 l26 16 l-26 16 Z" fill="#ff4e45" />}
        <rect x={732} y={370} width={16} height={8} fill="#1e1b26" />
        {/* meja samping & pemutar piringan */}
        <Shadow cx={160} cy={500} rx={70} />
        <rect x={100} y={446} width={120} height={14} rx={3} fill="#7a5332" />
        <rect x={112} y={460} width={8} height={40} fill="#5c3d24" />
        <rect x={200} y={460} width={8} height={40} fill="#5c3d24" />
        <rect x={110} y={418} width={100} height={28} rx={4} fill="#3a3547" />
        <g transform="translate(154 420) scale(1 0.27)">
          <g className={link("spotify") ? "rumah-spin" : undefined}>
            <circle r={34} fill="#141219" />
            <circle r={24} fill="none" stroke="#2c2836" strokeWidth={2} />
            <path d="M0 -34 A34 34 0 0 1 24 -24" stroke="#fff" strokeOpacity={0.25} strokeWidth={4} fill="none" />
            <circle r={10} fill={link("spotify") ? "#1ed760" : "#6c6884"} />
          </g>
        </g>
        {/* sofa */}
        <Shadow cx={430} cy={512} rx={220} o={0.2} />
        <rect x={232} y={392} width={396} height={78} rx={26} fill={`hsl(${(creator.hue + 180) % 360} 30% 45%)`} />
        <rect x={250} y={446} width={360} height={54} rx={14} fill={`hsl(${(creator.hue + 180) % 360} 32% 52%)`} />
        <rect x={214} y={420} width={50} height={86} rx={20} fill={`hsl(${(creator.hue + 180) % 360} 30% 42%)`} />
        <rect x={596} y={420} width={50} height={86} rx={20} fill={`hsl(${(creator.hue + 180) % 360} 30% 42%)`} />
        <rect x={290} y={410} width={70} height={46} rx={14} fill={`hsl(${creator.hue} 55% 70%)`} transform="rotate(-8 325 433)" />
        {lounging && <LoungerFront p={cfg.penghuni} x={420} y={404} />}
        {has(cfg, "kucing") && <Cat x={548} y={448} s={0.7} flip={lounging} />}
        {has(cfg, "karpet") && <ellipse cx={490} cy={560} rx={200} ry={34} fill={`hsl(${creator.hue} 40% 62%)`} opacity={0.85} />}
        {/* meja kopi */}
        <Shadow cx={490} cy={566} rx={130} o={0.18} />
        <rect x={370} y={520} width={240} height={16} rx={5} fill="#9b7350" />
        <rect x={386} y={536} width={10} height={30} fill="#5c3d24" />
        <rect x={584} y={536} width={10} height={30} fill="#5c3d24" />
        <rect x={420} y={506} width={40} height={14} rx={2} fill={`hsl(${(creator.hue + 90) % 360} 40% 55%)`} />
        <rect x={538} y={510} width={30} height={10} rx={3} fill="#1e1b26" />
        {has(cfg, "lampu-gantung") && <PendantLamp x={430} on={night(tod)} />}
        {has(cfg, "lampu-tumblr") && <StringLights on={night(tod)} />}
        {has(cfg, "tanaman") && <Plant x={930} y={612} s={1} par={front} />}
      </RoomShell>
    </Canvas>
  );
}

