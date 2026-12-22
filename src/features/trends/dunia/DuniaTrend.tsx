"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { jams } from "@/lib/data/community";
import type { Jam } from "@/lib/core/types";
import { useSession } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";
import { useTrendPrefs, type Intensity } from "../store";
import { THEMES, skinOf } from "../themes";
import { Trophy } from "../Trophy";
import { useDuniaAktif } from "./keadaan";
import { mulaiMesin } from "./mesin";
import { paletDunia } from "./palet";
import { pasangDunia, tampilkanDunia } from "./pasang";
import { Pemandangan } from "./Pemandangan";
import { cakupanDunia, pilihDunia } from "./pilih";

/**
 * Dunia Trend: selama sebuah Trend diikuti, seluruh Zavora (kecuali Studio
 * Hours) memakai warna, pemandangan, hiasan, dan cuacanya. Dimuat di klien
 * saja karena semuanya bergantung pada pilihan di perangkat.
 */
export default function DuniaTrend() {
  const pathname = usePathname();
  const cakupan = cakupanDunia(pathname);
  const masuk = useSession((s) => !!s.user);
  const diikuti = useSession((s) => s.jams);
  const pref = useTrendPrefs((s) => s.dunia);
  const skins = useTrendPrefs((s) => s.skins);
  const intensitas = useTrendPrefs((s) => s.intensity);
  const mode = useUI((s) => s.theme);
  const reduced = useReducedMotion();
  const aktif = useDuniaAktif((s) => s.aktif);
  const [siap, setSiap] = useState(false);
  const [sambut, setSambut] = useState<{ jam: Jam; x: number; y: number } | null>(null);
  const kanvas = useRef<HTMLCanvasElement>(null);
  const klik = useRef({ x: 0, y: 0, t: -1e9 });
  const tampil = cakupan !== "tidak";
  const tampilRef = useRef(tampil);

  useEffect(() => {
    void Promise.resolve(useTrendPrefs.persist.rehydrate()).then(() => setSiap(true));
    // dari mana transisi mekar: titik klik terakhir, atau tengah tombol bila lewat keyboard
    const catat = (e: Event) => {
      const p = e as PointerEvent;
      const r = p.type === "click" && !p.clientX ? (p.target as Element | null)?.getBoundingClientRect() : null;
      klik.current = { x: r ? r.left + r.width / 2 : p.clientX, y: r ? r.top + r.height / 2 : p.clientY, t: performance.now() };
    };
    const ikut = (e: Event) => {
      const { slug, on } = (e as CustomEvent<{ slug: string; on: boolean }>).detail;
      const { dunia, setDunia } = useTrendPrefs.getState();
      if (on) setDunia({ slug, aktif: true });
      else if (dunia.slug === slug) setDunia({ slug: null });
    };
    window.addEventListener("click", catat, { capture: true });
    window.addEventListener("zavora:trend", ikut);
    return () => {
      window.removeEventListener("click", catat, { capture: true });
      window.removeEventListener("zavora:trend", ikut);
    };
  }, []);

  const jam = siap ? pilihDunia(diikuti, pref, jams, masuk) : null;
  const slug = jam?.slug ?? null;
  const skinId = jam ? skinOf(jam.vibe, skins[jam.slug]).id : null;

  useEffect(() => {
    if (!siap) return;
    const j = slug ? jams.find((x) => x.slug === slug)! : null;
    const skin = j ? skinOf(j.vibe, skinId ?? undefined) : null;
    const lama = useDuniaAktif.getState().aktif;
    const baru = j && skin ? { jam: j, skin } : null;
    const k = klik.current;
    const segar = performance.now() - k.t < 1500;
    const gantiDunia = lama?.jam.slug !== baru?.jam.slug;
    pasangDunia(
      baru && { vibe: baru.jam.vibe, skin: baru.skin },
      tampilRef.current,
      () => {
        useDuniaAktif.setState({ aktif: baru });
        if (baru && gantiDunia && segar) setSambut({ jam: baru.jam, x: k.x, y: k.y });
        if (!baru) setSambut(null);
      },
      gantiDunia && segar && tampilRef.current ? { x: k.x, y: k.y } : undefined,
      lama?.jam.vibe,
    );
  }, [siap, slug, skinId]);

  // pindah ke/dari Studio Hours: lepas atau pasang lagi sebelum layar digambar
  useLayoutEffect(() => {
    tampilRef.current = tampil;
    if (siap) tampilkanDunia(tampil ? (useDuniaAktif.getState().aktif?.jam.vibe ?? null) : null);
  }, [tampil, siap]);

  const vibe = aktif?.jam.vibe;
  const skin = aktif?.skin;
  useEffect(() => {
    if (!vibe || !skin || !tampil || !intensitas || reduced || !kanvas.current) return;
    const p = paletDunia(vibe, skin, mode);
    const baruSaja = performance.now() - klik.current.t < 2600 ? { x: klik.current.x, y: klik.current.y } : null;
    return mulaiMesin(kanvas.current, { vibe, skin: skin.id, warna: p.fx, aksen: p.accent, gelap: mode === "dark", kuat: intensitas, sambut: baruSaja });
  }, [vibe, skin, tampil, intensitas, reduced, mode]);

  useEffect(() => {
    if (!sambut) return;
    const t = window.setTimeout(() => setSambut(null), 7000);
    return () => window.clearTimeout(t);
  }, [sambut]);

  if (!aktif || !tampil) return null;
  return (
    <>
      {cakupan === "penuh" && <Pemandangan vibe={aktif.jam.vibe} />}
      <canvas ref={kanvas} aria-hidden className="world-canvas dn-kanvas" />
      <Panel />
      <AnimatePresence>{sambut && <Sambutan key={sambut.jam.slug} jam={sambut.jam} onTutup={() => setSambut(null)} />}</AnimatePresence>
    </>
  );
}

