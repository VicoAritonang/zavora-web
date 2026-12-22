"use client";

import { useState, type CSSProperties, type ReactNode } from "react";
import { ArrowUpRight, BadgeCheck, Heart, Pause, Play, Star } from "lucide-react";
import { embedOf, SOCIAL, socialHandle, type Embed } from "@/lib/core/social";
import type { SocialPlatform } from "@/lib/core/types";
import type { ItemKartu, KartuData } from "@/lib/kartu/types";
import { cn, hashString, rng } from "@/lib/utils";
import { SocialIcon } from "../SocialLinks";

/**
 * Satu kartu per platform, masing-masing dengan bahasa rupanya sendiri:
 * piringan hitam untuk Spotify, rak sampul Apple Music, gelombang SoundCloud,
 * layar YouTube, jajaran video tegak TikTok, kisi Instagram, struk dukungan
 * Saweria, jendela peramban untuk situs, dan seterusnya.
 *
 * Kartu menerima ukuran nyatanya (w×h px) dan memilih isi yang muat: dari
 * ikon saja sampai daftar lagu lengkap. Tidak ada kartu yang bisa digulir.
 */

export interface PropsKartu {
  platform: SocialPlatform;
  url: string;
  data?: KartuData;
  memuat?: boolean;
  w: number;
  h: number;
  owner: string;
  onPutar?: (p: Diputar) => void;
  diputar?: string | null;
}
export interface Diputar {
  embed: Embed;
  judul: string;
  platform: SocialPlatform;
}

type Ukuran = "ikon" | "baris" | "kecil" | "besar";
/** Tinggi terkecil supaya isi khas kartu masih terbaca; di bawahnya dipakai bentuk ringkas. */
const MIN_BESAR: Partial<Record<SocialPlatform, number>> = { instagram: 184, tiktok: 200, applemusic: 176, pinterest: 130, github: 140, spotify: 148 };
export const ukuranKartu = (w: number, h: number, platform?: SocialPlatform): Ukuran => (w < 104 || h < 56 ? "ikon" : h < 104 ? "baris" : w < 190 || h < ((platform && MIN_BESAR[platform]) ?? 156) ? "kecil" : "besar");

/** Gambar yang gagal dimuat (kedaluwarsa, diblokir) hilang tanpa meninggalkan ikon rusak. */
function Gbr({ src, alt = "", className, style }: { src?: string; alt?: string; className?: string; style?: CSSProperties }) {
  const [gagal, setGagal] = useState<string | null>(null);
  if (!src || gagal === src) return null;
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading="lazy" decoding="async" draggable={false} onError={() => setGagal(src)} className={cn("block object-cover", className)} style={style} />;
}

const waktu = (d?: number) => (d ? `${Math.floor(d / 60)}:${String(Math.round(d % 60)).padStart(2, "0")}` : "");
const eksternal = (url: string) => (url.startsWith("/") ? {} : { target: "_blank", rel: "noopener noreferrer me" });
const angka = (d?: KartuData, n = 1) => (d?.angka ?? []).slice(0, n).map((a) => `${a.nilai} ${a.label}`).join(" · ");

/** Tautan utama menutupi seluruh kartu; tombol di atasnya memakai z-10. */
function Bungkus({ p, className, style, children, gelap = true }: { p: PropsKartu; className?: string; style?: CSSProperties; children: ReactNode; gelap?: boolean }) {
  return (
    <article
      data-platform={p.platform}
      className={cn("kartu-sosial group/k relative h-full w-full overflow-hidden rounded-[var(--ks-radius,18px)]", gelap ? "text-white" : "text-[#15131c]", className)}
      style={{ "--merek": SOCIAL[p.platform].color, ...style } as CSSProperties}
    >
      <a href={p.url} {...eksternal(p.url)} aria-label={`${p.owner} di ${SOCIAL[p.platform].label}`} className="absolute inset-0 z-[5] rounded-[inherit] outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-white/70" />
      {children}
      {p.memuat && <span aria-hidden className="ks-kilap absolute inset-0 z-[4]" />}
      {p.data?.contoh && ukuranKartu(p.w, p.h, p.platform) === "besar" && <span className="absolute bottom-2.5 right-2.5 z-[6] rounded-full bg-black/45 px-2 py-0.5 text-[10px] font-semibold text-white backdrop-blur" title="Kreator contoh: isi kartu diambil dari karyanya di Zavora">Contoh</span>}
    </article>
  );
}

const Logo = ({ p, className }: { p: PropsKartu; className?: string }) => <SocialIcon platform={p.platform} className={cn("shrink-0", className ?? "h-5 w-5")} />;
const Nama = ({ p, className }: { p: PropsKartu; className?: string }) => (
  <span className={cn("flex min-w-0 items-center gap-1 font-semibold leading-tight", className)}>
    <span className="truncate">{p.data?.nama ?? SOCIAL[p.platform].label}</span>
    {p.data?.terverifikasi && <BadgeCheck className="h-[1em] w-[1em] shrink-0" aria-label="Terverifikasi" />}
  </span>
);
const akun = (p: PropsKartu) => p.data?.akun ?? socialHandle(p.platform, p.url);

function Avatar({ p, size, className }: { p: PropsKartu; size: number; className?: string }) {
  return (
    <span className={cn("relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-white/15", className)} style={{ width: size, height: size }}>
      <span aria-hidden style={{ fontSize: size * 0.42 }} className="font-semibold">{(p.data?.nama ?? p.owner).slice(0, 1).toUpperCase()}</span>
      <Gbr src={p.data?.gambar} className="absolute inset-0 h-full w-full" />
    </span>
  );
}

// ── bentuk kecil (semua platform) ────────────────────────────────────

