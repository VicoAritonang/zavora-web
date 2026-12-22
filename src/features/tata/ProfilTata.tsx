"use client";

import { TurTombol } from "@/components/tur/TurTombol";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Copy, LayoutGrid, Paintbrush, Palette, Store } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { useLinkPages } from "@/features/tautan/LinkPageView";
import type { LinkPage } from "@/lib/core/links";
import type { KartuData } from "@/lib/kartu/types";
import { findCreator, getCreator } from "@/lib/data/creators";
import { useAuthAction } from "@/lib/stores/intent";
import { useSession, type Intent } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";
import { useDuniaAktif } from "@/features/trends/dunia/keadaan";
import { useToko, type Milik } from "@/features/toko/store";
import { place } from "./grid";
import { isGelap, Kanvas, temaVars } from "./Kanvas";
import { MiniPapan } from "./MiniPapan";
import { tiru } from "./presets";
import { bacaLokal, useTata } from "./store";
import type { ProfilDoc, RumahDoc } from "./types";

// Editor hanya dimuat saat Mode Tata dibuka: tidak ikut bundel server maupun halaman yang dilihat pengunjung.
const Editor = dynamic(() => import("./Editor"), { ssr: false });

export interface InfoTiru {
  /** berapa kali tata letak ini ditiru orang lain */
  jumlah: number;
}

/** Tatanan rumah lama (sebelum Tata Profil) yang tersimpan di perangkat, supaya tidak hilang. */
function rumahLama(): RumahDoc | null {
  try {
    const v = JSON.parse(localStorage.getItem("zavora-rumah") ?? "null");
    const mine = v?.state?.mine;
    if (!mine || !Object.keys(mine).length) return null;
    const { dekor: _d, ...rest } = mine;
    void _d;
    return rest as RumahDoc;
  } catch {
    return null;
  }
}

