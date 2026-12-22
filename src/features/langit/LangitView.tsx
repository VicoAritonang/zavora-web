"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ArrowLeft, Clock3, Download, LifeBuoy, List, Maximize2, Minus, Pause, Play, Plus, Settings2, Sparkles, Waypoints } from "lucide-react";
import { TurTombol } from "@/components/tur/TurTombol";
import { AvatarStack } from "@/components/ui/primitives";
import { themePreview } from "@/features/galaksi/themes";
import { getKarya } from "@/lib/data/karya";
import { bintangHariIni, geserDariPlanet, hariWib, rasiBerjalan, saranLetak, sinyalAktif, titikDunia, urutRasi } from "@/lib/langit/aturan";
import type { Aksi, Langit } from "@/lib/langit/types";
import { warnaRasa } from "@/lib/langit/warna";
import { useAuthAction } from "@/lib/stores/intent";
import type { Intent } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { cn, hashString, hasWebGL, prefersReducedMotion } from "@/lib/utils";
import type { Kendali, Label, Sasaran } from "./Kanvas3D";
import { Bingkai, BukaRasi, DaftarLangit, IsiBintang, IsiRasi, Kalimat, KartuKarya, namaOrang, PenyusunBintang, PilihKarya, tombol, tombolKaca, tombolTerang, type DrafBintang } from "./Panel";
import { useLangit } from "./useLangit";

const Kanvas3D = dynamic(() => import("./Kanvas3D").then((m) => m.Kanvas3D), { ssr: false });

type Panel = { jenis: "bintang"; id: string } | { jenis: "rasi"; id: string } | { jenis: "planet" } | { jenis: "tulis" } | { jenis: "rasi-baru" } | null;

/** Kaca tipis untuk semua kendali yang mengambang di atas langit. */
const kaca = "border border-white/12 bg-[#0e0a18]/70 backdrop-blur-xl";
const HARI = 86_400_000;