const LATAR: Partial<Record<SocialPlatform, string>> = {
  instagram: "radial-gradient(120% 130% at 0% 110%, #feda75 0%, #fa7e1e 24%, #d62976 52%, #962fbf 78%, #4f5bd5 100%)",
  tiktok: "#0b0b0f",
  x: "#0a0a0c",
  threads: "#101012",
  github: "#0d1117",
  website: "linear-gradient(140deg, #6b35ff, #3a1c94)",
};
const latar = (p: PropsKartu) => (p.platform === "spotify" && p.data?.warna ? `linear-gradient(150deg, ${p.data.warna}, color-mix(in srgb, ${p.data.warna} 45%, #0b0b0b))` : (LATAR[p.platform] ?? `linear-gradient(150deg, ${SOCIAL[p.platform].color}, color-mix(in srgb, ${SOCIAL[p.platform].color} 68%, #120a20))`));

function Mini({ p, u }: { p: PropsKartu; u: Ukuran }) {
  const s = Math.min(p.w, p.h);
  const foto = p.data?.gambar ?? p.data?.item?.find((i) => i.gambar)?.gambar;
  if (u === "ikon")
    return (
      <Bungkus p={p} style={{ background: latar(p) }}>
        <span title={SOCIAL[p.platform].label} className="flex h-full items-center justify-center transition-transform duration-300 group-hover/k:scale-110">
          <Logo p={p} className="h-[clamp(16px,42%,30px)] w-auto" />
        </span>
      </Bungkus>
    );
  if (u === "baris")
    return (
      <Bungkus p={p} style={{ background: latar(p) }}>
        <div className="flex h-full items-center gap-2.5 px-3">
          {foto && p.w > 150 ? <Avatar p={{ ...p, data: { ...p.data!, gambar: foto } }} size={Math.min(44, s - 18)} /> : <Logo p={p} className="h-5 w-5" />}
          <span className="min-w-0 flex-1">
            <Nama p={p} className="text-[13px]" />
            <span className="block truncate text-[11px] text-white/75">{angka(p.data) || (p.data ? akun(p) : socialHandle(p.platform, p.url))}</span>
          </span>
          {foto && p.w > 190 && <Logo p={p} className="h-4 w-4 opacity-80" />}
        </div>
      </Bungkus>
    );
  const isi = p.data?.item?.find((i) => i.gambar)?.gambar;
  const putar = putarUtama(p) ?? (p.data?.item?.[0] ? putarItem(p, p.data.item[0]) : null);
  return (
    <Bungkus p={p} style={{ background: latar(p) }}>
      {isi ? (
        <Gbr src={isi} className="absolute inset-0 h-full w-full opacity-80 transition-transform duration-700 group-hover/k:scale-105" />
      ) : (
        foto && <Gbr src={foto} className="absolute inset-0 h-full w-full opacity-35 mix-blend-luminosity transition-[opacity,transform] duration-700 group-hover/k:scale-105 group-hover/k:opacity-55" />
      )}
      <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-black/20" />
      {!foto && !isi && <Logo p={p} className="absolute -bottom-[18%] -right-[12%] h-[88%] w-auto opacity-[0.16] transition-transform duration-700 group-hover/k:-rotate-12" />}
      <div className="relative flex h-full flex-col justify-between p-3">
        <span className="flex items-start justify-between"><Logo p={p} className="h-5 w-5" />{putar && p.onPutar ? <TombolPutar p={p} apa={putar} className="-mr-0.5 -mt-0.5 h-8 w-8 bg-white text-[#111]" /> : <Panah />}</span>
        <span className="min-w-0">
          <Nama p={p} className="text-[14px]" />
          <span className="block truncate text-[11.5px] text-white/80">{angka(p.data) || akun(p)}</span>
        </span>
      </div>
    </Bungkus>
  );
}

const Panah = () => <ArrowUpRight aria-hidden className="h-4 w-4 opacity-60 transition-transform group-hover/k:-translate-y-0.5 group-hover/k:translate-x-0.5" />;

// ── musik ────────────────────────────────────────────────────────────

function putarItem(p: PropsKartu, i: ItemKartu): Diputar | null {
  const embed = i.url && !i.url.startsWith("/") ? embedOf(p.platform, i.url) : null;
  return embed ? { embed, judul: i.judul, platform: p.platform } : null;
}
function putarUtama(p: PropsKartu): Diputar | null {
  let embed = p.data?.contoh ? null : embedOf(p.platform, p.url);
  // SoundCloud punya pemutar resmi untuk satu profil penuh
  if (!embed && p.platform === "soundcloud" && p.data && !p.data.contoh) embed = { src: `https://w.soundcloud.com/player/?url=${encodeURIComponent(p.url)}&color=%23ff5500&visual=false&show_comments=false`, title: "Pemutar SoundCloud", height: 300 };
  return embed ? { embed, judul: p.data?.nama ?? SOCIAL[p.platform].label, platform: p.platform } : null;
}

function TombolPutar({ p, apa, className, children }: { p: PropsKartu; apa: Diputar | null; className?: string; children?: ReactNode }) {
  if (!apa || !p.onPutar) return null;
  const on = p.diputar === apa.embed.src;
  return (
    <button type="button" onClick={() => p.onPutar!(apa)} aria-label={`${on ? "Tutup" : "Putar"} ${apa.judul}`} className={cn("relative z-10 inline-flex shrink-0 items-center justify-center rounded-full transition-transform hover:scale-110 active:scale-95", className)}>
      {children ?? (on ? <Pause className="h-[45%] w-[45%] fill-current" /> : <Play className="ml-[6%] h-[45%] w-[45%] fill-current" />)}
    </button>
  );
}