export function ProfilTata({ handle, serverDoc, linkPages, milik: milikServer, kartu, info }: { handle: string; serverDoc: ProfilDoc; linkPages: LinkPage[]; milik: Milik[]; kartu: KartuData[]; info: InfoTiru }) {
  const isOwn = useSession((s) => s.user?.handle === handle);
  const mode = useSession((s) => s.mode);
  const own = useTata((s) => (isOwn && s.handle === handle ? s.doc : null));
  const muat = useTata((s) => s.muat);
  const ubah = useTata((s) => s.ubah);
  const ganti = useTata((s) => s.ganti);
  const milikSendiri = useToko((s) => s.milik);
  const muatToko = useToko((s) => s.muat);
  const tokoSiap = useToko((s) => s.siap);
  const pages = useLinkPages(handle, linkPages);
  const params = useSearchParams();
  const router = useRouter();
  const [edit, setEdit] = useState(false);
  const [pilih, setPilih] = useState<string | null>(null);
  const [panelAwal, setPanelAwal] = useState<"gaya" | "tambah" | null>(null);

  useEffect(() => {
    // sesi tersimpan sudah menyebut siapa pemiliknya sebelum server menjawab; tanpa menunggu,
    // draf lama di perangkat ini mengalahkan dokumen di server
    if (!isOwn || mode === "unknown") return;
    // akun demo yang dulu menata rumah sebelum Tata Profil: tatanannya dibawa
    const lama = mode !== "live" && !bacaLokal(handle) ? rumahLama() : null;
    muat(handle, lama ? { ...serverDoc, rumah: { ...serverDoc.rumah, ...lama } } : serverDoc);
    if (!tokoSiap) void muatToko();
  }, [isOwn, handle, serverDoc, muat, mode, tokoSiap, muatToko]);

  // ?tata=1 (setelah meniru tata letak) langsung membuka Mode Tata
  useEffect(() => {
    if (!(isOwn && own && params.get("tata") === "1")) return;
    router.replace(`/@${handle}`, { scroll: false });
    const t = window.setTimeout(() => setEdit(true), 0);
    return () => window.clearTimeout(t);
  }, [isOwn, own, params, router, handle]);

  const doc = own ?? serverDoc;
  const milik = isOwn ? milikSendiri : milikServer;
  const onRumah = useCallback((patch: RumahDoc | null) => ubah((d) => ({ ...d, rumah: patch === null ? {} : { ...d.rumah, ...patch } }), { gabung: true }), [ubah]);
  // Trend yang diikuti penonton ikut mewarnai profil; Mode Tata selalu memakai warna aslinya
  const trend = useDuniaAktif((s) => s.aktif);
  const temaApp = useUI((s) => s.theme);
  const [asli, setAsli] = useState(false);
  const ikut = !edit && !asli;
  const terangGelap = trend && ikut ? temaApp : isGelap(doc.tema.warna.bg) ? "dark" : "light";
  const ctx = useMemo(() => ({ handle, isOwn, pages, milik, kartu, rumah: doc.rumah, onRumah: isOwn ? onRumah : undefined, ikutTrend: ikut }), [handle, isOwn, pages, milik, kartu, doc.rumah, onRumah, ikut]);
  const sumber = doc.tiruDari ? findCreator(doc.tiruDari) : undefined;

  const mulai = (panel: "gaya" | "tambah" | null) => {
    setPanelAwal(panel);
    setEdit(true);
  };

  return (
    // tema dipasang di pembungkus, jadi bilah alat di atas papan ikut terbaca di latar gelap/terang profil
    <div className={cn("mx-auto text-ink", ikut && "tata-ikut", doc.tema.lebar === "lebar" ? "max-w-[1280px]" : "max-w-[1100px]")} style={temaVars(doc.tema)} data-theme={terangGelap}>
      <div className="mb-3 flex flex-wrap items-center gap-2 text-[12px]">
        {isOwn ? (
          !edit && (
            <span data-tur="profil-alat" className="flex flex-wrap items-center gap-2">
              <Button size="sm" icon={<LayoutGrid className="h-4 w-4" />} onClick={() => mulai(null)}>Tata profil</Button>
              <Button size="sm" variant="outline" icon={<Paintbrush className="h-4 w-4" />} onClick={() => mulai("gaya")}>Gaya</Button>
              <Link href="/toko" className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 font-semibold text-muted hover:bg-sunken hover:text-ink"><Store className="h-4 w-4" /> Toko</Link>
              <Link href="/gaya" className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 font-semibold text-muted hover:bg-sunken hover:text-ink"><Copy className="h-4 w-4" /> Galeri gaya</Link>
            </span>
          )
        ) : (
          <span data-tur="tiru">
            <TiruButton handle={handle} doc={doc} />
          </span>
        )}
        {!edit && trend && (
          <button type="button" aria-pressed={asli} onClick={() => setAsli((v) => !v)} className="inline-flex h-8 items-center gap-1.5 rounded-full px-3 font-semibold text-muted hover:bg-sunken hover:text-ink">
            <Palette className="h-4 w-4" /> {asli ? `Pakai suasana ${trend.jam.theme}` : "Lihat warna asli"}
          </button>
        )}
        {!edit && <TurTombol id="profil" className="h-8 w-8 text-[13px]" />}
        <span className="ml-auto flex flex-wrap items-center gap-x-3 text-muted">
          {sumber && <span>Tata letak dari <Link href={`/@${sumber.handle}`} className="font-semibold text-ink hover:underline">@{sumber.handle}</Link></span>}
          {info.jumlah > 0 && <span className="tabular">Ditiru {info.jumlah}×</span>}
        </span>
      </div>
      <div data-tur="papan">
        <Kanvas
          doc={doc}
          ctx={ctx}
          mode={terangGelap}
          edit={
            edit
              ? {
                  pilih,
                  onPilih: setPilih,
                  onRect: (id, rect) => useTata.getState().ubah((d) => ({ ...d, blok: placeDoc(d, id, rect) })),
                  onAksi: (id, aksi) => {
                    if (aksi === "atur") setPilih(id);
                    if (aksi === "hapus") {
                      ubah((d) => ({ ...d, blok: d.blok.filter((b) => b.id !== id) }));
                      setPilih(null);
                    }
                    if (aksi === "gandakan") {
                      const src = doc.blok.find((b) => b.id === id);
                      if (!src || doc.blok.length >= 32) return;
                      const copy = { ...structuredClone(src), id: `${src.id.slice(0, 16)}${Date.now().toString(36).slice(-6)}`, y: src.y + src.h };
                      ganti({ ...doc, blok: placeDoc({ ...doc, blok: [...doc.blok, copy] }, copy.id, { x: copy.x, y: copy.y, w: copy.w, h: copy.h }) });
                      setPilih(copy.id);
                    }
                  },
                }
              : undefined
          }
        />
      </div>
      {edit && isOwn && (
        <Editor
          handle={handle}
          pilih={pilih}
          onPilih={setPilih}
          panelAwal={panelAwal}
          onSelesai={() => {
            setEdit(false);
            setPilih(null);
          }}
        />
      )}
    </div>
  );
}

