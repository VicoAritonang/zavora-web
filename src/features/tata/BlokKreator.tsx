"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent as RPointerEvent, type ReactNode } from "react";
import { ArrowRight, ArrowUpRight, RotateCw } from "lucide-react";
import { Avatar } from "@/components/ui/primitives";
import { CountUp } from "@/components/ui/motion";
import { CRAFT_LABEL } from "@/lib/core/labels";
import { getCreator } from "@/lib/data/creators";
import { cn, hashString, rng } from "@/lib/utils";
import { Bingkai } from "@/features/toko/Seni";
import type { BlokCtx } from "./Blok";
import { bacaAngka, hariDi, jamDi, ribuan, SAPAAN, segel } from "./kreator";
import { MotifProyek } from "./MotifProyek";
import { STATUS_BUKA, ZONA, type Blok } from "./types";

/**
 * Blok yang menjawab pertanyaan orang yang baru membuka sebuah profil:
 * siapa kamu (Kartu Kreator), apa yang kamu buat (Proyek), seberapa jauh
 * (Angka), pakai apa (Alat), bisa diajak apa (Terbuka untuk), sedang jam
 * berapa di tempatmu (Waktu), dan seperti apa orangnya (Tanya jawab).
 */

type P<J extends Blok["jenis"]> = { b: Extract<Blok, { jenis: J }>; ctx: BlokCtx; kosong: (teks: string) => ReactNode };

// ── Kartu Kreator ───────────────────────────────────────────────────

/** Segel guilloche seperti di uang kertas: dihitung dari handle, jadi tidak ada dua yang sama. */
function Segel({ handle, className }: { handle: string; className?: string }) {
  const garis = useMemo(() => segel(hashString(handle)), [handle]);
  return (
    <svg viewBox="-100 -100 200 200" aria-hidden className={className}>
      <g className="kk-segel" fill="none" stroke="currentColor" strokeWidth={0.55}>
        {garis.map((d, i) => <path key={i} d={d} opacity={i % 6 === 0 ? 0.95 : 0.42} />)}
      </g>
    </svg>
  );
}

export function KartuNama({ b, ctx }: Omit<P<"kartunama">, "kosong">) {
  const c = getCreator(ctx.handle);
  const el = useRef<HTMLDivElement>(null);
  const [balik, setBalik] = useState(false);
  const craft = c.crafts.map((x) => CRAFT_LABEL[x]).join(", ");
  const keahlian = b.isi.keahlian.length ? b.isi.keahlian : c.tools.slice(0, 5);
  const gerak = (e: RPointerEvent) => {
    const k = el.current;
    if (!k || e.pointerType !== "mouse") return;
    const r = k.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width;
    const y = (e.clientY - r.top) / r.height;
    k.style.setProperty("--kx", x.toFixed(3));
    k.style.setProperty("--ky", y.toFixed(3));
    k.dataset.pegang = "";
  };
  const lepas = () => {
    const k = el.current;
    if (!k) return;
    k.style.setProperty("--kx", "0.5");
    k.style.setProperty("--ky", "0.5");
    delete k.dataset.pegang;
  };
  return (
    <div className="kk-panggung flex h-full items-center justify-center p-4" onPointerMove={gerak} onPointerLeave={lepas}>
      <div ref={el} className="kk-kartu" data-balik={balik} data-bahan={b.isi.bahan}>
        <button type="button" onClick={() => setBalik((v) => !v)} aria-pressed={balik} aria-label={`Kartu Kreator ${c.name}, ${balik ? "lihat sisi depan" : "lihat sisi belakang"}`} className="kk-badan">
          <span className="kk-sisi" aria-hidden={balik}>
            <Segel handle={ctx.handle} className="absolute left-1/2 top-[40%] w-[104%] -translate-x-1/2 -translate-y-1/2" />
            <span className="relative flex items-start justify-between gap-3 text-[12px] font-semibold">
              <span>{craft}</span>
              <span className="text-right opacity-75">{c.city || "Indonesia"}</span>
            </span>
            <span className="relative mt-[8%] flex justify-center">
              <Bingkai id={ctx.tema.bingkai} size={104}><Avatar handle={ctx.handle} size={104} className="ring-4 ring-[var(--kk-alas)]" /></Bingkai>
            </span>
            <span className="relative mt-auto block text-left">
              <span className="tata-judul block text-balance text-[clamp(1.5rem,9cqi,2.3rem)] leading-[1.02] tracking-[-0.02em]">{c.name}</span>
              <span className="mt-1.5 block text-[14px] leading-snug opacity-85">{b.isi.peran || c.role || craft}</span>
              <span className="mt-3 flex items-center justify-between border-t border-[color-mix(in_srgb,currentColor_22%,transparent)] pt-2.5 text-[12px] opacity-75">
                <span>@{c.handle}</span>
                <RotateCw className="h-3.5 w-3.5" />
              </span>
            </span>
          </span>
          <span className="kk-sisi kk-belakang text-left" aria-hidden={!balik}>
            <Segel handle={ctx.handle} className="absolute -bottom-[30%] -right-[34%] w-[110%] opacity-35" />
            {keahlian.length > 0 && (
              <span className="relative block">
                <span className="text-[12px] font-semibold opacity-75">Yang aku kerjakan</span>
                <span className="mt-2 block">
                  {keahlian.map((k) => <span key={k} className="tata-judul block border-b border-[color-mix(in_srgb,currentColor_16%,transparent)] py-1.5 text-[clamp(1.05rem,6cqi,1.45rem)] leading-tight">{k}</span>)}
                </span>
              </span>
            )}
            <span className="relative mt-auto block text-[13px] leading-snug">
              {b.isi.catatan && <span className="block">{b.isi.catatan}</span>}
              <span className="mt-2 block font-semibold">zavora.id/@{c.handle}</span>
            </span>
          </span>
        </button>
        <span aria-hidden className="kk-kilau" />
      </div>
    </div>
  );
}

