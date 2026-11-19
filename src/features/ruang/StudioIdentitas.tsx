"use client";

import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Check, RotateCcw, Shuffle } from "lucide-react";
import { KaryaArt } from "@/components/art/KaryaArt";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { karya } from "@/lib/data/karya";
import type { Ruang } from "@/lib/core/types";
import { useUI } from "@/lib/stores/ui";
import { cn, rng } from "@/lib/utils";
import { Bendera, EmblemShape } from "./Bendera";
import { ALL_BLOCKS, BACKDROPS, BLOCKS, COVERS, EMBLEMS, FONTS, PATTERNS, SHAPES, type Backdrop, type Block, type Cover, type Emblem, type FontId, type Identitas, type Pattern, type Shape } from "./identitas";
import { useIdentitasStore } from "./store";

type Tab = "bendera" | "halaman" | "suara" | "blok";
const EMOJI = ["✦", "✏️", "📼", "🎮", "🖋️", "📐", "🧵", "📷", "🔥", "🌱", "🌊", "☕"];

function Field({ label, children, hint, wide }: { label: string; children: ReactNode; hint?: string; wide?: boolean }) {
  return (
    <div className={cn("min-w-0", wide && "sm:col-span-2")}>
      <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-faint">{label}</p>
      {hint && <p className="mt-0.5 text-[12px] text-muted">{hint}</p>}
      <div className="mt-2 flex flex-wrap gap-2">{children}</div>
    </div>
  );
}

function Opt({ on, onClick, children, label }: { on: boolean; onClick: () => void; children: ReactNode; label?: string }) {
  return (
    <button type="button" aria-pressed={on} aria-label={label} title={label} onClick={onClick} className={cn("inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors", on ? "border-accent bg-tint text-accent-soft-fg" : "border-line bg-surface hover:border-line-strong")}>
      {children}
    </button>
  );
}

const TEXT = "h-10 w-full rounded-[var(--radius-sm)] border border-line bg-bg px-3 text-[14px] outline-none focus:border-accent";

