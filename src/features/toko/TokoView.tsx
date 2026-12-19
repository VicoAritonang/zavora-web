"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Coins, LayoutGrid, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/primitives";
import { useAuthAction } from "@/lib/stores/intent";
import { useSession, type Intent } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";
import { JENIS_BARANG, KATALOG, KELANGKAAN, SALDO_AWAL, type Barang, type JenisBarang } from "./katalog";
import { LabelLangka, PratinjauBarang } from "./Seni";
import { useToko } from "./store";

/**
 * Toko Zavora: barang untuk profil dan rumah. Barang langka bernomor seri,
 * edisi terbatas tidak pernah dicetak ulang. Koin awal 500; isi ulang dan
 * hadiah dari Studio Hours/Trends menyusul.
 */

const SEMUA = "semua" as const;
type Filter = JenisBarang | typeof SEMUA;

function Kartu({ b, terjual }: { b: Barang; terjual: number | undefined }) {
  const user = useSession((s) => s.user);
  const milik = useToko((s) => s.milik.find((m) => m.id === b.id));
  const saldo = useToko((s) => s.saldo);
  const beli = useToko((s) => s.beli);
  const toast = useUI((s) => s.toast);
  const run = useAuthAction();
  const [busy, setBusy] = useState(false);
  const [baru, setBaru] = useState(false);
  const k = KELANGKAAN[b.kelangkaan];
  const sisa = b.stok != null ? Math.max(0, b.stok - (terjual ?? 0)) : null;
  const habis = sisa === 0 && !milik;

  const lakukan = useCallback(async () => {
    setBusy(true);
    await useToko.getState().muat();
    const r = await beli(b.id);
    setBusy(false);
    if (r.ok) {
      setBaru(true);
      toast({ title: `${b.nama} masuk koleksimu ✦`, body: `Nomor seri #${String(r.serial).padStart(3, "0")}. Pasang di Mode Tata profilmu.`, tone: "success" });
    } else toast({ title: r.pesan });
  }, [b.id, b.nama, beli, toast]);
  const klik = () => run({ type: "beli-barang", id: b.id, nama: b.nama }, () => void lakukan());
  // pembelian yang tertunda saat masih tamu dijalankan setelah masuk
  useEffect(() => {
    const on = (e: Event) => {
      const i = (e as CustomEvent<Intent>).detail;
      if (i.type === "beli-barang" && i.id === b.id) void lakukan();
    };
    window.addEventListener("zavora:intent", on);
    return () => window.removeEventListener("zavora:intent", on);
  }, [b.id, lakukan]);

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-xl border border-line bg-surface p-4 transition-transform duration-300 hover:-translate-y-1" style={{ boxShadow: `inset 0 -80px 90px -80px ${k.warna}` }}>
      <span aria-hidden className="pointer-events-none absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-25 blur-2xl transition-opacity group-hover:opacity-50" style={{ background: `hsl(${b.hue} 80% 60%)` }} />
      <div className="relative flex h-36 items-center justify-center rounded-lg bg-sunken">
        <PratinjauBarang barang={b} className={b.jenis === "latar" ? "h-full w-full" : "h-28 w-28"} />
        <AnimatePresence>
          {baru && (
            <motion.span initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 flex items-center justify-center rounded-lg" style={{ background: `radial-gradient(circle, ${k.warna}55, transparent 70%)` }}>
              <Sparkles className="h-10 w-10" style={{ color: k.warna }} />
            </motion.span>
          )}
        </AnimatePresence>
      </div>
      <div className="relative mt-3 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate font-semibold">{b.nama}</p>
          <p className="text-[12px] text-muted">{JENIS_BARANG[b.jenis]}</p>
        </div>
        <span className="tabular inline-flex shrink-0 items-center gap-1 rounded-full bg-sunken px-2 py-0.5 text-[13px] font-semibold"><Coins className="h-3.5 w-3.5 text-warning" /> {b.harga}</span>
      </div>
      <p className="relative mt-1.5 line-clamp-2 text-[13px] text-muted">{b.deskripsi}</p>
      <div className="relative mt-2"><LabelLangka barang={b} serial={milik?.serial} /></div>
      {sisa != null && !milik && (
        <div className="relative mt-2">
          <div className="h-1.5 overflow-hidden rounded-full bg-sunken"><span className="block h-full rounded-full" style={{ width: `${(sisa / b.stok!) * 100}%`, background: k.warna }} /></div>
          <p className="tabular mt-1 text-[11px] text-muted">Sisa {sisa} dari {b.stok}</p>
        </div>
      )}
      <div className="relative mt-auto pt-3">
        {milik ? (
          <p className="flex items-center gap-1.5 text-[13px] font-semibold text-success"><Check className="h-4 w-4" /> Dimiliki · #{String(milik.serial).padStart(3, "0")}</p>
        ) : (
          <Button size="sm" className="w-full" disabled={busy || habis || (!!user && saldo < b.harga)} onClick={klik}>
            {habis ? "Habis terjual" : busy ? "Membeli…" : user && saldo < b.harga ? "Koin belum cukup" : "Beli"}
          </Button>
        )}
      </div>
    </article>
  );
}