// ── Proyek ──────────────────────────────────────────────────────────

const GANTI_MS = 7000;

export function Proyek({ b, ctx, kosong }: P<"proyek">) {
  const { items, tampilan } = b.isi;
  const [i, setI] = useState(0);
  const [diam, setDiam] = useState(false);
  const reduced = useReducedMotion();
  const n = items.length;
  const kini = Math.min(i, Math.max(0, n - 1));
  const jalan = tampilan === "panggung" && n > 1 && !diam && !reduced && !ctx.edit;

  useEffect(() => {
    if (!jalan) return;
    const t = window.setTimeout(() => setI((kini + 1) % n), GANTI_MS);
    return () => window.clearTimeout(t);
  }, [jalan, kini, n]);

  if (!n) return kosong("Ceritakan proyekmu: apa, untuk siapa, dan peranmu. Boleh yang belum selesai.");
  if (tampilan === "daftar")
    return (
      <ul className="h-full divide-y tata-garis overflow-y-auto px-5 py-2">
        {items.map((p, k) => (
          <li key={k} className="relative flex items-center gap-4 py-3">
            <span className="h-14 w-20 shrink-0 overflow-hidden rounded-[calc(var(--p-radius)*0.4)]"><MotifProyek motif={p.motif} warna={p.warna} /></span>
            <span className="min-w-0 flex-1">
              <Judul p={p} className="tata-judul block text-[1.2rem] leading-tight" />
              <span className="tata-muted mt-0.5 line-clamp-2 block text-[13px]">{p.ringkas}</span>
            </span>
            <span className="tata-muted tabular shrink-0 text-[12px]">{p.tahun}</span>
          </li>
        ))}
      </ul>
    );
  const p = items[kini];
  return (
    <div className="@container h-full">
      <div className="flex h-full flex-col @2xl:grid @2xl:grid-cols-[1.75fr_1fr]" onPointerEnter={() => setDiam(true)} onPointerLeave={() => setDiam(false)} onFocus={() => setDiam(true)} onBlur={() => setDiam(false)}>
        <div className="relative min-h-[300px] flex-1 overflow-hidden text-white">
          <AnimatePresence initial={false}>
            <motion.div key={kini} className="absolute inset-0" initial={{ opacity: 0, scale: 1.05 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.7, ease: [0.2, 0, 0, 1] }}>
              <MotifProyek motif={p.motif} warna={p.warna} besar />
              <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
              <div className="absolute inset-x-0 bottom-0 p-5 @2xl:p-7">
                <p className="text-[13px] font-semibold text-white/80">{[p.peran, p.tahun].filter(Boolean).join(", ")}</p>
                <Judul p={p} className="tata-judul mt-1 block text-balance text-[clamp(1.7rem,5cqi,3rem)] leading-[1.02] tracking-[-0.02em]" />
                <p className="mt-2 max-w-[52ch] text-pretty text-[15px] leading-snug text-white/90">{p.ringkas}</p>
                {p.alat.length > 0 && <ul className="mt-3 flex flex-wrap gap-1.5">{p.alat.map((a) => <li key={a} className="rounded-full bg-white/15 px-2.5 py-1 text-[12px] font-semibold backdrop-blur-sm">{a}</li>)}</ul>}
              </div>
            </motion.div>
          </AnimatePresence>
        </div>
        <ul className="flex shrink-0 snap-x overflow-x-auto @2xl:flex-col @2xl:justify-center @2xl:overflow-y-auto @2xl:py-2">
          {items.map((x, k) => (
            <li key={k} className="min-w-[46%] flex-1 snap-start @2xl:min-w-0 @2xl:flex-none">
              <button type="button" aria-pressed={k === kini} onClick={() => setI(k)} className={cn("relative flex h-full w-full flex-col px-4 py-3 text-left transition-colors", k === kini ? "bg-[color-mix(in_srgb,var(--p-accent)_12%,transparent)]" : "hover:bg-[color-mix(in_srgb,var(--p-ink)_5%,transparent)]")}>
                <span className="tata-judul text-[1.05rem] leading-tight">{x.judul}</span>
                <span className="tata-muted mt-0.5 line-clamp-1 text-[12px]">{x.peran || x.tahun}</span>
                {k === kini && <span aria-hidden key={String(jalan)} className={cn("absolute inset-x-0 bottom-0 h-[2px] origin-left bg-[var(--p-accent)]", jalan && "kk-maju")} style={{ animationDuration: `${GANTI_MS}ms` }} />}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Judul({ p, className }: { p: { judul: string; url: string }; className: string }) {
  if (!p.url) return <span className={className}>{p.judul}</span>;
  return (
    <a href={p.url} target="_blank" rel="noopener noreferrer nofollow ugc" className={cn(className, "hover:underline")}>
      {p.judul} <ArrowUpRight aria-hidden className="inline h-[0.6em] w-[0.6em] align-baseline opacity-70" />
    </a>
  );
}

// ── Angka ───────────────────────────────────────────────────────────

export function Angka({ b, kosong }: P<"angka">) {
  const items = b.isi.items.filter((x) => x.nilai.trim());
  if (!items.length) return kosong("Dua atau tiga angka yang kamu banggakan, beserta ceritanya.");
  return (
    <div className="@container h-full">
      <ul className="grid h-full grid-cols-2 content-center gap-x-6 gap-y-5 overflow-y-auto p-5 @2xl:auto-cols-fr @2xl:grid-flow-col @2xl:grid-cols-none">
        {items.map((x, i) => {
          const a = bacaAngka(x.nilai);
          return (
            <li key={i} className="min-w-0">
              <span className="tata-judul tabular block whitespace-nowrap text-[clamp(1.9rem,11cqi,3.4rem)] leading-none tracking-[-0.03em] tata-aksen @2xl:text-[clamp(2rem,6cqi,3.6rem)]">
                {a ? <>{a.awal}<CountUp value={a.angka} format={ribuan} />{a.akhir}</> : x.nilai}
              </span>
              <span className="mt-2 block text-pretty text-[13px] leading-snug">{x.label}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ── Alat ────────────────────────────────────────────────────────────

export function Alat({ b, ctx, kosong }: P<"alat">) {
  const c = getCreator(ctx.handle);
  const items = b.isi.items.length ? b.isi.items : c.tools;
  if (!items.length) return kosong("Alat yang kamu pakai setiap hari: aplikasi, bahasa, kamera, kuas.");
  if (b.isi.tampilan === "awan" || items.length < 5)
    return (
      <ul className="flex h-full flex-wrap content-center items-center justify-center gap-2 overflow-y-auto p-5">
        {items.map((a) => <li key={a} className="rounded-full border tata-garis px-4 py-2 text-[15px] font-semibold">{a}</li>)}
      </ul>
    );
  const separuh = Math.ceil(items.length / 2);
  return (
    <div className="flex h-full flex-col justify-center gap-1 overflow-hidden py-4">
      <span className="sr-only">{items.join(", ")}</span>
      {[items.slice(0, separuh), items.slice(separuh)].map((baris, i) => (
        <div key={i} aria-hidden className="kk-pita" data-arah={i ? "kanan" : "kiri"} style={{ "--lama": `${Math.max(18, baris.length * 4)}s` } as CSSProperties}>
          {/* dua salinan berurutan: saat yang pertama habis, yang kedua persis di tempatnya */}
          {[0, 1].map((k) => (
            <span key={k} className="flex shrink-0 items-center">
              {[...baris, ...baris].map((a, j) => (
                <span key={j} className="flex items-center whitespace-nowrap">
                  <span className={cn("tata-judul px-4 text-[clamp(1.4rem,3vw,2.2rem)] leading-[1.35]", (j + i) % 2 && "opacity-45")}>{a}</span>
                  <svg viewBox="0 0 12 12" className="h-2.5 w-2.5 shrink-0"><path d="M6 0 L12 6 L6 12 L0 6 Z" fill="var(--p-accent)" /></svg>
                </span>
              ))}
            </span>
          ))}
        </div>
      ))}
    </div>
  );
}

// ── Terbuka untuk ───────────────────────────────────────────────────

export function Buka({ b, kosong }: P<"buka">) {
  const { status, untuk, catatan, url, ajakan } = b.isi;
  if (!untuk.length && !catatan) return kosong("Komisi, magang, kolaborasi, mentoring: tulis supaya orang tidak perlu menebak.");
  return (
    <div className="flex h-full flex-col justify-center overflow-y-auto p-5">
      <p className="flex items-center gap-2 text-[13px] font-semibold">
        <span className="kk-nyala" data-status={status} /> {STATUS_BUKA[status]}
      </p>
      <ul className="mt-2">
        {untuk.map((u) => <li key={u} className={cn("tata-judul text-[clamp(1.35rem,2.4vw,1.9rem)] leading-[1.18] tracking-[-0.015em]", status === "penuh" && "opacity-55")}>{u}</li>)}
      </ul>
      {catatan && <p className="tata-muted mt-3 text-pretty text-[14px] leading-snug">{catatan}</p>}
      {url && status !== "penuh" && (
        <a href={url} target="_blank" rel="noopener noreferrer nofollow ugc" className="group mt-4 inline-flex h-11 w-fit items-center gap-2 rounded-full bg-accent px-5 text-[14px] font-semibold text-on-accent">
          {ajakan || "Hubungi"} <ArrowUpRight className="h-4 w-4 transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
        </a>
      )}
    </div>
  );
}

// ── Waktu ───────────────────────────────────────────────────────────

export function Waktu({ b, ctx }: Omit<P<"waktu">, "kosong">) {
  const c = getCreator(ctx.handle);
  const zona = ZONA[b.isi.zona];
  // jam server dan jam pembaca bisa berbeda menit: angka baru ditulis setelah hidrasi
  const [kini, setKini] = useState<Date | null>(null);
  useEffect(() => {
    const isi = () => setKini(new Date());
    const awal = window.setTimeout(isi, 0);
    const t = window.setInterval(isi, 15000);
    return () => { window.clearTimeout(awal); window.clearInterval(t); };
  }, []);
  const { jam, menit } = kini ? jamDi(kini, zona.iana) : { jam: 9, menit: 0 };
  const h = jam + menit / 60;
  const siang = h >= 5.5 && h < 18.2;
  const p = siang ? (h - 5.5) / 12.7 : ((h - 18.2 + 24) % 24) / 11.3;
  const x = 30 + p * 340;
  const y = 172 - Math.sin(Math.PI * Math.min(1, p)) * 128;
  const fase = h < 4.5 || h >= 19 ? "malam" : h < 6.6 ? "subuh" : h < 16.4 ? "siang" : "senja";
  const bintang = useMemo(() => {
    const r = rng(41);
    return Array.from({ length: 34 }, () => ({ x: r() * 400, y: r() * 150, r: 0.6 + r() * 1.1 }));
  }, []);
  const kota = b.isi.kota || c.city || zona.kota;
  return (
    <div className="kk-langit relative flex h-full min-h-[190px] flex-col justify-between overflow-hidden p-5 text-white" data-fase={kini ? fase : "malam"}>
      <svg viewBox="0 0 400 240" preserveAspectRatio="xMidYMax slice" aria-hidden className="absolute inset-0 h-full w-full">
        {(fase === "malam" || fase === "subuh") && <g fill="#fff" opacity={fase === "malam" ? 0.8 : 0.35}>{bintang.map((s, i) => <circle key={i} cx={s.x.toFixed(1)} cy={s.y.toFixed(1)} r={s.r.toFixed(1)} />)}</g>}
        {kini && (
          <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}>
            <circle r={44} fill="#fff" opacity={0.1} /><circle r={30} fill="#fff" opacity={0.12} />
            {siang ? <circle r={17} fill={fase === "siang" ? "#fff4c9" : "#ffd08a"} /> : <path d="M6 -15A16 16 0 1 0 15 7A13 13 0 0 1 6 -15Z" fill="#f4efdc" />}
          </g>
        )}
        <path d="M0 196C60 170 110 178 160 188S270 168 320 180S380 186 400 178V240H0Z" fill="#000" opacity={0.18} />
        <path d="M0 240V210H26V196H50V214H72V182H94V214H120V202H150V218H176V190H184V170H190V190H198V218H232V204H258V218H284V186H308V216H340V200H366V212H400V240Z" fill="#000" opacity={0.34} />
      </svg>
      <p className="relative text-[14px] font-semibold">{kota}</p>
      <div className="relative">
        <p className="tata-judul tabular text-[clamp(2.6rem,5vw,4rem)] leading-none tracking-[-0.03em]" suppressHydrationWarning>
          {kini ? `${String(jam).padStart(2, "0")}.${String(menit).padStart(2, "0")}` : "--.--"} <span className="text-[0.34em] tracking-normal opacity-85">{b.isi.zona.toUpperCase()}</span>
        </p>
        <p className="mt-1.5 text-[14px] text-white/90">{kini ? `${hariDi(kini, zona.iana)}. ${b.isi.catatan || SAPAAN[fase]}` : "\u00a0"}</p>
      </div>
    </div>
  );
}

// ── Tanya jawab ─────────────────────────────────────────────────────

export function Tanya({ b, kosong }: P<"tanya">) {
  const items = b.isi.items.filter((x) => x.t.trim() && x.j.trim());
  const [i, setI] = useState(0);
  const [buka, setBuka] = useState(false);
  if (!items.length) return kosong("Pilih pertanyaan yang sering kamu dapat, lalu jawab dengan gayamu sendiri.");
  const kini = i % items.length;
  const x = items[kini];
  return (
    <div className="flex h-full flex-col p-5">
      <button type="button" aria-expanded={buka} onClick={() => setBuka((v) => !v)} className="group flex min-h-0 flex-1 flex-col justify-center overflow-y-auto text-left">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={`${kini}-${buka}`} initial={{ opacity: 0, rotateX: -50, y: 14 }} animate={{ opacity: 1, rotateX: 0, y: 0 }} exit={{ opacity: 0, rotateX: 40, y: -10 }} transition={{ duration: 0.24, ease: [0.2, 0, 0, 1] }} className="block origin-center">
            {buka ? (
              <>
                <span className="tata-muted block text-[13px]">{x.t}</span>
                <span className="mt-2 block text-pretty text-[clamp(1.05rem,1.9vw,1.35rem)] leading-snug">{x.j}</span>
              </>
            ) : (
              <span className="tata-judul block text-balance text-[clamp(1.6rem,3vw,2.4rem)] leading-[1.1] tracking-[-0.02em]">{x.t}</span>
            )}
          </motion.span>
        </AnimatePresence>
      </button>
      <div className="mt-3 flex items-center justify-between text-[13px] font-semibold">
        <button type="button" onClick={() => setBuka((v) => !v)} className="-ml-3 rounded-full px-3 py-1.5 tata-aksen hover:bg-[color-mix(in_srgb,var(--p-accent)_12%,transparent)]">{buka ? "Tutup jawaban" : "Lihat jawaban"}</button>
        {items.length > 1 && (
          <button type="button" onClick={() => { setI(kini + 1); setBuka(false); }} className="-mr-2 inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 tata-muted hover:bg-[color-mix(in_srgb,var(--p-ink)_6%,transparent)]">Pertanyaan lain <ArrowRight className="h-3.5 w-3.5" /></button>
        )}
      </div>
    </div>
  );
}