function Sambutan({ jam, onTutup }: { jam: Jam; onTutup: () => void }) {
  const skin = skinOf(jam.vibe, useTrendPrefs((s) => s.skins[jam.slug]));
  return (
    <motion.div
      role="status"
      initial={{ opacity: 0, y: 40, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: 24 }}
      transition={{ type: "spring", stiffness: 260, damping: 24, delay: 0.5 }}
      className="fixed inset-x-3 bottom-24 z-[65] mx-auto flex max-w-[440px] items-center gap-3 rounded-lg border border-line bg-surface p-3 pr-2 text-ink shadow-lg lg:bottom-6"
    >
      <Trophy vibe={jam.vibe} accent={skin.accent} size={52} />
      <span className="min-w-0 flex-1">
        <span className="block text-[14px] font-semibold">Zavora sekarang bersuasana {jam.theme}</span>
        <span className="block text-[13px] text-muted">{THEMES[jam.vibe].welcome}</span>
      </span>
      <button type="button" onClick={() => { useDuniaAktif.getState().setPanel(true); onTutup(); }} className="h-9 shrink-0 rounded-full px-3 text-[13px] font-semibold text-accent hover:bg-sunken">Atur</button>
      <button type="button" onClick={onTutup} aria-label="Tutup" className="shrink-0 rounded-full p-2 text-faint hover:text-ink"><X className="h-4 w-4" /></button>
    </motion.div>
  );
}

const EFEK: [Intensity, string][] = [[0, "Mati"], [1, "Tenang"], [2, "Sedang"], [3, "Meriah"]];