function placeDoc(d: ProfilDoc, id: string, rect: { x: number; y: number; w: number; h: number }) {
  return place(d.blok, id, rect);
}

/** Tiru tata letak orang lain (seperti menyalin base): gaya + susunan, tanpa isi pribadinya. */
export function TiruButton({ handle, doc }: { handle: string; doc: ProfilDoc }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const run = useAuthAction();
  const toast = useUI((s) => s.toast);
  const router = useRouter();
  const c = getCreator(handle);

  const jalankan = useCallback(async () => {
    const s = useSession.getState();
    const me = s.user?.handle;
    if (!me) return;
    setBusy(true);
    try {
      if (s.mode === "live") {
        const res = await fetch("/api/v1/profil/tiru", { method: "POST", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify({ dari: handle }) });
        const d = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) throw new Error(d.error ?? "Gagal meniru tata letak.");
      } else {
        await useToko.getState().muat();
        const next = tiru(doc, handle, useToko.getState().punya);
        localStorage.setItem(`zavora-tata:${me}`, JSON.stringify(next));
        useTata.setState({ handle: null, doc: null });
      }
      router.push(`/@${me}?tata=1`);
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Gagal meniru tata letak." });
      setBusy(false);
    }
  }, [doc, handle, router, toast]);

  // dijalankan setelah masuk lewat soft-gate
  useEffect(() => {
    const on = (e: Event) => {
      const i = (e as CustomEvent<Intent>).detail;
      if (i.type === "tiru-tata" && i.handle === handle) void jalankan();
    };
    window.addEventListener("zavora:intent", on);
    return () => window.removeEventListener("zavora:intent", on);
  }, [handle, jalankan]);

  return (
    <>
      <Button size="sm" variant="outline" icon={<Copy className="h-4 w-4" />} onClick={() => setOpen(true)}>Tiru tata letak ini</Button>
      <Sheet open={open} onClose={close} label="Tiru tata letak">
        <div className="p-6">
          <p className="eyebrow text-accent">Tiru tata letak</p>
          <h2 className="mt-1 heading-2">Pakai susunan profil {c.name.split(" ")[0]}</h2>
          <div className="mt-4 overflow-hidden rounded-lg border border-line" style={temaVars(doc.tema)}>
            <MiniPapan doc={doc} />
          </div>
          <ul className="mt-4 space-y-1.5 text-[13px] text-muted">
            <li>✓ Ikut: susunan blok, warna, huruf, latar, animasi, dan gaya rumah.</li>
            <li>✗ Tidak ikut: karya, teks, kurasi, dan benda langka yang belum kamu miliki.</li>
            <li>@{handle} dicantumkan sebagai sumber, dan kamu bebas mengubah semuanya.</li>
          </ul>
          <Button className="mt-5 w-full" disabled={busy} icon={<Copy className="h-4 w-4" />} onClick={() => run({ type: "tiru-tata", handle, to: c.name }, () => void jalankan())}>
            {busy ? "Menyalin…" : "Tiru & buka Mode Tata"}
          </Button>
        </div>
      </Sheet>
    </>
  );
}