/** Daftar lagu: baris ditekan → pemutar resmi lagu itu. Jumlah baris menyesuaikan ruang. */
function DaftarLagu({ p, n, terang }: { p: PropsKartu; n: number; terang?: boolean }) {
  return (
    <ol className="space-y-px">
      {(p.data?.item ?? []).slice(0, n).map((i, x) => {
        const apa = putarItem(p, i);
        const on = !!apa && p.diputar === apa.embed.src;
        const isi = (
          <>
            <span className={cn("tabular flex w-4 shrink-0 justify-center text-[11px]", on ? "text-[var(--merek)]" : "opacity-60")}>{on ? <span className="ks-eq" aria-hidden><i /><i /><i /></span> : x + 1}</span>
            {i.gambar && p.platform !== "spotify" && <Gbr src={i.gambar} className="h-6 w-6 shrink-0 rounded-[5px]" />}
            <span className="min-w-0 flex-1 truncate text-left text-[12.5px] font-medium">{i.judul}</span>
            {p.w > 250 && <span className="tabular shrink-0 text-[11px] opacity-60">{waktu(i.durasi)}</span>}
          </>
        );
        const kelas = cn("relative z-10 flex h-[30px] w-full items-center gap-2 rounded-lg px-1.5 transition-colors", terang ? "hover:bg-black/6" : "hover:bg-white/14", on && (terang ? "bg-black/6" : "bg-white/14"));
        return (
          <li key={x}>
            {apa && p.onPutar ? (
              <button type="button" className={kelas} aria-label={`${on ? "Tutup" : "Putar"} ${i.judul}`} onClick={() => p.onPutar!(apa)}>{isi}</button>
            ) : i.url ? (
              <a href={i.url} {...eksternal(i.url)} className={kelas}>{isi}</a>
            ) : (
              <span className={kelas}>{isi}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

const JENIS_LABEL: Record<string, string> = { artis: "Artis", album: "Album", playlist: "Playlist", lagu: "Lagu", acara: "Podcast", profil: "Profil" };

function Spotify(p: PropsKartu) {
  const lebar = p.w > p.h * 1.25;
  const seni = Math.round(lebar ? Math.min(p.h - 32, p.w * 0.36) : Math.min(p.w * 0.34, p.h * 0.3));
  const sampul = p.data?.gambar ?? p.data?.item?.[0]?.gambar;
  const kepala = lebar ? 92 : seni + 34;
  const n = Math.max(0, Math.min(6, Math.floor((p.h - kepala - 24) / 31)));
  const teks = (
    <div className="min-w-0 flex-1">
      <p className="flex items-center gap-1.5 text-[11px] font-semibold text-white/80"><Logo p={p} className="h-4 w-4 text-[#1ed760]" /> {JENIS_LABEL[p.data?.jenis ?? "profil"]}</p>
      <p className="mt-1 line-clamp-2 text-balance font-display leading-[1.05] tracking-[-0.02em]" style={{ fontSize: Math.min(30, Math.max(17, p.w * (lebar ? 0.055 : 0.085))) }}>{p.data?.nama ?? "Spotify"}</p>
      <p className="mt-0.5 truncate text-[11.5px] text-white/75">{angka(p.data) || p.data?.akun || (p.data?.contoh ? "Karya di Zavora" : p.data?.nama ? "di Spotify" : akun(p))}</p>
    </div>
  );
  const piringan = (
    <div className="relative shrink-0" style={{ width: seni * 1.28, height: seni }}>
      <span aria-hidden className={cn("ks-piringan absolute right-0 top-[4%] aspect-square h-[92%] rounded-full", p.diputar && "ks-main")}>
        <span className="absolute inset-[33%] overflow-hidden rounded-full bg-[#1ed760]"><Gbr src={sampul} className="h-full w-full" /></span>
        <span className="absolute inset-[47.5%] rounded-full bg-black" />
      </span>
      <span className="absolute left-0 top-0 flex aspect-square h-full items-center justify-center overflow-hidden rounded-[10px] bg-[#181818] shadow-[8px_0_24px_-8px_rgba(0,0,0,0.7)] transition-transform duration-500 group-hover/k:-translate-x-1">
        <Logo p={p} className="h-1/2 w-1/2 text-[#1ed760]" />
        <Gbr src={sampul} className="absolute inset-0 h-full w-full" />
      </span>
    </div>
  );
  return (
    <Bungkus p={p} style={{ background: `radial-gradient(130% 120% at 0% 0%, ${p.data?.warna ?? "#1f7a41"} 0%, color-mix(in srgb, ${p.data?.warna ?? "#1f7a41"} 35%, #0c0c0c) 62%, #0c0c0c 100%)` }}>
      <div className={cn("flex h-full p-4", lebar ? "items-center gap-4" : "flex-col gap-3")}>
        {lebar ? piringan : <div className="flex items-center gap-3">{piringan}{teks}</div>}
        <div className={cn("flex min-w-0 flex-col", lebar ? "h-full flex-1 justify-center gap-2.5" : "flex-1 justify-between gap-2")}>
          {lebar && <div className="flex items-start gap-2">{teks}<TombolPutar p={p} apa={putarUtama(p)} className="h-11 w-11 bg-[#1ed760] text-black shadow-lg" /></div>}
          {n > 0 && <DaftarLagu p={p} n={n} />}
          {!lebar && <span className="flex justify-end"><TombolPutar p={p} apa={putarUtama(p)} className="h-10 w-10 bg-[#1ed760] text-black shadow-lg" /></span>}
        </div>
      </div>
    </Bungkus>
  );
}

/** Rak sampul bersusun seperti Cover Flow, di atas kaca terang. */
function AppleMusic(p: PropsKartu) {
  const sampul = [...new Set([p.data?.gambar, ...(p.data?.item ?? []).map((i) => i.gambar)].filter((x): x is string => !!x))].slice(0, 5);
  const tinggi = Math.min(p.h * 0.42, 130);
  const n = Math.max(0, Math.min(6, Math.floor((p.h - tinggi - 82) / 31)));
  return (
    <Bungkus p={p} gelap={false} style={{ background: "linear-gradient(165deg, #fff 0%, #ffe9ec 60%, #ffc9d2 100%)" }}>
      <div className="flex h-full flex-col p-4">
        <div className="relative [perspective:600px]" style={{ height: tinggi }}>
          {(sampul.length ? sampul : [undefined]).map((s, i, a) => {
            const d = i - (a.length - 1) / 2;
            return (
              <span key={i} className="absolute left-1/2 top-0 flex aspect-square h-full items-center justify-center overflow-hidden rounded-lg bg-[#fa243c] text-white shadow-[0_10px_24px_-10px_rgba(80,0,20,0.55)] transition-transform duration-500" style={{ transform: `translateX(calc(-50% + ${d * Math.min(46, p.w * 0.13)}px)) rotateY(${d * -26}deg) scale(${1 - Math.abs(d) * 0.09})`, zIndex: 10 - Math.round(Math.abs(d) * 2) }}>
                <Logo p={p} className="h-1/2 w-1/2" />
                <Gbr src={s} className="absolute inset-0 h-full w-full" />
              </span>
            );
          })}
        </div>
        <div className="mt-3 flex items-center gap-2">
          <div className="min-w-0 flex-1">
            <Nama p={p} className="text-[16px]" />
            <p className="flex items-center gap-1 truncate text-[11.5px] text-black/60"><Logo p={p} className="h-3 w-3 text-[#fa243c]" /> {p.data?.akun ?? p.data?.bio ?? "Apple Music"}</p>
          </div>
          <TombolPutar p={p} apa={putarUtama(p) ?? (p.data?.item?.[0] ? putarItem(p, p.data.item[0]) : null)} className="h-10 w-10 bg-[#fa243c] text-white shadow-md" />
        </div>
        {n > 0 && <div className="mt-2"><DaftarLagu p={p} n={n} terang /></div>}
      </div>
    </Bungkus>
  );
}

function Soundcloud(p: PropsKartu) {
  const r = rng(hashString(p.data?.nama ?? p.url));
  const batang = Math.max(16, Math.floor((p.w - 32) / 5));
  return (
    <Bungkus p={p} style={{ background: "linear-gradient(150deg, #ff7a1a, #f0410a 60%, #8c1f00)" }}>
      {p.data?.sampul && <><Gbr src={p.data.sampul} className="absolute inset-0 h-full w-full opacity-60" /><span aria-hidden className="absolute inset-0 bg-gradient-to-t from-[#7a1a00] via-[#d1390a]/60 to-[#ff5500]/20" /></>}
      <div className="relative flex h-full flex-col justify-between p-4">
        <div className="flex items-center gap-3">
          <Avatar p={p} size={Math.min(60, p.h * 0.28)} className="ring-2 ring-white/50" />
          <div className="min-w-0 flex-1">
            <Nama p={p} className="text-[17px]" />
            <p className="truncate text-[12px] text-white/85">{angka(p.data, 2) || akun(p)}</p>
          </div>
          <Logo p={p} className="h-6 w-6" />
        </div>
        {/* hiasan gelombang: bentuknya dari nama akun, bukan data lagu */}
        <div aria-hidden className="flex items-center gap-[2px]" style={{ height: Math.min(96, p.h * 0.34) }}>
          {Array.from({ length: batang }, (_, i) => <span key={i} className="ks-gelombang w-[3px] flex-1 rounded-full bg-white" style={{ height: `${18 + (0.35 + 0.65 * Math.abs(Math.sin(i * 0.31))) * r() * 82}%`, opacity: i / batang < 0.38 ? 1 : 0.5, animationDelay: `${(i % 12) * 0.11}s` }} />)}
        </div>
        <div className="flex items-center justify-between gap-2 text-[12px]">
          <span className="line-clamp-1 text-white/85">{p.data?.bio ?? "Dengarkan di SoundCloud"}</span>
          <TombolPutar p={p} apa={putarUtama(p)} className="h-10 w-10 bg-white text-[#f0410a]" />
        </div>
      </div>
    </Bungkus>
  );
}

function Bandcamp(p: PropsKartu) {
  const item = (p.data?.item ?? []).filter((i) => i.gambar);
  const kolom = p.w > 420 ? 4 : p.w > 260 ? 3 : 2;
  const sisi = (p.w - 32 - (kolom - 1) * 8) / kolom;
  const baris = Math.max(1, Math.floor((p.h - 92) / (sisi + 8)));
  return (
    <Bungkus p={p} style={{ background: "linear-gradient(160deg, #1f8fb0, #0d3f52)" }}>
      <div className="flex h-full flex-col p-4">
        <div className="flex items-center gap-2.5">
          <Avatar p={p} size={36} className="!rounded-md" />
          <div className="min-w-0 flex-1"><Nama p={p} className="text-[16px]" /><p className="truncate text-[11.5px] text-white/75">{p.data?.bio ?? akun(p)}</p></div>
          <Logo p={p} className="h-5 w-7" />
        </div>
        {item.length > 0 ? (
          <div className="mt-auto grid gap-2" style={{ gridTemplateColumns: `repeat(${kolom}, minmax(0,1fr))` }}>
            {item.slice(0, kolom * baris).map((i, x) => (
              <a key={x} href={i.url ?? p.url} {...eksternal(i.url ?? p.url)} title={i.judul} aria-label={i.judul} className="group/s relative z-10 block aspect-square">
                <span aria-hidden className="absolute inset-y-[5%] right-0 aspect-square h-[90%] rounded-full bg-[#111] transition-transform duration-500 group-hover/s:translate-x-[16%]" />
                <Gbr src={i.gambar} alt={i.judul} className="relative h-full w-full rounded-[4px] shadow-md" />
              </a>
            ))}
          </div>
        ) : (
          <p className="mt-auto text-[12px] text-white/80">Dukung musiknya langsung di Bandcamp.</p>
        )}
      </div>
    </Bungkus>
  );
}

// ── video ────────────────────────────────────────────────────────────

function Youtube(p: PropsKartu) {
  const item = p.data?.item ?? [];
  const satu: ItemKartu | undefined = p.data?.jenis === "video" ? { judul: p.data.nama, gambar: p.data.gambar, url: p.url } : item[0];
  const lebar = p.w > p.h * 1.3 && p.w > 350 && item.length > 1;
  const sisa = lebar ? Math.max(1, Math.min(3, Math.floor((p.h - 76) / 58))) : Math.max(0, Math.min(3, Math.floor((p.h - 84 - (p.w - 24) * 0.5625) / 54)));
  const video = (i: ItemKartu, besar: boolean) => {
    const apa = putarItem(p, i);
    return (
      <span className={cn("relative block overflow-hidden rounded-[10px] bg-black/60", besar ? "h-full w-full" : "aspect-video h-[46px] shrink-0")}>
        <Gbr src={i.gambar} alt="" className="absolute inset-0 h-full w-full transition-transform duration-700 group-hover/k:scale-[1.03]" />
        {besar && <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/10" />}
        {besar && <span className="absolute inset-x-3 bottom-2.5 line-clamp-2 text-[13px] font-semibold leading-snug">{i.judul}</span>}
        {besar && <TombolPutar p={p} apa={apa} className="!absolute left-1/2 top-1/2 h-10 w-14 -translate-x-1/2 -translate-y-1/2 !rounded-[12px] bg-[#ff0033] text-white shadow-xl"><Play className="h-5 w-5 fill-current" /></TombolPutar>}
      </span>
    );
  };
  return (
    <Bungkus p={p} style={{ background: "radial-gradient(120% 100% at 100% 0%, #4a0914 0%, #17090c 55%, #0f0f0f 100%)" }}>
      <div className="flex h-full flex-col gap-2.5 p-3">
        <div className="flex items-center gap-2.5">
          {p.data?.jenis !== "video" && <Avatar p={p} size={34} />}
          <div className="min-w-0 flex-1"><Nama p={{ ...p, data: p.data?.jenis === "video" ? { ...p.data, nama: p.data.akun ?? "YouTube" } : p.data }} className="text-[14px]" /><p className="truncate text-[11px] text-white/65">{angka(p.data, 2) || (p.data?.jenis === "video" ? "Video" : akun(p))}</p></div>
          <Logo p={p} className="h-5 w-auto text-[#ff0033]" />
        </div>
        {satu ? (
          <div className={cn("flex min-h-0 flex-1 gap-2.5", !lebar && "flex-col")}>
            <div className="min-h-0 min-w-0 flex-[1.7]">{video(satu, true)}</div>
            {sisa > 0 && item.length > 1 && (
              <ul className={cn("flex min-w-0 flex-col justify-between gap-1.5", lebar && "flex-1")}>
                {item.slice(1, 1 + sisa).map((i, x) => (
                  <li key={x} className="min-h-0">
                    <a href={i.url ?? p.url} {...eksternal(i.url ?? p.url)} className="relative z-10 flex items-center gap-2 rounded-lg p-1 hover:bg-white/10">
                      {(!lebar || p.w > 380) && video(i, false)}
                      <span className="min-w-0"><span className="line-clamp-2 text-[11.5px] font-medium leading-tight">{i.judul}</span>{i.angka && <span className="text-[10px] text-white/55">{i.angka} tayangan</span>}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
        ) : (
          <div className="flex flex-1 items-center justify-center"><span className="flex h-14 w-20 items-center justify-center rounded-2xl bg-[#ff0033] transition-transform group-hover/k:scale-105"><Play className="h-7 w-7 fill-current" /></span></div>
        )}
      </div>
    </Bungkus>
  );
}

/** Video tegak berjajar seperti layar HP yang dikipas; nama bergeser merah-biru. */
function Tiktok(p: PropsKartu) {
  const item = (p.data?.item ?? []).filter((i) => i.gambar);
  const ruang = p.h - 96;
  const lebarHp = Math.min(ruang * 0.6, (p.w - 24) / 2.2);
  const muat = Math.max(1, Math.min(item.length, Math.floor((p.w - 24) / (lebarHp * 0.86))));
  return (
    <Bungkus p={p} style={{ background: "radial-gradient(80% 70% at 0% 100%, rgba(37,244,238,0.32), transparent 70%), radial-gradient(80% 70% at 100% 0%, rgba(254,44,85,0.38), transparent 70%), #0b0b0f" }}>
      <div className="flex h-full flex-col p-3.5">
        <div className="flex items-center gap-2.5">
          <Avatar p={p} size={38} />
          <div className="min-w-0 flex-1">
            <p className="ks-geser truncate text-[15px] font-bold leading-tight">{akun(p)}</p>
            <p className="truncate text-[11px] text-white/70">{angka(p.data, 2) || p.data?.bio || "TikTok"}</p>
          </div>
          <Logo p={p} className="h-5 w-5" />
        </div>
        <div className="mt-auto flex items-end justify-center">
          {item.length ? (
            item.slice(0, muat).map((i, x) => {
              const d = x - (muat - 1) / 2;
              return (
                <a key={x} href={i.url ?? p.url} {...eksternal(i.url ?? p.url)} aria-label={i.judul} title={i.judul} className="ks-hp relative z-10 block overflow-hidden rounded-[12px] border-2 border-white/15 bg-black shadow-xl" style={{ width: lebarHp, height: ruang - 6, marginInline: -lebarHp * 0.06, "--d": d } as CSSProperties}>
                  <Gbr src={i.gambar} className="h-full w-full" />
                  {i.angka && <span className="absolute inset-x-0 bottom-0 flex items-center gap-1 bg-gradient-to-t from-black/80 to-transparent p-1.5 text-[10px] font-semibold"><Play className="h-2.5 w-2.5 fill-current" />{i.angka}</span>}
                </a>
              );
            })
          ) : (
            <Logo p={p} className="ks-geser-ikon mb-3 h-20 w-20" />
          )}
        </div>
      </div>
    </Bungkus>
  );
}

function Twitch(p: PropsKartu) {
  return (
    <Bungkus p={p} style={{ background: "linear-gradient(135deg, #9146ff, #5c16c5)" }}>
      <span aria-hidden className="ks-pindai absolute inset-0 opacity-30" />
      <div className="relative flex h-full flex-col justify-between p-4">
        <div className="flex items-start justify-between"><Logo p={p} className="h-6 w-6" /><Panah /></div>
        <div className="flex items-end gap-3">
          <span className="relative shrink-0"><span aria-hidden className="absolute inset-0 translate-x-1.5 translate-y-1.5 bg-black/60" /><Avatar p={p} size={Math.min(76, p.h * 0.36)} className="relative !rounded-none border-2 border-white" /></span>
          <div className="min-w-0"><Nama p={p} className="text-[19px]" /><p className="line-clamp-2 text-[12px] text-white/80">{p.data?.bio ?? "Nonton siarannya di Twitch"}</p></div>
        </div>
      </div>
    </Bungkus>
  );
}

// ── sosial ───────────────────────────────────────────────────────────

/** Kisi gambar yang selalu pas: jumlah kolom dan baris dihitung dari ruangnya. */
function Kisi({ p, w, h, item, className }: { p: PropsKartu; w: number; h: number; item: ItemKartu[]; className?: string }) {
  let terbaik = { k: 1, b: 1, nilai: -1 };
  for (let k = 1; k <= Math.min(6, item.length); k++) {
    const b = Math.min(3, Math.floor(item.length / k));
    if (!b) continue;
    const a = Math.abs(Math.log(w / k / (h / b)));
    const nilai = k * b * 0.12 - a;
    if (nilai > terbaik.nilai || terbaik.nilai === -1) terbaik = { k, b, nilai };
  }
  return (
    <div className={cn("grid gap-1", className)} style={{ height: h, gridTemplateColumns: `repeat(${terbaik.k}, minmax(0,1fr))`, gridTemplateRows: `repeat(${terbaik.b}, minmax(0,1fr))` }}>
      {item.slice(0, terbaik.k * terbaik.b).map((i, x) => (
        <a key={x} href={i.url ?? p.url} {...eksternal(i.url ?? p.url)} aria-label={i.judul} title={i.judul} className="group/g relative z-10 block overflow-hidden rounded-[8px] bg-white/15">
          <Gbr src={i.gambar} className="h-full w-full transition-transform duration-500 group-hover/g:scale-110" />
        </a>
      ))}
    </div>
  );
}

function Instagram(p: PropsKartu) {
  const item = (p.data?.item ?? []).filter((i) => i.gambar);
  const mendatar = p.w > p.h * 1.5 && item.length > 0;
  const cincin = Math.min(mendatar ? p.h * 0.42 : p.h * 0.26, 92);
  const wGrid = mendatar ? p.w * 0.56 : p.w - 28;
  const hGrid = mendatar ? p.h - 28 : p.h - cincin - 62;
  return (
    <Bungkus p={p} style={{ background: LATAR.instagram }}>
      <div className={cn("flex h-full p-3.5", mendatar ? "items-center gap-3.5" : "flex-col justify-between gap-3", !item.length && "justify-center")}>
        <div className={cn("flex min-w-0 items-center gap-3", mendatar && "flex-1 flex-col !items-start justify-center gap-2")}>
          <span className="ks-cincin rounded-full p-[3px]"><span className="block rounded-full bg-black/25 p-[2px]"><Avatar p={p} size={cincin} /></span></span>
          <div className="w-full min-w-0">
            <Nama p={p} className="text-[16px]" />
            <p className="truncate text-[12px] text-white/85">{akun(p)}</p>
            {!!p.data?.angka?.length && <p className="mt-1 flex gap-4 text-[10.5px] leading-tight text-white/85">{p.data.angka.slice(0, 2).map((a) => <span key={a.label}><b className="block whitespace-nowrap text-[13px] text-white">{a.nilai}</b>{a.label}</span>)}</p>}
            {!item.length && p.data?.bio && <p className="mt-2 line-clamp-3 text-[12.5px]">{p.data.bio}</p>}
          </div>
          {!mendatar && <Logo p={p} className="h-5 w-5 self-start" />}
        </div>
        {item.length > 0 && hGrid > 50 && <Kisi p={p} w={wGrid} h={hGrid} item={item} className="shrink-0" />}
      </div>
    </Bungkus>
  );
}

function Threads(p: PropsKartu) {
  return (
    <Bungkus p={p} style={{ background: "#101012" }}>
      {/* simpul benang yang terus berputar di belakang teks */}
      <svg aria-hidden viewBox="0 0 200 200" className="absolute -right-10 -top-10 h-[125%] text-white/12 transition-transform duration-1000 group-hover/k:rotate-45"><path d="M150 62C140 30 100 20 70 40 34 64 34 140 72 162c34 20 82 2 82-34 0-32-50-40-66-20-14 18 8 38 28 30 24-10 26-56 0-66-14-5-28 0-34 10" fill="none" stroke="currentColor" strokeWidth="9" strokeLinecap="round" /></svg>
      <div className="relative flex h-full gap-3 p-4">
        <div className="flex flex-col items-center"><Avatar p={p} size={42} /><span aria-hidden className="mt-2 w-[2px] flex-1 rounded-full bg-white/20" /><Logo p={p} className="mt-2 h-4 w-4" /></div>
        <div className="flex min-w-0 flex-1 flex-col">
          <Nama p={p} className="text-[15px]" /><p className="truncate text-[12px] text-white/60">{akun(p)}</p>
          <p className="mt-2 line-clamp-4 text-pretty text-[14px] leading-snug">{p.data?.bio ?? "Obrolan panjangnya ada di Threads."}</p>
          <p className="mt-auto text-[12px] text-white/60">{angka(p.data, 2)}</p>
        </div>
      </div>
    </Bungkus>
  );
}

function X(p: PropsKartu) {
  return (
    <Bungkus p={p} style={{ background: "#0a0a0c" }}>
      <Logo p={p} className="absolute -right-[8%] top-1/2 h-[120%] w-auto -translate-y-1/2 text-white/[0.07] transition-transform duration-700 group-hover/k:scale-110" />
      <div className="relative flex h-full flex-col justify-between p-4">
        <Logo p={p} className="h-6 w-6" />
        <div><p className="truncate text-[clamp(18px,2.4vw,26px)] font-bold tracking-[-0.03em]">{akun(p)}</p><p className="mt-1 inline-flex items-center gap-1 text-[12px] text-white/65">Ikuti percakapannya <Panah /></p></div>
      </div>
    </Bungkus>
  );
}

/** Facebook & LinkedIn: kartu nama dengan pita sampul. */
function KartuNama(p: PropsKartu) {
  const biru = SOCIAL[p.platform].color;
  const pita = p.h * 0.36;
  const foto = Math.min(78, p.h * 0.36);
  return (
    <Bungkus p={p} gelap={false} style={{ background: "#fff" }}>
      <div aria-hidden className="absolute inset-x-0 top-0 overflow-hidden" style={{ height: pita, background: `linear-gradient(120deg, ${biru}, color-mix(in srgb, ${biru} 55%, #9fd0ff))` }}>
        <svg viewBox="0 0 300 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full text-white/15"><path d="M0 70 80 20l60 60 70-55 90 45v30H0z" fill="currentColor" /></svg>
      </div>
      <Logo p={p} className="absolute right-3.5 top-3 h-5 w-5 text-white" />
      <div className="relative flex h-full flex-col px-4 pb-3.5" style={{ paddingTop: pita - foto / 2 }}>
        <Avatar p={p} size={foto} className={cn("bg-[#dfe9f5] ring-4 ring-white", p.platform === "facebook" ? "" : "!rounded-full")} />
        <Nama p={p} className="mt-2 text-[16px]" />
        <p className="mt-0.5 line-clamp-2 text-[12px] leading-snug text-black/60">{p.data?.bio ?? akun(p)}</p>
        <p className="mt-auto flex items-center justify-between text-[12px] font-semibold" style={{ color: biru }}><span>{angka(p.data) || (p.platform === "linkedin" ? "Mari terhubung" : "Lihat halaman")}</span><Panah /></p>
      </div>
    </Bungkus>
  );
}

// ── portofolio ───────────────────────────────────────────────────────

function Github(p: PropsKartu) {
  const n = Math.max(0, Math.floor((p.h - 88) / 44));
  return (
    <Bungkus p={p} style={{ background: "radial-gradient(110% 90% at 100% 0%, #1f3a2a 0%, #0d1117 55%)" }}>
      <div className="flex h-full flex-col p-4 font-mono">
        <div className="flex items-center gap-2.5 font-sans">
          <Avatar p={p} size={38} />
          <div className="min-w-0 flex-1"><Nama p={p} className="text-[15px]" /><p className="truncate text-[11.5px] text-white/60">{angka(p.data, 2) || akun(p)}</p></div>
          <Logo p={p} className="h-6 w-6" />
        </div>
        {p.data?.item?.length ? (
          <ul className="mt-3 flex-1 space-y-1.5 overflow-hidden">
            {p.data.item.slice(0, n).map((r) => (
              <li key={r.judul}>
                <a href={r.url ?? p.url} {...eksternal(r.url ?? p.url)} className="relative z-10 block rounded-md border border-white/10 bg-white/[0.04] px-2.5 py-1 transition-colors hover:border-[#3fb950]/60">
                  <span className="flex items-center gap-2 text-[12px]"><span aria-hidden className="h-2 w-2 shrink-0 rounded-full" style={{ background: r.warna ?? "#8b949e" }} /><span className="truncate font-semibold text-[#79c0ff]">{r.judul}</span>{r.angka && <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-[11px] text-white/60"><Star className="h-3 w-3" />{r.angka}</span>}</span>
                  <span className="block truncate font-sans text-[11px] text-white/50">{r.sub ?? "\u00a0"}</span>
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-auto text-[12.5px] text-white/70"><span className="text-[#3fb950]">$</span> git clone {akun(p)}<span className="ks-kursor" /></p>
        )}
      </div>
    </Bungkus>
  );
}

/** Dribbble & Pinterest: dinding gambar penuh, nama mengambang di atasnya. */
function Dinding(p: PropsKartu) {
  const item = (p.data?.item ?? []).filter((i) => i.gambar);
  if (!item.length) return <Polos {...p} />;
  if (p.platform === "pinterest") {
    const kolom = Math.max(2, Math.min(5, Math.floor(p.w / 110)));
    const tinggi = [1.35, 0.95, 1.6, 1.15, 0.85, 1.45];
    return (
      <Bungkus p={p} gelap={false} style={{ background: "#fff" }}>
        <div className="flex h-full gap-1.5 p-1.5">
          {Array.from({ length: kolom }, (_, k) => (
            <div key={k} className="flex flex-1 flex-col gap-1.5">
              {item.filter((_, i) => i % kolom === k).map((i, x, a) => (
                <a key={x} href={i.url ?? p.url} {...eksternal(i.url ?? p.url)} aria-label={i.judul} title={i.judul} className="relative z-10 block min-h-0 overflow-hidden rounded-[12px] bg-[#f1e4e5]" style={{ flex: a.length === 1 ? 1 : tinggi[(x * 2 + k) % 6] }}><Gbr src={i.gambar} className="h-full w-full transition-transform duration-500 hover:scale-105" /></a>
              ))}
            </div>
          ))}
        </div>
        <span className="absolute bottom-3 left-3 z-[6] inline-flex max-w-[80%] items-center gap-2 rounded-full bg-[#e60023] py-1.5 pl-2 pr-3 text-[12.5px] font-semibold text-white shadow-lg"><Logo p={p} className="h-4 w-4" /><span className="truncate">{p.data?.nama}</span></span>
      </Bungkus>
    );
  }
  return (
    <Bungkus p={p} style={{ background: "linear-gradient(150deg, #f26aa0, #b3225a)" }}>
      <div className="flex h-full flex-col p-3">
        <div className="mb-2.5 flex items-center gap-2.5"><Avatar p={p} size={34} /><div className="min-w-0 flex-1"><Nama p={p} className="text-[15px]" /><p className="truncate text-[11px] text-white/80">{akun(p)}</p></div><Logo p={p} className="h-6 w-6 transition-transform duration-700 group-hover/k:rotate-[200deg]" /></div>
        <Kisi p={p} w={(p.w - 24) * 0.75} h={p.h - 68} item={item} />
      </div>
    </Bungkus>
  );
}

// ── dukungan & situs ─────────────────────────────────────────────────

/** Karcis dukungan: tepi berlubang dan robekan, seperti kupon konser. */
function Karcis(p: PropsKartu) {
  const w = SOCIAL[p.platform].color;
  return (
    <Bungkus p={p} gelap={false} className="ks-karcis" style={{ background: `linear-gradient(155deg, color-mix(in srgb, ${w} 14%, #fffdf6), color-mix(in srgb, ${w} 34%, #fff7e4))` }}>
      <div className="flex h-full flex-col p-4">
        <div className="flex items-center gap-2.5">
          <span className="relative flex shrink-0 items-center justify-center overflow-hidden rounded-full text-white" style={{ background: w, width: 40, height: 40 }}><Logo p={p} className="h-5 w-5" /><Gbr src={p.data?.gambar} className="absolute inset-0 h-full w-full" /></span>
          <div className="min-w-0"><Nama p={p} className="text-[15px]" /><p className="truncate text-[11.5px] text-black/55">{SOCIAL[p.platform].label} · {akun(p)}</p></div>
        </div>
        <p className="mt-2.5 line-clamp-2 text-[13px] leading-snug text-black/70">{p.data?.bio ?? "Suka karyanya? Traktir satu kopi supaya karya berikutnya cepat jadi."}</p>
        <div className="mt-auto border-t-2 border-dashed border-black/15 pt-3">
          <span className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-full text-[13.5px] font-semibold text-white transition-transform group-hover/k:scale-[1.02]" style={{ background: `color-mix(in srgb, ${w} 82%, #000)` }}><Heart className="h-4 w-4 fill-current" /> Dukung karyanya</span>
        </div>
      </div>
    </Bungkus>
  );
}

/** Situs sendiri: jendela peramban kecil dengan gambar pratinjau halamannya. */
function Situs(p: PropsKartu) {
  return (
    <Bungkus p={p} style={{ background: "#1c1930" }}>
      <div className="flex h-full flex-col">
        <div className="flex h-8 shrink-0 items-center gap-1.5 bg-black/35 px-3"><i className="h-2 w-2 rounded-full bg-[#ff6058]" /><i className="h-2 w-2 rounded-full bg-[#ffbe2f]" /><i className="h-2 w-2 rounded-full bg-[#2aca44]" /><span className="ml-2 min-w-0 flex-1 truncate rounded-full bg-white/10 px-2.5 py-0.5 text-[10.5px] text-white/80">{socialHandle("website", p.url)}</span></div>
        <div className="relative min-h-0 flex-1 overflow-hidden" style={{ background: `linear-gradient(140deg, ${p.data?.warna ?? "#6b35ff"}, #1c1930)` }}>
          <Gbr src={p.data?.sampul} className="absolute inset-0 h-full w-full transition-transform duration-[1.4s] group-hover/k:scale-105" />
        </div>
        {/* Keterangan di bawah gambar, bukan di atasnya: gambar pratinjau situs biasanya sudah memuat tulisan sendiri. */}
        <div className="shrink-0 bg-[#14121f] px-3.5 py-2.5"><p className="line-clamp-1 text-[14px] font-semibold leading-snug">{p.data?.nama ?? socialHandle("website", p.url)}</p>{p.h > 220 && p.data?.bio && <p className="mt-0.5 line-clamp-1 text-[12px] text-white/70">{p.data.bio}</p>}</div>
      </div>
    </Bungkus>
  );
}

/** Platform yang menutup datanya (Behance, KaryaKarsa) atau belum terambil: poster merek. */
function Polos(p: PropsKartu) {
  return (
    <Bungkus p={p} style={{ background: latar(p) }}>
      <Logo p={p} className="absolute -bottom-[16%] -right-[8%] h-[92%] w-auto opacity-[0.17] transition-transform duration-700 group-hover/k:-rotate-12 group-hover/k:scale-105" />
      <div className="relative flex h-full flex-col justify-between p-4">
        <div className="flex items-start justify-between"><Logo p={p} className="h-7 w-7" /><Panah /></div>
        <div className="min-w-0"><Nama p={p} className="text-[20px]" /><p className="truncate text-[13px] text-white/80">{akun(p)}</p>{p.data?.bio && p.h > 220 && <p className="mt-2 line-clamp-2 text-[12.5px] text-white/80">{p.data.bio}</p>}</div>
      </div>
    </Bungkus>
  );
}

const BENTUK: Partial<Record<SocialPlatform, (p: PropsKartu) => ReactNode>> = {
  spotify: Spotify,
  applemusic: AppleMusic,
  soundcloud: Soundcloud,
  bandcamp: Bandcamp,
  youtube: Youtube,
  tiktok: Tiktok,
  twitch: Twitch,
  instagram: Instagram,
  threads: Threads,
  x: X,
  facebook: KartuNama,
  linkedin: KartuNama,
  github: Github,
  dribbble: Dinding,
  pinterest: Dinding,
  saweria: Karcis,
  trakteer: Karcis,
  karyakarsa: Karcis,
  website: Situs,
};

export function KartuSosial(p: PropsKartu) {
  const u = ukuranKartu(p.w, p.h, p.platform);
  if (u !== "besar") return <Mini p={p} u={u} />;
  const Kartu = BENTUK[p.platform] ?? Polos;
  return <Kartu {...p} />;
}

/** Seberapa penting dan berbentuk apa kartu ini, untuk susun(). */
export function bagianKartu(platform: SocialPlatform, data?: KartuData): { bobot: number; rasio: number } {
  const n = data?.item?.length ?? 0;
  const musik = ["spotify", "applemusic", "soundcloud", "bandcamp"].includes(platform);
  if (musik) return { bobot: n || platform === "soundcloud" ? 3 : 2, rasio: platform === "applemusic" ? 1 : 1.7 };
  if (platform === "youtube") return { bobot: data ? 3 : 1.6, rasio: 1.55 };
  if (platform === "tiktok") return { bobot: n ? 2.6 : 1.3, rasio: n ? 1 : 1.2 };
  if (platform === "instagram") return { bobot: n ? 2.6 : data ? 1.8 : 1.4, rasio: n ? 1.15 : 1.3 };
  if (n) return { bobot: 2.2, rasio: 1.2 };
  if (platform === "website") return { bobot: data?.sampul ? 2 : 1.3, rasio: 1.5 };
  return { bobot: data ? 1.6 : 1.2, rasio: 1.4 };
}