export function TokoView({ stok }: { stok: Record<string, { terjual: number }> }) {
  const user = useSession((s) => s.user);
  const muat = useToko((s) => s.muat);
  const saldo = useToko((s) => s.saldo);
  const milik = useToko((s) => s.milik);
  const stokSaya = useToko((s) => s.stok);
  const [filter, setFilter] = useState<Filter>(SEMUA);
  useEffect(() => {
    void muat();
  }, [muat, user?.handle]);
  const list = useMemo(() => KATALOG.filter((b) => filter === SEMUA || b.jenis === filter), [filter]);

  return (
    <div className="mx-auto max-w-[1100px]">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow>Toko</Eyebrow>
          <h1 className="mt-3 heading-1">Barang langka untuk profil dan rumahmu.</h1>
          <p className="mt-2 max-w-2xl text-[15px] text-muted">Setiap pembeli mendapat nomor seri. Edisi terbatas tidak akan dicetak ulang, jadi #001 tetap #001. Pasang di Mode Tata: bingkai avatar, latar bergerak, efek nama, benda rumah, dan stiker.</p>
        </div>
        <div className="rounded-xl border border-line bg-surface px-5 py-3">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">Koin Zavora</p>
          <p className="tabular mt-1 flex items-center gap-2 font-display text-[2rem] leading-none"><Coins className="h-6 w-6 text-warning" /> {user ? saldo : SALDO_AWAL}</p>
          <p className="mt-1 text-[11px] text-muted">{user ? `${milik.length} barang di koleksimu` : "Saldo awal setiap akun baru"}</p>
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-2">
        {([SEMUA, ...Object.keys(JENIS_BARANG)] as Filter[]).map((f) => (
          <button key={f} type="button" aria-pressed={filter === f} onClick={() => setFilter(f)} className={cn("h-9 rounded-full border px-4 text-[13px] font-semibold transition-colors", filter === f ? "border-accent bg-tint text-accent-soft-fg" : "border-line hover:border-line-strong")}>
            {f === SEMUA ? "Semua" : JENIS_BARANG[f]}
          </button>
        ))}
        <span className="ml-auto flex flex-wrap gap-3 text-[12px]">
          {Object.entries(KELANGKAAN).map(([id, k]) => <span key={id} className="inline-flex items-center gap-1.5 font-semibold" style={{ color: k.warna }}><span className="h-2 w-2 rounded-full" style={{ background: k.warna }} /> {k.label}</span>)}
        </span>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {list.map((b) => <Kartu key={b.id} b={b} terjual={stokSaya[b.id]?.terjual ?? stok[b.id]?.terjual} />)}
      </div>

      <section className="mt-12 grid gap-4 rounded-xl border border-line bg-surface p-5 sm:grid-cols-[1fr_auto] sm:items-center">
        <div>
          <p className="heading-3">Pamerkan koleksimu</p>
          <p className="mt-1 text-[14px] text-muted">Tambahkan blok Etalase di profil untuk memajang barang langka beserta nomor serinya, atau taruh benda langka di rumahmu lewat Dekorasi → Benda.</p>
        </div>
        {user && (
          <Link href={`/@${user.handle}?tata=1`} className="inline-flex h-10 items-center gap-2 rounded-full bg-accent px-5 text-sm font-semibold text-on-accent">
            <LayoutGrid className="h-4 w-4" /> Buka Mode Tata
          </Link>
        )}
      </section>
    </div>
  );
}