/** Studio Identitas: host membentuk wajah Ruang-nya. Perubahan langsung tampil di halaman. */
export function StudioIdentitas({ ruang: r, id }: { ruang: Ruang; id: Identitas }) {
  const [tab, setTab] = useState<Tab>("bendera");
  const set = useIdentitasStore((s) => s.set);
  const reset = useIdentitasStore((s) => s.reset);
  const toast = useUI((s) => s.toast);
  const put = (p: Partial<Identitas>) => set(r.slug, p);
  const flag = (p: Partial<Identitas["bendera"]>) => put({ bendera: { ...id.bendera, ...p } });
  const music = karya.filter((k) => k.craft === "musik");
  const works = karya.filter((k) => k.ruang === r.slug || r.crafts.includes(k.craft)).slice(0, 12);

  const shuffle = () => {
    const g = rng(Date.now() % 100000);
    const pick = <T,>(o: Record<string, unknown>) => Object.keys(o)[Math.floor(g() * Object.keys(o).length)] as T;
    const h = Math.floor(g() * 360);
    const c = (dh: number, s: number, l: number) => `hsl(${(h + dh) % 360} ${s}% ${l}%)`;
    // pemilih warna butuh hex: ubah lewat kanvas kecil
    const toHex = (css: string) => {
      const el = document.createElement("canvas").getContext("2d")!;
      el.fillStyle = css;
      return el.fillStyle as string;
    };
    flag({ bentuk: pick<Shape>(SHAPES), pola: pick<Pattern>(PATTERNS), lambang: pick<Emblem>(EMBLEMS), warna: [toHex(c(0, 65, 50)), toHex(c(30, 80, 90)), toHex(c(180, 55, 35))], warnaLambang: "#ffffff" });
    put({ hue: h });
  };

  const move = (b: Block, d: -1 | 1) => {
    const list = [...id.blok];
    const i = list.indexOf(b);
    const j = i + d;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    put({ blok: list });
  };

  return (
    <div className="rounded-[var(--radius-xl)] border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          size="sm"
          label="Bagian identitas"
          value={tab}
          onChange={setTab}
          options={[
            { value: "bendera", label: "Bendera" },
            { value: "halaman", label: "Halaman" },
            { value: "suara", label: "Suara" },
            { value: "blok", label: "Blok" },
          ]}
        />
        <div className="flex gap-1">
          <Button size="sm" variant="ghost" icon={<Shuffle className="h-4 w-4" />} onClick={shuffle}>Acak</Button>
          <Button
            size="sm"
            variant="ghost"
            icon={<RotateCcw className="h-4 w-4" />}
            onClick={() => {
              reset(r.slug);
              toast({ title: `Identitas ${r.name} kembali ke bawaan` });
            }}
          >
            Bawaan
          </Button>
        </div>
      </div>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        {tab === "bendera" && (
          <>
            <div className="flex items-center justify-center rounded-2xl bg-sunken p-4 sm:row-span-3">
              <Bendera spec={id.bendera} pole className="h-40 w-auto" title={`Bendera ${r.name}`} />
            </div>
            <Field label="Bentuk">
              {(Object.keys(SHAPES) as Shape[]).map((s) => <Opt key={s} on={id.bendera.bentuk === s} onClick={() => flag({ bentuk: s })}>{SHAPES[s]}</Opt>)}
            </Field>
            <Field label="Pola">
              {(Object.keys(PATTERNS) as Pattern[]).map((p) => <Opt key={p} on={id.bendera.pola === p} onClick={() => flag({ pola: p })}>{PATTERNS[p]}</Opt>)}
            </Field>
            <Field label="Warna">
              {id.bendera.warna.map((c, i) => (
                <label key={i} className="flex items-center gap-2 rounded-full border border-line py-1 pl-1 pr-3 text-[12.5px]">
                  <input type="color" value={c} onChange={(e) => { const w = [...id.bendera.warna] as Identitas["bendera"]["warna"]; w[i] = e.target.value; flag({ warna: w }); }} aria-label={`Warna ${i + 1}`} className="h-7 w-7 cursor-pointer rounded-full border-0 bg-transparent p-0" />
                  Warna {i + 1}
                </label>
              ))}
              <label className="flex items-center gap-2 rounded-full border border-line py-1 pl-1 pr-3 text-[12.5px]">
                <input type="color" value={id.bendera.warnaLambang} onChange={(e) => flag({ warnaLambang: e.target.value })} aria-label="Warna lambang" className="h-7 w-7 cursor-pointer rounded-full border-0 bg-transparent p-0" />
                Lambang
              </label>
            </Field>
            <Field label="Lambang" wide>
              {(Object.keys(EMBLEMS) as Emblem[]).map((e) => (
                <button key={e} type="button" aria-pressed={id.bendera.lambang === e} aria-label={EMBLEMS[e]} title={EMBLEMS[e]} onClick={() => flag({ lambang: e })} className={cn("flex h-11 w-11 items-center justify-center rounded-xl border transition-colors", id.bendera.lambang === e ? "border-accent bg-tint" : "border-line bg-surface hover:border-line-strong")}>
                  <svg viewBox="0 0 40 40" className="h-6 w-6" aria-hidden>
                    <EmblemShape id={e} color="currentColor" />
                  </svg>
                </button>
              ))}
            </Field>
          </>
        )}

        {tab === "halaman" && (
          <>
            <label className="block">
              <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-faint">Warna Ruang</span>
              <input type="range" min={0} max={359} value={id.hue} onChange={(e) => put({ hue: Number(e.target.value) })} aria-label="Warna Ruang" className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-full" style={{ background: "linear-gradient(90deg, hsl(0 70% 55%), hsl(60 70% 55%), hsl(120 70% 45%), hsl(180 70% 45%), hsl(240 70% 60%), hsl(300 70% 55%), hsl(359 70% 55%))" }} />
              <span className="mt-1 block text-[12px] text-muted">Tombol, tab, dan sorotan di Ruang ini ikut berubah.</span>
            </label>
            <Field label="Tekstur latar">
              {(Object.keys(BACKDROPS) as Backdrop[]).map((b) => <Opt key={b} on={id.latar === b} onClick={() => put({ latar: b })}>{BACKDROPS[b]}</Opt>)}
            </Field>
            <Field label="Huruf judul">
              {(Object.keys(FONTS) as FontId[]).map((f) => (
                <Opt key={f} on={id.huruf === f} onClick={() => put({ huruf: f })}>
                  <span className={cn(f === "serif" && "font-display", f === "mono" && "font-mono", f === "tegas" && "font-extrabold uppercase")}>{FONTS[f]}</span>
                </Opt>
              ))}
            </Field>
            <Field label="Gaya sampul">
              {(Object.keys(COVERS) as Cover[]).map((c) => <Opt key={c} on={id.sampul === c} onClick={() => put({ sampul: c })}>{COVERS[c]}</Opt>)}
            </Field>
          </>
        )}

        {tab === "suara" && (
          <>
            <label className="block sm:col-span-2">
              <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-faint">Motto</span>
              <input value={id.motto} maxLength={70} onChange={(e) => put({ motto: e.target.value })} className={cn(TEXT, "mt-2")} />
            </label>
            <label className="block sm:col-span-2">
              <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-faint">Salam penyambut</span>
              <input value={id.salam} maxLength={60} onChange={(e) => put({ salam: e.target.value })} className={cn(TEXT, "mt-2")} />
              <span className="mt-1 block text-[12px] text-muted">Muncul saat seseorang bergabung, bersama bendera yang berkibar.</span>
            </label>
            <label className="block">
              <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-faint">Sebutan anggota</span>
              <input value={id.anggota} maxLength={20} onChange={(e) => put({ anggota: e.target.value })} className={cn(TEXT, "mt-2")} />
            </label>
            <label className="block">
              <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-faint">Sebutan host</span>
              <input value={id.host} maxLength={20} onChange={(e) => put({ host: e.target.value })} className={cn(TEXT, "mt-2")} />
            </label>
            <Field label="Simbol khas" wide>
              {EMOJI.map((e) => <Opt key={e} on={id.emoji === e} onClick={() => put({ emoji: e })} label={`Simbol ${e}`}><span className="text-[16px]">{e}</span></Opt>)}
            </Field>
          </>
        )}

        {tab === "blok" && (
          <>
            <div className="sm:col-span-2">
              <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-faint">Blok di atas obrolan</p>
              <ul className="mt-2 max-w-md divide-y divide-line rounded-2xl border border-line">
                {[...id.blok, ...ALL_BLOCKS.filter((b) => !id.blok.includes(b))].map((b) => {
                  const shown = id.blok.includes(b);
                  const i = id.blok.indexOf(b);
                  return (
                    <li key={b} className="flex items-center gap-2 px-3 py-2.5">
                      <span className={cn("flex-1 text-[14px] font-semibold", !shown && "text-faint line-through")}>{BLOCKS[b]}</span>
                      {shown && (
                        <>
                          <button type="button" aria-label={`Naikkan ${BLOCKS[b]}`} disabled={i === 0} onClick={() => move(b, -1)} className="rounded-full p-1.5 text-muted hover:bg-sunken disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
                          <button type="button" aria-label={`Turunkan ${BLOCKS[b]}`} disabled={i === id.blok.length - 1} onClick={() => move(b, 1)} className="rounded-full p-1.5 text-muted hover:bg-sunken disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
                        </>
                      )}
                      <button type="button" onClick={() => put({ blok: shown ? id.blok.filter((x) => x !== b) : [...id.blok, b] })} className="rounded-full px-2.5 py-1 text-[12.5px] font-semibold text-accent hover:bg-tint">{shown ? "Sembunyikan" : "Tampilkan"}</button>
                    </li>
                  );
                })}
              </ul>
            </div>
            <Field label="Lagu tema" hint="Diputar dari blok Lagu tema.">
              {music.map((k) => <Opt key={k.id} on={id.lagu === k.id} onClick={() => put({ lagu: k.id, blok: id.blok.includes("lagu") ? id.blok : ["lagu", ...id.blok] })}>{k.title}</Opt>)}
            </Field>
            <Field label="Karya sorotan">
              <div className="grid w-full grid-cols-6 gap-1.5">
                {works.map((k) => {
                  const on = id.sorotan === k.id;
                  return (
                    <button key={k.id} type="button" aria-pressed={on} aria-label={k.title} onClick={() => put({ sorotan: k.id, blok: id.blok.includes("sorotan") ? id.blok : [...id.blok, "sorotan"] })} className={cn("relative aspect-square overflow-hidden rounded-lg ring-2", on ? "ring-accent" : "ring-transparent")}>
                      <KaryaArt karya={k} ratio={1} fit="cover" className="h-full w-full" grain={false} sizes="64px" />
                      {on && <Check className="absolute right-0.5 top-0.5 h-4 w-4 rounded-full bg-accent p-0.5 text-on-accent" />}
                    </button>
                  );
                })}
              </div>
            </Field>
          </>
        )}
      </div>
      <p className="mt-5 text-[11.5px] text-faint">Di produksi hanya host yang memegang kunci ini dan perubahannya terlihat semua anggota. Di showcase, akun demo meminjam kuncinya dan perubahan tersimpan di perangkat ini.</p>
    </div>
  );
}
