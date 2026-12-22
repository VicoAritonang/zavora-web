"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { KaryaArt } from "@/components/art/KaryaArt";
import { Button } from "@/components/ui/Button";
import { themePreview } from "@/features/galaksi/themes";
import { PlanetPreview } from "@/features/planet/PlanetPreview";
import { karya as katalog } from "@/lib/data/karya";
import { seedGalaxies } from "@/lib/galaksi/catalog";
import { PLANET_STYLES, RINGS, type PlanetLook, type RingKind } from "@/lib/galaksi/types";
import { LangitInput } from "@/lib/langit/schema";
import { BATAS, type Langit } from "@/lib/langit/types";
import { useSession } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";
import { MiniLangit } from "./MiniLangit";
import { useDemoLangit, useLangit } from "./useLangit";

const ambil = (l: Langit): LangitInput => ({ nama: l.nama, kalimat: l.kalimat, tema: l.tema, look: l.look, sematan: l.sematan });
const kolom = "mt-1.5 w-full rounded-sm border border-line bg-bg px-3 text-[14px] outline-none focus:border-accent";

/** Host menata langit Ruang-nya: nama, suasana, wujud planet, dan bintang emas. Pratinjaunya langit yang sebenarnya. */
export function LangitStudio({ data }: { data: Langit }) {
  const { langit, aku } = useLangit(data);
  const live = useSession((s) => s.mode === "live");
  const toast = useUI((s) => s.toast);
  const [ubahan, setUbahan] = useState<Partial<LangitInput>>({});
  const [galat, setGalat] = useState<string | null>(null);
  const [sibuk, setSibuk] = useState(false);
  const draf: LangitInput = { ...ambil(langit), ...ubahan };
  const kotor = Object.keys(ubahan).length > 0;
  const ubah = (d: Partial<LangitInput>) => setUbahan((x) => ({ ...x, ...d }));
  const look = (d: Partial<PlanetLook>) => ubah({ look: { ...draf.look, ...d } });
  const boleh = useMemo(() => {
    const id = new Set<string>();
    return [...langit.karya, ...katalog].filter((k) => (k.ruang === langit.ruang || langit.sematan.includes(k.id) || langit.bintang.some((b) => b.karya === k.id)) && !id.has(k.id) && id.add(k.id)).slice(0, 48);
  }, [langit]);
  const pratinjau = useMemo<Langit>(() => ({ ...langit, ...ubahan, bintang: ubahan.sematan ? langit.bintang.map((b) => ({ ...b, sematan: !!b.karya && !!b.otomatis && ubahan.sematan!.includes(b.karya) })) : langit.bintang }), [langit, ubahan]);

  useEffect(() => {
    if (!kotor) return;
    const jaga = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", jaga);
    return () => window.removeEventListener("beforeunload", jaga);
  }, [kotor]);

  const simpan = async () => {
    const p = LangitInput.safeParse(draf);
    if (!p.success) return setGalat(p.error.issues[0]?.message ?? "Periksa lagi isinya.");
    setSibuk(true);
    setGalat(null);
    if (live) {
      const r = await fetch(`/api/v1/langit/${langit.ruang}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(p.data), credentials: "same-origin" }).catch(() => null);
      if (!r?.ok) {
        const d = (await r?.json().catch(() => null)) as { error?: string } | null;
        setSibuk(false);
        return setGalat(d?.error ?? "Koneksi terputus. Belum tersimpan.");
      }
    } else {
      useDemoLangit.getState().simpan(langit.ruang, p.data);
      setUbahan({});
    }
    setSibuk(false);
    toast({ title: "Langit tersimpan", tone: "success" });
  };

  return (
    <div className="mx-auto max-w-[1100px]">
      <Link href={`/ruang/${langit.ruang}`} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Ruang {langit.ruangNama}</Link>
      <h1 className="mt-3 heading-1">Tata langit {langit.ruangNama}</h1>
      <p className="mt-2 max-w-2xl text-[15px] text-muted">Pilih suasana, bentuk planet di pusatnya, dan karya yang bersinar emas. Bintang dan rasi tetap milik anggota yang menyalakannya.</p>

      {!aku.siap ? (
        <p className="mt-10 text-[14px] text-muted">Memuat…</p>
      ) : !aku.host ? (
        <div className="mt-8 overflow-hidden rounded-xl">
          <div className="h-72"><MiniLangit langit={langit} /></div>
          <div className="flex flex-wrap items-center justify-between gap-3 bg-surface p-5">
            <p className="text-[14px] text-muted">Langit ini ditata oleh host Ruang. Semua anggota bisa menyalakan bintang di dalamnya.</p>
            <Link href={`/galaksi/${langit.ruang}`} className="text-[14px] font-semibold text-accent">Buka langit</Link>
          </div>
        </div>
      ) : (
        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1fr)_340px]">
          <div className="min-w-0 space-y-8">
            <div className="grid gap-4 sm:grid-cols-[1fr_1.6fr]">
              <label className="block text-[13px] font-semibold">
                Nama langit
                <input value={draf.nama} maxLength={40} onChange={(e) => ubah({ nama: e.target.value })} className={cn(kolom, "h-10 font-normal")} />
              </label>
              <label className="block text-[13px] font-semibold">
                Satu kalimat
                <input value={draf.kalimat} maxLength={140} onChange={(e) => ubah({ kalimat: e.target.value })} className={cn(kolom, "h-10 font-normal")} />
              </label>
            </div>
            <fieldset>
              <legend className="text-[13px] font-semibold">Suasana</legend>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {seedGalaxies.map((g) => (
                  <button key={g.slug} type="button" aria-pressed={draf.tema === g.theme} onClick={() => ubah({ tema: g.theme })} className={cn("relative rounded-lg p-3.5 text-left text-white ring-offset-2 ring-offset-bg transition", draf.tema === g.theme && "ring-2 ring-accent")} style={{ background: themePreview(g.theme).bg }}>
                    <span className="block text-[14px] font-semibold">{g.name}</span>
                    <span className="mt-0.5 block text-[12px] text-white/70">{g.tagline}</span>
                    {draf.tema === g.theme && <Check className="absolute right-3 top-3 h-4 w-4" />}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="text-[13px] font-semibold">Planet</legend>
              <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {PLANET_STYLES.map((s) => (
                  <button key={s.id} type="button" aria-pressed={draf.look.style === s.id} title={s.hint} onClick={() => look({ style: s.id })} className={cn("flex flex-col items-center gap-1.5 rounded-lg border p-2.5 text-[12px] font-semibold", draf.look.style === s.id ? "border-accent bg-tint" : "border-line hover:border-line-strong")}>
                    <PlanetPreview look={{ ...draf.look, style: s.id, ring: "none" }} size={36} />
                    <span className="text-center leading-tight">{s.name}</span>
                  </button>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap items-end gap-4">
                {(["Dasar", "Tengah", "Sorot"] as const).map((nama, i) => (
                  <label key={nama} className="flex flex-col gap-1 text-[12px] font-semibold text-muted">
                    {nama}
                    <input type="color" value={draf.look.colors[i]} onChange={(e) => look({ colors: draf.look.colors.map((c, j) => (j === i ? e.target.value : c)) as PlanetLook["colors"] })} className="h-9 w-14 cursor-pointer rounded border border-line bg-bg" />
                  </label>
                ))}
                <label className="flex flex-col gap-1 text-[12px] font-semibold text-muted">
                  Atmosfer
                  <input type="color" value={draf.look.atmo} onChange={(e) => look({ atmo: e.target.value })} className="h-9 w-14 cursor-pointer rounded border border-line bg-bg" />
                </label>
                <label className="flex flex-col gap-1 text-[12px] font-semibold text-muted">
                  Cincin
                  <select value={draf.look.ring} onChange={(e) => look({ ring: e.target.value as RingKind })} className="h-9 rounded-sm border border-line bg-bg px-2 text-[13px] text-ink">
                    {(Object.keys(RINGS) as RingKind[]).map((k) => <option key={k} value={k}>{RINGS[k]}</option>)}
                  </select>
                </label>
              </div>
            </fieldset>
            <div>
              <p className="text-[13px] font-semibold">Bintang emas <span className="tabular font-normal text-faint">{draf.sematan.length}/{BATAS.sematan}</span></p>
              {boleh.length === 0 ? (
                <p className="mt-2 text-[14px] text-muted">Belum ada karya di Ruang ini. Karya yang diunggah ke Ruang akan muncul di sini.</p>
              ) : (
                <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-6">
                  {boleh.map((k) => {
                    const ya = draf.sematan.includes(k.id);
                    return (
                      <button key={k.id} type="button" aria-pressed={ya} aria-label={`${ya ? "Lepas" : "Sematkan"} ${k.title}`} disabled={!ya && draf.sematan.length >= BATAS.sematan} onClick={() => ubah({ sematan: ya ? draf.sematan.filter((x) => x !== k.id) : [...draf.sematan, k.id] })} className={cn("relative overflow-hidden rounded-md border-2 transition disabled:opacity-30", ya ? "border-[#e8b030]" : "border-transparent opacity-70 hover:opacity-100")}>
                        <KaryaArt karya={k} ratio={1} fit="cover" sizes="96px" className="aspect-square w-full" grain={false} />
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div data-theme="dark" className="relative h-[380px] overflow-hidden rounded-xl text-white">
              <MiniLangit langit={pratinjau} zoom={1.05} cy={0.44} />
              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 to-transparent p-5 pt-16">
                <p className="truncate font-display text-[28px] italic leading-tight">{draf.nama || "Tanpa nama"}</p>
                <p className="line-clamp-2 text-[13px] text-white/75">{draf.kalimat}</p>
              </div>
            </div>
            {galat && <p role="alert" className="mt-3 rounded-md bg-danger/10 p-3 text-[13px] text-danger">{galat}</p>}
            <div className="mt-4 flex gap-2">
              <Button onClick={simpan} disabled={!kotor || sibuk}>{sibuk ? "Menyimpan…" : "Simpan langit"}</Button>
              <Link href={`/galaksi/${langit.ruang}`} className="inline-flex h-10 items-center rounded-full px-4 text-[14px] font-semibold hover:bg-sunken">Buka langit</Link>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}
