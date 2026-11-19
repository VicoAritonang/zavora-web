"use client";

import { useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Check, RotateCcw } from "lucide-react";
import { KaryaArt } from "@/components/art/KaryaArt";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";
import {
  ACCESSORIES,
  DECOR,
  DESK_LABEL,
  FLOORS,
  FRAMES,
  HAIR_LABEL,
  HAIRS,
  LIGHTS,
  MAX_GALERI,
  ROOMS,
  SKINS,
  VIEWS,
  WALLS,
  type Accessory,
  type DecorId,
  type DeskKind,
  type FloorId,
  type FrameId,
  type LightId,
  type RoomId,
  type RumahConfig,
  type ViewId,
  type WallId,
} from "./config";
import type { GalleryItem } from "./rooms";
import { useRumah } from "./store";

type Tab = "ruangan" | "perabot" | "galeri" | "penghuni" | "tata";

const HAIR_COLORS = ["#1e1a1a", "#3b2a20", "#7a4b2a", "#c58b4a", "#8a8a96", "#6b35ff", "#e0567a"];

function Group({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-[12px] font-semibold uppercase tracking-[0.12em] text-faint">{label}</legend>
      {hint && <p className="mt-0.5 text-[12px] text-muted">{hint}</p>}
      <div className="mt-2 flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

function Opt({ on, onClick, children, label, className }: { on: boolean; onClick: () => void; children: ReactNode; label?: string; className?: string }) {
  return (
    <button type="button" aria-pressed={on} aria-label={label} title={label} onClick={onClick} className={cn("relative inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors", on ? "border-accent bg-tint text-accent-soft-fg" : "border-line bg-surface hover:border-line-strong", className)}>
      {children}
    </button>
  );
}

function Swatch({ on, onClick, color, label }: { on: boolean; onClick: () => void; color: string; label: string }) {
  return (
    <button type="button" aria-pressed={on} aria-label={label} title={label} onClick={onClick} className={cn("relative h-9 w-9 rounded-full border-2 transition-transform hover:scale-110", on ? "border-accent" : "border-line")} style={{ background: color }}>
      {on && <Check className="absolute inset-0 m-auto h-4 w-4 text-white drop-shadow" strokeWidth={3} />}
    </button>
  );
}

/** Panel dekorasi di bawah panggung: setiap perubahan langsung terlihat di ruangan. */
export function Dekorasi({ cfg, pool, onRoom }: { cfg: RumahConfig; pool: GalleryItem[]; onRoom: (r: RoomId) => void }) {
  const [tab, setTab] = useState<Tab>("ruangan");
  const set = useRumah((s) => s.set);
  const reset = useRumah((s) => s.reset);
  const toast = useUI((s) => s.toast);
  const p = cfg.penghuni;
  const setP = (patch: Partial<RumahConfig["penghuni"]>) => set({ penghuni: { ...p, ...patch } });
  const toggleDecor = (d: DecorId) => set({ dekor: cfg.dekor.includes(d) ? cfg.dekor.filter((x) => x !== d) : [...cfg.dekor, d] });
  const toggleArt = (id: string) => {
    if (cfg.galeri.includes(id)) set({ galeri: cfg.galeri.filter((x) => x !== id) });
    else if (cfg.galeri.length < MAX_GALERI) set({ galeri: [...cfg.galeri, id] });
    else toast({ title: `Dinding galeri muat ${MAX_GALERI} bingkai`, body: "Lepas satu dulu untuk menggantung yang baru." });
  };
  const move = (id: RoomId, d: -1 | 1) => {
    const list = [...cfg.ruangan];
    const i = list.indexOf(id);
    const j = i + d;
    if (i < 0 || j < 0 || j >= list.length) return;
    [list[i], list[j]] = [list[j], list[i]];
    set({ ruangan: list });
  };
  const toggleRoom = (id: RoomId) => set({ ruangan: cfg.ruangan.includes(id) ? cfg.ruangan.filter((x) => x !== id) : [...cfg.ruangan, id] });

  return (
    <div className="mt-3 rounded-[var(--radius-xl)] border border-line bg-surface p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          size="sm"
          label="Bagian dekorasi"
          value={tab}
          onChange={(t) => {
            setTab(t);
            if (t === "galeri") onRoom("galeri");
            if (t === "penghuni" || t === "perabot") onRoom("studio");
          }}
          options={[
            { value: "ruangan", label: "Ruangan" },
            { value: "perabot", label: "Perabot" },
            { value: "galeri", label: "Galeri" },
            { value: "penghuni", label: "Penghuni" },
            { value: "tata", label: "Tata ruang" },
          ]}
          className="max-w-full overflow-x-auto"
        />
        <Button
          size="sm"
          variant="ghost"
          icon={<RotateCcw className="h-4 w-4" />}
          onClick={() => {
            reset();
            toast({ title: "Rumah kembali ke tatanan bawaan" });
          }}
        >
          Kembalikan bawaan
        </Button>
      </div>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        {tab === "ruangan" && (
          <>
            <Group label="Cat dinding">
              {(Object.keys(WALLS) as WallId[]).map((w) => <Swatch key={w} on={cfg.dinding === w} onClick={() => set({ dinding: w })} color={WALLS[w].back} label={WALLS[w].label} />)}
            </Group>
            <Group label="Lantai">
              {(Object.keys(FLOORS) as FloorId[]).map((f) => (
                <Opt key={f} on={cfg.lantai === f} onClick={() => set({ lantai: f })}>
                  <span className="h-3.5 w-3.5 rounded-full" style={{ background: FLOORS[f].base, boxShadow: `inset 0 0 0 2px ${FLOORS[f].line}` }} />
                  {FLOORS[f].label}
                </Opt>
              ))}
            </Group>
            <Group label="Pemandangan jendela">
              {(Object.keys(VIEWS) as ViewId[]).map((v) => <Opt key={v} on={cfg.jendela === v} onClick={() => set({ jendela: v })}>{VIEWS[v]}</Opt>)}
            </Group>
            <Group label="Cahaya" hint="Ikuti jam: rumah berganti pagi, senja, dan malam sesuai jam pengunjung.">
              {(Object.keys(LIGHTS) as LightId[]).map((l) => <Opt key={l} on={cfg.cahaya === l} onClick={() => set({ cahaya: l })}>{LIGHTS[l]}</Opt>)}
            </Group>
          </>
        )}

        {tab === "perabot" && (
          <>
            <Group label="Meja kerja">
              {(Object.keys(DESK_LABEL) as DeskKind[]).map((d) => <Opt key={d} on={cfg.meja === d} onClick={() => set({ meja: d })}>{DESK_LABEL[d]}</Opt>)}
            </Group>
            <Group label="Hiasan">
              {(Object.keys(DECOR) as DecorId[]).map((d) => (
                <Opt key={d} on={cfg.dekor.includes(d)} onClick={() => toggleDecor(d)}>
                  {cfg.dekor.includes(d) && <Check className="h-3.5 w-3.5" />}
                  {DECOR[d]}
                </Opt>
              ))}
            </Group>
            <label className="block sm:col-span-2">
              <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-faint">Tulisan papan neon</span>
              <input value={cfg.motto} maxLength={22} onChange={(e) => set({ motto: e.target.value })} placeholder="mis. buka komisi" className="mt-2 h-11 w-full max-w-sm rounded-[var(--radius-sm)] border border-line bg-bg px-3 text-[14px] outline-none focus:border-accent" />
              {!cfg.dekor.includes("neon") && <span className="mt-1 block text-[12px] text-muted">Nyalakan hiasan Papan neon supaya tulisannya terlihat.</span>}
            </label>
          </>
        )}

        {tab === "galeri" && (
          <>
            <Group label="Bingkai">
              {(Object.keys(FRAMES) as FrameId[]).map((f) => (
                <Opt key={f} on={cfg.bingkai === f} onClick={() => set({ bingkai: f })}>
                  <span className="h-3.5 w-3.5 rounded-sm border-2" style={{ borderColor: FRAMES[f].color, background: FRAMES[f].mat }} />
                  {FRAMES[f].label}
                </Opt>
              ))}
            </Group>
            <div className="sm:col-span-2">
              <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-faint">Gantung di dinding <span className="tabular normal-case tracking-normal">{cfg.galeri.length}/{MAX_GALERI}</span></p>
              {pool.length ? (
                <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-8">
                  {pool.map((k) => {
                    const on = cfg.galeri.includes(k.id);
                    const n = cfg.galeri.indexOf(k.id) + 1;
                    return (
                      <button key={k.id} type="button" aria-pressed={on} aria-label={`${on ? "Lepas" : "Gantung"} ${k.title}`} onClick={() => toggleArt(k.id)} className={cn("relative aspect-square overflow-hidden rounded-lg ring-2 transition", on ? "ring-accent" : "ring-transparent opacity-80 hover:opacity-100")}>
                        {k.karya ? (
                          <KaryaArt karya={k.karya} ratio={1} fit="cover" className="h-full w-full" grain={false} sizes="96px" />
                        ) : k.thumb ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={k.thumb} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <span className="flex h-full w-full">{(k.palette ?? []).map((c) => <span key={c} className="flex-1" style={{ background: c }} />)}</span>
                        )}
                        {on && <span className="tabular absolute right-1 top-1 flex h-5 w-5 items-center justify-center rounded-full bg-accent text-[11px] font-bold text-on-accent">{n}</span>}
                      </button>
                    );
                  })}
                </div>
              ) : (
                <p className="mt-2 text-[13.5px] text-muted">Belum ada yang bisa digantung. Unggah karya di <a href="/buat" className="font-semibold text-accent">Buat</a> atau simpan karya ke Rak.</p>
              )}
            </div>
          </>
        )}

        {tab === "penghuni" && (
          <>
            <Group label="Warna kulit">
              {SKINS.map((s, i) => <Swatch key={s} on={p.kulit === i} onClick={() => setP({ kulit: i })} color={s} label={`Kulit ${i + 1}`} />)}
            </Group>
            <Group label="Rambut">
              {HAIRS.map((h) => <Opt key={h} on={p.rambut === h} onClick={() => setP({ rambut: h })}>{HAIR_LABEL[h]}</Opt>)}
            </Group>
            <Group label="Warna rambut">
              {HAIR_COLORS.map((c) => <Swatch key={c} on={p.warnaRambut === c} onClick={() => setP({ warnaRambut: c })} color={c} label={`Rambut ${c}`} />)}
            </Group>
            <label className="block">
              <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-faint">Warna baju</span>
              <input type="range" min={0} max={359} value={p.baju} onChange={(e) => setP({ baju: Number(e.target.value) })} aria-label="Warna baju" className="mt-3 h-2 w-full cursor-pointer appearance-none rounded-full" style={{ background: "linear-gradient(90deg, hsl(0 55% 56%), hsl(60 55% 56%), hsl(120 55% 56%), hsl(180 55% 56%), hsl(240 55% 56%), hsl(300 55% 56%), hsl(359 55% 56%))" }} />
            </label>
            <Group label="Aksesori">
              {(Object.keys(ACCESSORIES) as Accessory[]).map((a) => <Opt key={a} on={p.aksesori === a} onClick={() => setP({ aksesori: a })}>{ACCESSORIES[a]}</Opt>)}
            </Group>
            <Group label="Saat kamu online" hint="Pengunjung melihatmu di sini selama kamu membuka Zavora.">
              <Opt on={cfg.posisi === "meja"} onClick={() => { set({ posisi: "meja" }); onRoom("studio"); }}>Bekerja di meja</Opt>
              <Opt on={cfg.posisi === "sofa"} onClick={() => { set({ posisi: "sofa" }); onRoom("tamu"); }}>Santai di sofa</Opt>
            </Group>
          </>
        )}

        {tab === "tata" && (
          <div className="sm:col-span-2">
            <p className="text-[12px] font-semibold uppercase tracking-[0.12em] text-faint">Urutan ruangan di dok</p>
            <ul className="mt-2 max-w-md divide-y divide-line rounded-2xl border border-line">
              {[...cfg.ruangan, ...ROOMS.map((r) => r.id).filter((r) => !cfg.ruangan.includes(r))].map((id) => {
                const r = ROOMS.find((x) => x.id === id)!;
                const shown = cfg.ruangan.includes(id);
                const i = cfg.ruangan.indexOf(id);
                return (
                  <li key={id} className="flex items-center gap-2 px-3 py-2.5">
                    <span className={cn("flex-1 text-[14px] font-semibold", !shown && "text-faint line-through")}>{r.label} <span className="font-normal text-muted">· {r.hint}</span></span>
                    {shown && (
                      <>
                        <button type="button" aria-label={`Naikkan ${r.label}`} disabled={i === 0} onClick={() => move(id, -1)} className="rounded-full p-1.5 text-muted hover:bg-sunken disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
                        <button type="button" aria-label={`Turunkan ${r.label}`} disabled={i === cfg.ruangan.length - 1} onClick={() => move(id, 1)} className="rounded-full p-1.5 text-muted hover:bg-sunken disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
                      </>
                    )}
                    {id !== "studio" && (
                      <button type="button" onClick={() => toggleRoom(id)} className="rounded-full px-2.5 py-1 text-[12.5px] font-semibold text-accent hover:bg-tint">{shown ? "Sembunyikan" : "Tampilkan"}</button>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-[12px] text-faint">Studio selalu ada: di sanalah pengunjung melihatmu bekerja.</p>
          </div>
        )}
      </div>
      <p className="mt-5 text-[11.5px] text-faint">Tersimpan otomatis di perangkat ini. Di produksi, rumahmu tersimpan di akun dan terlihat sama oleh semua pengunjung.</p>
    </div>
  );
}