export function LangitView({ data }: { data: Langit }) {
  const { langit: asli, aku, aksi } = useLangit(data);
  const run = useAuthAction();
  const toast = useUI((s) => s.toast);
  const cari = useSearchParams();
  const kendali = useRef<Kendali>(null);
  const [tigaD, setTigaD] = useState<boolean | null>(null);
  const [gerak, setGerak] = useState(true);
  const [daftar, setDaftar] = useState(false);
  const [panel, setPanel] = useState<Panel>(null);
  const [sorot, setSorot] = useState<string | null>(null);
  const [draf, setDraf] = useState<DrafBintang>({ jenis: "kabar", kalimat: "", warna: 1, x: 0, y: -400 });
  const [isi, setIsi] = useState<{ kalimat: string; karya?: string }>({ kalimat: "" });
  const [rasiBaru, setRasiBaru] = useState({ bentuk: "perahu", judul: "", ajakan: "" });
  const [sibuk, setSibuk] = useState(false);
  const [galat, setGalat] = useState<string | null>(null);
  /** null = sekarang; selain itu langit diputar ulang sampai waktu ini */
  const [waktu, setWaktu] = useState<number | null>(null);
  const [putar, setPutar] = useState(false);
  const [linimasa, setLinimasa] = useState(false);
  const [now, setNow] = useState(() => Date.parse(data.bintang[0]?.dibuat ?? "2026-01-01"));

  useEffect(() => {
    // Hal-hal yang hanya diketahui peramban: WebGL, preferensi gerak, jam.
    setTigaD(hasWebGL());
    setGerak(!prefersReducedMotion());
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 60_000);
    return () => window.clearInterval(t);
  }, []);

  const langit = useMemo<Langit>(() => {
    if (waktu === null) return asli;
    const ada = (iso: string) => Date.parse(iso) <= waktu;
    return { ...asli, bintang: asli.bintang.filter((b) => ada(b.dibuat)), rasi: asli.rasi.filter((r) => ada(r.dibuat)).map((r) => ({ ...r, titik: r.titik.filter((t) => ada(t.dibuat)), selesai: r.selesai && ada(r.selesai) ? r.selesai : undefined })) };
  }, [asli, waktu]);

  const rasi = useMemo(() => urutRasi(langit.rasi), [langit.rasi]);
  const berjalan = rasiBerjalan(asli);
  const sinyal = asli.bintang.filter((b) => sinyalAktif(b, now));
  const hariIni = aku.masuk ? bintangHariIni(asli, aku.handle, now) : undefined;
  const orang = useMemo(() => [...new Set([...asli.bintang.map((b) => b.handle), ...asli.rasi.flatMap((r) => r.titik.map((t) => t.handle))])], [asli]);
  const penuh = asli.pekan.cahaya >= asli.pekan.target;

  // ── buka panel ─────────────────────────────────────────────────────

  const sempit = () => window.innerWidth < 768;
  /** di HP panel menutup separuh bawah layar: arahkan benda ke separuh atas */
  const terbang = useCallback((x: number, y: number, jarak: number) => kendali.current?.terbang(x + (sempit() ? 0 : jarak * 1.2), y + (sempit() ? jarak * 1.7 : 0), jarak), []);

  const bukaBintang = useCallback(
    (id: string) => {
      const b = asli.bintang.find((x) => x.id === id);
      if (!b) return;
      setGalat(null);
      setPanel({ jenis: "bintang", id });
      terbang(b.x, b.y, 95);
    },
    [asli.bintang, terbang],
  );
  const bukaRasi = useCallback(
    (id: string) => {
      const semua = urutRasi(asli.rasi);
      const i = semua.findIndex((r) => r.id === id);
      if (i < 0) return;
      const t = titikDunia(semua[i], i);
      setGalat(null);
      setIsi({ kalimat: "" });
      setPanel({ jenis: "rasi", id });
      terbang(t.reduce((s, p) => s + p.x, 0) / t.length, t.reduce((s, p) => s + p.y, 0) / t.length, 92);
    },
    [asli.rasi, terbang],
  );

  const gerbang = useCallback((niat: Extract<Intent, { type: "langit" }>["niat"], jalan: () => void) => run({ type: "langit", ruang: asli.ruang, name: asli.ruangNama, niat }, jalan), [run, asli.ruang, asli.ruangNama]);

  const mulaiTulis = useCallback(
    (di?: { x: number; y: number }) =>
      gerbang("bintang", () => {
        if (hariIni) return bukaBintang(hariIni.id);
        setWaktu(null);
        setLinimasa(false);
        const p = di ? geserDariPlanet(di.x, di.y) : saranLetak(asli, hashString(`${aku.handle}/${hariWib(now)}`));
        setDraf((d) => ({ ...d, ...p }));
        setGalat(null);
        setPanel({ jenis: "tulis" });
        terbang(p.x, p.y, 150);
      }),
    [gerbang, hariIni, bukaBintang, asli, aku.handle, now, terbang],
  );

  // Tautan langsung: ?bintang=… · ?rasi=… · ?tulis=1 (dari Ruang, /galaksi, dan setelah masuk).
  const tautan = useRef(false);
  useEffect(() => {
    if (tautan.current || !aku.siap) return;
    tautan.current = true;
    const b = cari.get("bintang");
    const r = cari.get("rasi");
    const t = window.setTimeout(() => {
      if (b) bukaBintang(b);
      else if (r) bukaRasi(r);
      else if (cari.get("tulis")) mulaiTulis();
    }, 700);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [aku.siap]);

  useEffect(() => {
    const on = (e: Event) => {
      const i = (e as CustomEvent<Intent>).detail;
      if (i.type !== "langit" || i.ruang !== asli.ruang) return;
      if (i.niat === "bintang") mulaiTulis();
    };
    window.addEventListener("zavora:intent", on);
    return () => window.removeEventListener("zavora:intent", on);
  }, [asli.ruang, mulaiTulis]);

  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea, [role=dialog]")) return;
      if (e.key === "Escape") setPanel(null);
      if (e.key === "+" || e.key === "=") kendali.current?.zoom(0.75);
      if (e.key === "-") kendali.current?.zoom(1.33);
      if (e.key === "0") kendali.current?.utuh();
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, []);

  // ── putar ulang ────────────────────────────────────────────────────

  const mulaPertama = useMemo(() => Math.max(now - 120 * HARI, Math.min(now - 7 * HARI, ...asli.bintang.map((b) => Date.parse(b.dibuat)), ...asli.rasi.map((r) => Date.parse(r.dibuat)))), [asli, now]);
  useEffect(() => {
    if (!putar) return;
    let w = waktu ?? mulaPertama;
    const langkah = (now - mulaPertama) / 140;
    const t = window.setInterval(() => {
      w += langkah;
      if (w < now) return setWaktu(w);
      setWaktu(null);
      setPutar(false);
    }, 90);
    return () => window.clearInterval(t);
    // `waktu` hanya titik berangkat; menaruhnya di sini memulai ulang jamnya tiap langkah
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [putar, mulaPertama]);

  // ── aksi ───────────────────────────────────────────────────────────

  const kerjakan = async (a: Aksi, sesudah?: () => void) => {
    setSibuk(true);
    setGalat(null);
    const e = await aksi(a);
    setSibuk(false);
    if (e) {
      setGalat(e);
      if (panel?.jenis !== "tulis" && panel?.jenis !== "rasi" && panel?.jenis !== "rasi-baru") toast({ title: e });
      return;
    }
    sesudah?.();
  };
  const nyalakan = () =>
    kerjakan({ aksi: "nyala", jenis: draf.jenis, kalimat: draf.kalimat.trim(), karya: draf.karya, x: draf.x, y: draf.y, warna: draf.warna }, () => {
      setPanel(null);
      setDraf((d) => ({ ...d, kalimat: "", karya: undefined }));
      toast({ title: draf.jenis === "sinyal" ? "Sinyalmu berdenyut di langit" : "Bintangmu menyala", body: draf.jenis === "sinyal" ? "Tawaran bantuan akan muncul di sini dan di halaman Galaksi." : "Besok kamu bisa menyalakan satu lagi.", tone: "success" });
      kendali.current?.terbang(draf.x, draf.y, 120);
    });

  const poster = async () => {
    try {
      const { buatPoster } = await import("./lukis");
      const blob = await buatPoster(langit, now);
      const file = new File([blob], `langit-${asli.ruang}.png`, { type: "image/png" });
      if (navigator.canShare?.({ files: [file] }) && matchMedia("(pointer: coarse)").matches) return void (await navigator.share({ files: [file], title: asli.nama }));
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = file.name;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(a.href), 10_000);
      toast({ title: "Poster langit terunduh", tone: "success" });
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast({ title: "Poster belum bisa dibuat" });
    }
  };

  // ── label di atas kanvas ───────────────────────────────────────────

  const bintangPanel = panel?.jenis === "bintang" ? asli.bintang.find((b) => b.id === panel.id) : undefined;
  const rasiPanel = panel?.jenis === "rasi" ? asli.rasi.find((r) => r.id === panel.id) : undefined;
  const menanam = panel?.jenis === "tulis";

  const label = useMemo<Label[]>(() => {
    const chip = "max-w-[15rem] truncate rounded-full px-3 py-1 text-[12px] font-semibold text-white";
    const out: Label[] = [];
    rasi.forEach((r, i) => {
      const t = titikDunia(r, i);
      if (!r.selesai && waktu === null && r.titik.length < t.length) {
        const p = t[r.titik.length];
        out.push({ id: `isi:${r.id}`, x: p.x, y: p.y, dy: -26, bobot: 9, isi: <button type="button" onClick={() => bukaRasi(r.id)} className="pointer-events-auto rounded-full bg-white px-3 py-1.5 text-[12px] font-bold text-[#14101f] shadow-lg transition hover:scale-105">Isi titik ke-{r.titik.length + 1}</button> });
      }
      out.push({ id: `rasi:${r.id}`, x: t.reduce((s, p) => s + p.x, 0) / t.length, y: Math.max(...t.map((p) => p.y)), dy: 22, bobot: 7, isi: <button type="button" onClick={() => bukaRasi(r.id)} className={cn(chip, "pointer-events-auto text-white/85 hover:text-white")}>{r.judul}</button> });
    });
    out.push({ id: "planet", x: 0, y: 130, dy: 12, bobot: 6, isi: <button type="button" onClick={() => setPanel({ jenis: "planet" })} className="pointer-events-auto whitespace-nowrap font-display text-[17px] italic text-white [text-shadow:0_1px_12px_#000]">{langit.nama}</button> });
    for (const b of langit.bintang) {
      const aktif = sinyalAktif(b, now) && waktu === null;
      const teks = b.kalimat || getKarya(b.karya ?? "")?.title;
      if (!teks) continue;
      if (aktif) out.push({ id: b.id, x: b.x, y: b.y, dy: -28, bobot: 8, isi: <button type="button" onClick={() => bukaBintang(b.id)} className={cn(chip, "pointer-events-auto flex items-center gap-1.5 border border-white/20 bg-[#0e0a18]/75")}><LifeBuoy className="h-3.5 w-3.5 shrink-0 text-[#ff9a8d]" /><span className="truncate">{b.kalimat}</span></button> });
      else out.push({ id: b.id, x: b.x, y: b.y, dy: 20, dekat: 105, bobot: 1 + Math.min(4, b.sinar / 5), isi: <span className="block max-w-[13rem] text-balance text-center text-[12px] leading-snug text-white/85 [text-shadow:0_1px_6px_#000,0_0_2px_#000]"><span className="line-clamp-2">{teks}</span><span className="block text-[11px] text-white/50">{namaOrang(b.handle)}</span></span> });
    }
    const id = sorot ?? (panel?.jenis === "bintang" ? panel.id : null);
    // yang disorot selalu menang tempat
    return out.sort((a, b) => Number(b.id === id) - Number(a.id === id) || b.bobot - a.bobot);
  }, [langit, rasi, waktu, now, sorot, panel, bukaBintang, bukaRasi]);

  const padaSasaran = (s: Sasaran) => {
    if (s.jenis === "bintang") bukaBintang(s.id);
    else if (s.jenis === "rasi") bukaRasi(s.id);
    else setPanel({ jenis: "planet" });
  };

  // ── panel ──────────────────────────────────────────────────────────

  const alasan = galat && <p role="alert" className="mt-3 rounded-2xl bg-[#ff7a6b]/15 px-3.5 py-2.5 text-[13px] text-[#ffc2b8]">{galat}</p>;
  const tutup = () => (setPanel(null), setGalat(null));
  const giliranku = !!berjalan && berjalan.titik[berjalan.titik.length - 1]?.handle !== aku.handle;

  let isiPanel: React.ReactNode = null;
  if (bintangPanel) {
    const b = bintangPanel;
    isiPanel = (
      <Bingkai judul={b.otomatis ? "Karya di langit ini" : b.jenis === "sinyal" ? "Sinyal" : "Bintang"} onTutup={tutup}>
        <IsiBintang
          key={b.id}
          b={b}
          now={now}
          saya={aku.masuk && b.handle === aku.handle}
          host={aku.host}
          disinari={aku.sinari.has(b.id)}
          onSinar={() => gerbang("sinar", () => kerjakan({ aksi: "sinar", bintang: b.id, on: !aku.sinari.has(b.id) }))}
          onBantu={() => gerbang("sinar", () => kerjakan({ aksi: "sinar", bintang: b.id, on: true, bantu: true }, () => toast({ title: `Tawaranmu sampai di sinyal ${namaOrang(b.handle)}`, body: "Buka profilnya untuk menyapa lebih dulu.", tone: "success" })))}
          onTerjawab={() => kerjakan({ aksi: "terjawab", bintang: b.id })}
          onPadam={() => kerjakan({ aksi: "padam", bintang: b.id }, tutup)}
        />
      </Bingkai>
    );
  } else if (rasiPanel) {
    const r = rasiPanel;
    isiPanel = (
      <Bingkai
        judul={r.selesai ? "Rasi selesai" : "Rasi estafet"}
        onTutup={tutup}
        kaki={
          r.selesai ? undefined : !aku.masuk || giliranku ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                gerbang("rasi", () => kerjakan({ aksi: "rasi-isi", rasi: r.id, urut: r.titik.length, kalimat: isi.kalimat.trim(), karya: isi.karya }, () => {
                  setIsi({ kalimat: "" });
                  toast({ title: r.titik.length + 1 >= r.jumlah ? `Rasi “${r.judul}” selesai. Ia tinggal di langit selamanya.` : "Titikmu menyala. Giliran orang berikutnya.", tone: "success" });
                }));
              }}
            >
              <div className="-mt-4">
                <Kalimat baris={2} nilai={isi.kalimat} onUbah={(kalimat) => setIsi((i) => ({ ...i, kalimat }))} label={`Titik ke-${r.titik.length + 1}`} contoh={r.titik.length ? "Jawab titik sebelumnya" : "Mulai dari sini"} />
              </div>
              <PilihKarya karya={aku.karya} nilai={isi.karya} onPilih={(karya) => setIsi((i) => ({ ...i, karya }))} />
              {alasan}
              <button type="submit" disabled={sibuk || (aku.masuk && !isi.kalimat.trim() && !isi.karya)} className={cn(tombolTerang, "mt-3 w-full")}>{sibuk ? "Menyimpan…" : "Isi titik ini"}</button>
            </form>
          ) : (
            <p className="text-[13px] text-white/60">Titik terakhir milikmu. Ajak satu orang menjawabnya, lalu kamu bisa mengisi lagi.</p>
          )
        }
      >
        <IsiRasi r={r} now={now} />
        {!r.selesai && (aku.host || r.pembuka === aku.handle) && aku.masuk && (
          <button type="button" className="mt-5 text-[13px] font-semibold text-white/50 hover:text-[#ff9a8d]" onClick={() => kerjakan({ aksi: "rasi-tutup", rasi: r.id }, tutup)}>Batalkan rasi ini</button>
        )}
      </Bingkai>
    );
  } else if (panel?.jenis === "tulis") {
    isiPanel = (
      <Bingkai
        judul="Bintangmu hari ini"
        onTutup={tutup}
        kaki={
          <>
            {galat && <div className="-mt-3 mb-3">{alasan}</div>}
            <button type="button" disabled={sibuk || (!draf.kalimat.trim() && !draf.karya)} onClick={nyalakan} className={cn(tombolTerang, "w-full")}>
              <Sparkles className="h-4 w-4" /> {sibuk ? "Menyalakan…" : "Nyalakan"}
            </button>
          </>
        }
      >
        <PenyusunBintang draf={draf} karya={aku.karya} ubah={(d) => setDraf((x) => ({ ...x, ...d }))} petunjuk={tigaD && !daftar ? "Ketuk langit untuk memindahkan tempatnya." : undefined} />
      </Bingkai>
    );
  } else if (panel?.jenis === "rasi-baru") {
    isiPanel = (
      <Bingkai
        judul="Buka rasi estafet"
        onTutup={tutup}
        kaki={
          <>
            {galat && <div className="-mt-3 mb-3">{alasan}</div>}
            <button type="button" disabled={sibuk || !rasiBaru.judul.trim()} onClick={() => kerjakan({ aksi: "rasi-buka", ...rasiBaru }, () => (setPanel(null), setRasiBaru({ bentuk: "perahu", judul: "", ajakan: "" }), toast({ title: "Rasi dibuka. Isi titik pertamanya.", tone: "success" })))} className={cn(tombolTerang, "w-full")}>
              <Waypoints className="h-4 w-4" /> Buka rasi
            </button>
          </>
        }
      >
        <BukaRasi nilai={rasiBaru} ubah={(n) => setRasiBaru((r) => ({ ...r, ...n }))} />
      </Bingkai>
    );
  } else if (panel?.jenis === "planet") {
    isiPanel = (
      <Bingkai judul={`Langit ${asli.ruangNama}`} onTutup={tutup}>
        <p className="mt-1 font-display text-[28px] italic leading-tight">{asli.nama}</p>
        {asli.kalimat && <p className="mt-2 text-[15px] text-white/75">{asli.kalimat}</p>}
        <div className="mt-4 flex items-center gap-3 text-[13px] text-white/60">
          <AvatarStack handles={orang} max={5} size={28} />
          <span className="tabular">{orang.length ? `${orang.length} orang menyalakan langit ini` : "Belum ada yang menyalakan langit ini"}</span>
        </div>
        <div className="mt-5 flex flex-wrap gap-2">
          <Link href={`/ruang/${asli.ruang}`} className={tombolTerang}>Masuk ke Ruang</Link>
          <button type="button" className={tombolKaca} onClick={poster}><Download className="h-4 w-4" /> Unduh poster</button>
          {aku.host && <Link href={`/ruang/${asli.ruang}/planet`} className={tombolKaca}><Settings2 className="h-4 w-4" /> Tata langit</Link>}
        </div>
        {asli.sematan.some((id) => getKarya(id)) && (
          <div className="mt-6">
            <p className="text-[12px] font-semibold text-white/60">Bintang emas pilihan host</p>
            <div className="grid grid-cols-2 gap-3">{asli.sematan.slice(0, 6).map((id) => <KartuKarya key={id} id={id} />)}</div>
          </div>
        )}
      </Bingkai>
    );
  }

  const gerakPeta = (arah: "dekat" | "jauh" | "utuh") => (arah === "utuh" ? kendali.current?.utuh() : kendali.current?.zoom(arah === "dekat" ? 0.62 : 1.6));

  const pratinjau = themePreview(langit.tema);
  const teksWaktu = waktu === null ? "Sekarang" : new Date(waktu).toLocaleDateString("id-ID", { day: "numeric", month: "long" });
  const baca = daftar || tigaD === false;

  const ajakan = (
    <button type="button" data-tur="langit-nyala" onClick={() => mulaiTulis()} className={cn(tombol, "h-12 whitespace-nowrap bg-white px-5 text-[15px] text-[#14101f] shadow-[0_8px_40px_rgb(255_255_255/0.25)] hover:bg-white/90")}>
      <Sparkles className="h-4 w-4" /> {hariIni ? "Bintangmu hari ini" : <span>Nyalakan bintang<span className="hidden sm:inline"> hari ini</span></span>}
    </button>
  );
  const bukaRasiTombol = (
    <button type="button" data-tur="langit-rasi" onClick={() => (berjalan ? bukaRasi(berjalan.id) : gerbang("rasi", () => (setGalat(null), setPanel({ jenis: "rasi-baru" }))))} className={cn(tombol, "h-12 min-w-0 whitespace-nowrap text-white", kaca, "hover:bg-white/15")}>
      <Waypoints className="h-4 w-4" />
      <span className="hidden max-w-[17rem] truncate sm:inline">{berjalan ? `Lanjutkan “${berjalan.judul}”` : "Buka rasi estafet"}</span>
      <span className="sm:hidden">{berjalan ? `Rasi ${berjalan.titik.length}/${berjalan.jumlah}` : "Rasi"}</span>
    </button>
  );
  const cahaya = (
    <div data-tur="langit-cahaya" className="w-full max-w-[17rem] text-white">
      <p className="flex items-baseline justify-between gap-3 text-[13px]">
        <span className="font-semibold">{penuh ? "Aurora pekan ini menyala" : "Cahaya pekan ini"}</span>
        <span className="tabular text-white/65">{asli.pekan.cahaya}/{asli.pekan.target}</span>
      </p>
      <div role="progressbar" aria-label="Cahaya pekan ini" aria-valuemin={0} aria-valuemax={asli.pekan.target} aria-valuenow={Math.min(asli.pekan.cahaya, asli.pekan.target)} className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/15">
        <motion.span className="block h-full rounded-full" style={{ background: `linear-gradient(90deg, ${pratinjau.glow}, ${pratinjau.accent})` }} initial={false} animate={{ width: `${Math.min(100, (asli.pekan.cahaya / asli.pekan.target) * 100)}%` }} transition={{ duration: 0.8, ease: [0.2, 0.8, 0.2, 1] }} />
      </div>
    </div>
  );

  return (
    <div data-theme="dark" className={cn("text-white", baca ? "langit-baca min-h-dvh" : "langit-penuh fixed inset-0 overflow-hidden")} style={{ backgroundColor: "#05040c", backgroundImage: baca ? pratinjau.bg : undefined, backgroundAttachment: "fixed" }}>
      {tigaD && !daftar && (
        <Kanvas3D
          langit={langit}
          now={now}
          label={label}
          pilih={panel?.jenis === "bintang" ? panel.id : null}
          jejak={bintangPanel && !bintangPanel.otomatis ? bintangPanel.handle : null}
          calon={menanam ? { x: draf.x, y: draf.y, warna: warnaRasa(draf.warna) } : null}
          menanam={menanam}
          gerak={gerak}
          kendali={kendali}
          onSasaran={padaSasaran}
          onLangit={(x, y) => {
            if (menanam) setDraf((d) => ({ ...d, ...geserDariPlanet(x, y) }));
            else if (panel) tutup();
          }}
          onSorot={setSorot}
        />
      )}

      <header className={cn("z-20 flex items-start justify-between gap-3 p-3 sm:p-5", baca ? "mx-auto max-w-3xl" : "pointer-events-none absolute inset-x-0 top-0")}>
        <div className="pointer-events-auto flex min-w-0 items-center gap-3">
          <Link href="/galaksi" aria-label="Kembali ke semua galaksi" className={cn("inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white hover:bg-white/15", kaca)}>
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div className="min-w-0 [text-shadow:0_1px_14px_rgb(0_0_0/0.7)]">
            <h1 className="truncate font-display text-[24px] italic leading-tight sm:text-[30px]">{asli.nama}</h1>
            <p className="truncate text-[13px] text-white/70">
              <Link href={`/ruang/${asli.ruang}`} className="hover:text-white">{asli.ruangNama}</Link>
              <span className="tabular hidden sm:inline"> · {asli.bintang.length} bintang dari {orang.length} orang</span>
            </p>
          </div>
        </div>
        <div className="pointer-events-auto flex shrink-0 items-center gap-1.5">
          {tigaD && (
            <button type="button" data-tur="langit-daftar" aria-pressed={daftar} onClick={() => (setDaftar((v) => !v), setPanel(null))} className={cn("inline-flex h-11 items-center gap-2 rounded-full px-3.5 text-[14px] font-semibold text-white hover:bg-white/15", kaca)}>
              <List className="h-4 w-4" /> <span className="hidden sm:inline">{daftar ? "Lihat langit" : "Daftar"}</span>
            </button>
          )}
          <button type="button" aria-label="Unduh poster langit" title="Unduh poster langit" onClick={poster} className={cn("hidden h-11 w-11 items-center justify-center rounded-full text-white hover:bg-white/15 sm:inline-flex", kaca)}>
            <Download className="h-4 w-4" />
          </button>
          <TurTombol id="langit" className={cn("h-11 w-11 text-white opacity-100", kaca)} />
        </div>
      </header>

      {baca ? (
        <main className="mx-auto max-w-3xl px-5 pb-40 pt-2">
          {tigaD === false && <p className="mb-6 text-[13px] text-white/60">Perangkatmu belum mendukung 3D, jadi langitnya ditampilkan sebagai daftar. Isinya sama dan semuanya tetap bisa dilakukan.</p>}
          {asli.kalimat && <p className="mb-6 text-[16px] text-white/80">{asli.kalimat}</p>}
          <div className="mb-8">{cahaya}</div>
          <DaftarLangit l={asli} now={now} onBintang={bukaBintang} onRasi={bukaRasi} />
        </main>
      ) : (
        <>
          <div className="pointer-events-none absolute left-5 top-[92px] z-10 hidden w-[17rem] sm:block">
            <div className="pointer-events-auto">{cahaya}</div>
            {sinyal.length > 0 && !panel && (
              <button type="button" onClick={() => bukaBintang(sinyal[0].id)} className="pointer-events-auto mt-4 flex items-center gap-2 text-left text-[13px] font-semibold text-[#ffb3a8] hover:text-white">
                <LifeBuoy className="h-4 w-4 shrink-0" /> {sinyal.length} orang butuh bantuan
              </button>
            )}
          </div>
          <div className="absolute bottom-28 right-3 z-10 hidden flex-col gap-1.5 md:flex" style={panel ? { display: "none" } : undefined}>
            {([[Plus, "Perbesar", "dekat"], [Minus, "Perkecil", "jauh"], [Maximize2, "Lihat seluruh langit", "utuh"]] as const).map(([Ikon, nama, arah]) => (
              <button key={nama} type="button" aria-label={nama} title={nama} onClick={() => gerakPeta(arah)} className={cn("inline-flex h-10 w-10 items-center justify-center rounded-full text-white hover:bg-white/15", kaca)}>
                <Ikon className="h-4 w-4" />
              </button>
            ))}
          </div>
        </>
      )}

      {/* bilah bawah: linimasa, lalu dua ajakan utama */}
      <div className={cn("pointer-events-none inset-x-0 bottom-0 z-20 flex flex-col items-center gap-3 px-3 pb-[max(1rem,env(safe-area-inset-bottom))]", baca ? "fixed bg-gradient-to-t from-black/80 to-transparent pt-10" : "absolute", panel && "max-md:hidden")}>
        {!baca && linimasa && (
          <div className={cn("pointer-events-auto flex w-full max-w-lg items-center gap-3 rounded-full py-2 pl-2 pr-5", kaca)}>
            <button type="button" aria-label={putar ? "Jeda" : "Putar ulang langit"} onClick={() => (!putar && waktu === null && setWaktu(mulaPertama), setPutar(!putar))} className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-white text-[#14101f]">
              {putar ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>
            <input type="range" aria-label="Waktu langit" aria-valuetext={teksWaktu} min={mulaPertama} max={now} step={HARI / 4} value={waktu ?? now} onChange={(e) => { const v = Number(e.target.value); setPutar(false); setWaktu(v >= now - HARI / 4 ? null : v); }} className="min-w-0 flex-1 accent-white" />
            <span className="tabular w-24 shrink-0 text-right text-[13px] font-semibold">{teksWaktu}</span>
          </div>
        )}
        <div className="pointer-events-auto flex max-w-full items-center gap-2">
          {!baca && (
            <button type="button" data-tur="langit-waktu" aria-pressed={linimasa} aria-label="Putar ulang waktu" title="Putar ulang waktu" onClick={() => { const buka = !linimasa; setLinimasa(buka); setPanel(null); setPutar(buka); setWaktu(buka ? mulaPertama : null); if (buka) kendali.current?.utuh(); }} className={cn("inline-flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-white hover:bg-white/15", kaca, linimasa && "bg-white/25")}>
              <Clock3 className="h-[18px] w-[18px]" />
            </button>
          )}
          {ajakan}
          {bukaRasiTombol}
        </div>
      </div>

      <AnimatePresence mode="popLayout">
        {isiPanel && (
          <motion.div
            key={panel?.jenis}
            initial={gerak ? { opacity: 0, y: 24 } : false}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            transition={{ type: "spring", stiffness: 420, damping: 38 }}
            className="langit-panel fixed inset-x-2 bottom-2 z-30 flex max-h-[62dvh] flex-col md:inset-x-auto md:bottom-auto md:right-5 md:top-[84px] md:max-h-[calc(100dvh-180px)] md:w-[372px]"
          >
            {isiPanel}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