/** Pengaturan suasana: Trend mana, nuansa mana, seberapa ramai, atau dimatikan. */
function Panel() {
  const buka = useDuniaAktif((s) => s.panel);
  const setPanel = useDuniaAktif((s) => s.setPanel);
  const aktif = useDuniaAktif((s) => s.aktif)!;
  const diikuti = useSession((s) => s.jams);
  const { setSkin, setIntensity, setDunia } = useTrendPrefs.getState();
  const intensitas = useTrendPrefs((s) => s.intensity);
  const el = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!buka) return;
    const luar = (e: PointerEvent) => {
      const t = e.target as Element;
      if (!el.current?.contains(t) && !t.closest("[data-dunia-tombol]")) setPanel(false);
    };
    const esc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setPanel(false);
      document.querySelector<HTMLElement>("[data-dunia-tombol]")?.focus();
    };
    window.addEventListener("pointerdown", luar);
    window.addEventListener("keydown", esc);
    return () => {
      window.removeEventListener("pointerdown", luar);
      window.removeEventListener("keydown", esc);
    };
  }, [buka, setPanel]);

  const ikut = jams.filter((j) => diikuti.includes(j.slug));
  const lalu = jams.filter((j) => j.status === "selesai" && !diikuti.includes(j.slug));
  const baris = (j: Jam) => {
    const on = j.slug === aktif.jam.slug;
    return (
      <li key={j.slug}>
        <button type="button" aria-pressed={on} onClick={() => setDunia({ slug: j.slug, aktif: true })} className={cn("flex w-full items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-[14px] font-semibold transition-colors", on ? "bg-tint text-accent-soft-fg" : "hover:bg-sunken")}>
          <Trophy vibe={j.vibe} accent={skinOf(j.vibe).accent} size={30} />
          <span className="min-w-0 flex-1 truncate">{j.theme}</span>
          {on && <Check className="h-4 w-4 shrink-0" />}
        </button>
      </li>
    );
  };

  return (
    <AnimatePresence>
      {buka && (
        <motion.div
          ref={el}
          role="dialog"
          aria-label="Suasana Trend"
          initial={{ opacity: 0, y: -10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -8, scale: 0.98 }}
          transition={{ duration: 0.2, ease: [0.2, 0, 0, 1] }}
          className="fixed inset-x-3 top-[72px] z-[74] max-h-[calc(100dvh-160px)] overflow-y-auto rounded-xl border border-line bg-surface p-4 text-ink shadow-lg sm:left-auto sm:right-6 sm:w-[340px]"
        >
          <p className="heading-3 pr-8">Suasana Trend</p>
          <button type="button" onClick={() => setPanel(false)} aria-label="Tutup" className="absolute right-3 top-3 rounded-full p-1.5 text-muted hover:bg-sunken"><X className="h-4 w-4" /></button>
          {ikut.length > 0 && <><p className="mt-3 text-[12px] font-semibold text-muted">Yang kamu ikuti</p><ul className="mt-1">{ikut.map(baris)}</ul></>}
          {lalu.length > 0 && <><p className="mt-3 text-[12px] font-semibold text-muted">Trend yang sudah lewat</p><ul className="mt-1">{lalu.map(baris)}</ul></>}
          <fieldset className="mt-4 border-t border-line pt-3">
            <legend className="sr-only">Nuansa</legend>
            <p aria-hidden className="text-[12px] font-semibold text-muted">Nuansa {aktif.jam.theme}</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {THEMES[aktif.jam.vibe].skins.map((s) => (
                <button key={s.id} type="button" aria-pressed={s.id === aktif.skin.id} onClick={() => setSkin(aktif.jam.slug, s.id)} className={cn("rounded-md border p-1.5 text-[12px] font-semibold leading-tight transition-colors", s.id === aktif.skin.id ? "border-accent bg-tint text-accent-soft-fg" : "border-line hover:border-line-strong")}>
                  <span className="mb-1.5 block h-9 rounded-[8px]" style={{ background: `radial-gradient(circle at 72% 30%, ${s.accent} 0 13%, transparent 15%), linear-gradient(170deg, ${s.bg[0]}, ${s.bg[1]})` }} />
                  {s.label}
                </button>
              ))}
            </div>
          </fieldset>
          <fieldset className="mt-4">
            <legend className="text-[12px] font-semibold text-muted">Ramainya efek</legend>
            <div className="mt-2 grid grid-cols-4 gap-1 rounded-full bg-sunken p-1">
              {EFEK.map(([v, l]) => (
                <button key={v} type="button" aria-pressed={intensitas === v} onClick={() => setIntensity(v)} className={cn("h-8 rounded-full text-[12px] font-semibold transition-colors", intensitas === v ? "bg-accent text-on-accent" : "text-muted hover:text-ink")}>{l}</button>
              ))}
            </div>
          </fieldset>
          <div className="mt-4 flex items-center justify-between border-t border-line pt-3 text-[13px] font-semibold">
            <Link href={`/jam/${aktif.jam.slug}`} onClick={() => setPanel(false)} className="rounded-full px-2 py-1.5 text-accent hover:underline">Buka Trend</Link>
            <button type="button" onClick={() => { setPanel(false); setDunia({ aktif: false }); }} className="rounded-full px-3 py-1.5 text-muted hover:bg-sunken hover:text-ink">Kembali ke Zavora biasa</button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
