"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Check, Copy, FlipHorizontal2, Layers, Lock, MousePointer2, RotateCcw, Trash2 } from "lucide-react";
import { KaryaArt } from "@/components/art/KaryaArt";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";
import type { Elemen, RuangId, RumahDoc } from "@/features/tata/types";
import { barangById, KELANGKAAN } from "@/features/toko/katalog";
import { useToko } from "@/features/toko/store";
import { BENDA, bendaById, isTokoBenda } from "./benda";
import {
  ACCESSORIES,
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

type Tab = "benda" | "ruangan" | "galeri" | "penghuni" | "tata";

const HAIR_COLORS = ["#1e1a1a", "#3b2a20", "#7a4b2a", "#c58b4a", "#8a8a96", "#6b35ff", "#e0567a"];
const HUE_TRACK = "linear-gradient(90deg, hsl(0 55% 56%), hsl(60 55% 56%), hsl(120 55% 56%), hsl(180 55% 56%), hsl(240 55% 56%), hsl(300 55% 56%), hsl(359 55% 56%))";

function Group({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <fieldset className="min-w-0">
      <legend className="text-[12px] font-semibold uppercase tracking-[0.12em] text-faint">{label}</legend>
      {hint && <p className="mt-0.5 text-[12px] text-muted">{hint}</p>}
      <div className="mt-2 flex flex-wrap gap-2">{children}</div>
    </fieldset>
  );
}

function Opt({ on, onClick, children, label, className, disabled }: { on: boolean; onClick: () => void; children: ReactNode; label?: string; className?: string; disabled?: boolean }) {
  return (
    <button type="button" aria-pressed={on} aria-label={label} title={label} disabled={disabled} onClick={onClick} className={cn("relative inline-flex min-h-9 items-center gap-1.5 rounded-full border px-3 text-[13px] font-medium transition-colors disabled:opacity-40", on ? "border-accent bg-tint text-accent-soft-fg" : "border-line bg-surface hover:border-line-strong", className)}>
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

function Slider({ label, value, min, max, step, onChange, track }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; track?: string }) {
  return (
    <label className="block">
      <span className="flex justify-between text-[12px] font-semibold uppercase tracking-[0.12em] text-faint">
        {label} <span className="tabular normal-case tracking-normal text-muted">{step < 1 ? `${Math.round(value * 100)}%` : value}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={label} className="mt-2 h-2 w-full cursor-pointer appearance-none rounded-full bg-sunken accent-[var(--accent)]" style={track ? { background: track } : undefined} />
    </label>
  );
}

/** Ikon kecil benda untuk kisi katalog. */
function Ikon({ id, hue }: { id: string; hue: number }) {
  const def = bendaById(id);
  if (!def) return null;
  const [w, h] = def.box;
  const pad = 12;
  const size = Math.max(w, h) + pad * 2;
  return (
    <svg viewBox={`${-size / 2} ${-h - pad - (size - h - pad * 2) / 2} ${size} ${size}`} className="h-12 w-12" aria-hidden>
      {def.gambar({ hue, varian: 0, teks: "", nyala: true })}
    </svg>
  );
}

let seq = 0;
const newId = () => `e${Date.now().toString(36)}${(seq++).toString(36)}`;

function BendaPanel({ ruang, elemen, pilih, onPilih, ubahElemen, hue }: { ruang: RoomId; elemen: Elemen[]; pilih: string | null; onPilih: (id: string | null) => void; ubahElemen: (fn: (l: Elemen[]) => Elemen[]) => void; hue: number }) {
  const punya = useToko((s) => s.punya);
  const muat = useToko((s) => s.muat);
  const siap = useToko((s) => s.siap);
  const toast = useUI((s) => s.toast);
  useEffect(() => {
    if (!siap) void muat();
  }, [siap, muat]);
  const sel = elemen.find((e) => e.id === pilih && e.ruang === ruang);
  const def = sel ? bendaById(sel.benda) : undefined;
  const set = (patch: Partial<Elemen>) => sel && ubahElemen((l) => l.map((e) => (e.id === sel.id ? { ...e, ...patch } : e)));
  const di = elemen.filter((e) => e.ruang === ruang);

  const tambah = (id: string) => {
    if (di.length >= 24) return toast({ title: "Ruangan ini sudah penuh", body: "Maksimal 24 benda per ruangan." });
    const d = bendaById(id)!;
    const e: Elemen = { id: newId(), ruang: ruang as RuangId, benda: id, x: 500, y: d.kelompok === "dinding" ? 300 : d.id === "lampu-gantung" || d.id === "benda-bola-disko" ? 140 : d.id === "untaian" ? 130 : 560, s: 1, flip: false, hue, varian: 0, lapis: d.lapis, ...(d.teks ? { teks: "" } : {}) };
    ubahElemen((l) => [...l, e]);
    onPilih(e.id);
  };

  return (
    <div className="grid gap-5 sm:col-span-2 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <div>
        <p className="flex items-center gap-1.5 text-[12px] text-muted"><MousePointer2 className="h-3.5 w-3.5" /> Seret benda di ruangan untuk memindahkannya. Klik untuk mengatur.</p>
        {(["perabot", "tanaman", "lampu", "dinding", "hewan", "langka"] as const).map((k) => (
          <div key={k} className="mt-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">{k === "langka" ? "Langka (dari Toko)" : k}</p>
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {BENDA.filter((b) => b.kelompok === k).map((b) => {
                const toko = isTokoBenda(b.id);
                const owned = !toko || punya(b.id);
                const barang = barangById(b.id);
                return (
                  <button
                    key={b.id}
                    type="button"
                    onClick={() => (owned ? tambah(b.id) : undefined)}
                    title={owned ? `Tambah ${b.label}` : `${b.label}: dapatkan di Toko`}
                    aria-label={owned ? `Tambah ${b.label}` : `${b.label} terkunci`}
                    className={cn("relative flex w-[76px] flex-col items-center rounded-lg border p-1.5 text-[11px] font-medium transition-colors", owned ? "border-line bg-surface hover:border-accent" : "border-dashed border-line opacity-60")}
                    style={barang ? { boxShadow: `inset 0 -16px 24px -18px ${KELANGKAAN[barang.kelangkaan].warna}` } : undefined}
                  >
                    <Ikon id={b.id} hue={barang?.hue ?? hue} />
                    <span className="line-clamp-1">{b.label}</span>
                    {!owned && <Lock className="absolute right-1 top-1 h-3 w-3 text-faint" />}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
        <Link href="/toko" className="mt-3 inline-block text-[12px] font-semibold text-accent hover:underline">Lihat benda langka di Toko →</Link>
      </div>
      <div className="rounded-lg border border-line bg-bg p-4">
        {sel && def ? (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <Ikon id={sel.benda} hue={sel.hue} />
              <div className="min-w-0 flex-1">
                <p className="font-semibold">{def.label}</p>
                <p className="text-[12px] text-muted">x {Math.round(sel.x)} · y {Math.round(sel.y)}</p>
              </div>
            </div>
            <Slider label="Ukuran" value={sel.s} min={0.3} max={2.5} step={0.05} onChange={(s) => set({ s })} />
            {def.warna && <Slider label="Warna" value={sel.hue} min={0} max={360} step={1} onChange={(hue) => set({ hue })} track={HUE_TRACK} />}
            {def.varian && (
              <Group label="Varian">
                {def.varian.map((v, i) => <Opt key={v} on={sel.varian === i} onClick={() => set({ varian: i })}>{v}</Opt>)}
              </Group>
            )}
            {def.teks && (
              <label className="block">
                <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-faint">Tulisan</span>
                <input value={sel.teks ?? ""} maxLength={22} onChange={(e) => set({ teks: e.target.value })} placeholder="mis. buka komisi" className="mt-1.5 h-10 w-full rounded-sm border border-line bg-surface px-3 text-[14px] outline-none focus:border-accent" />
              </label>
            )}
            <div className="flex flex-wrap gap-1.5">
              <Opt on={sel.flip} onClick={() => set({ flip: !sel.flip })}><FlipHorizontal2 className="h-3.5 w-3.5" /> Balik</Opt>
              <Opt on={sel.lapis === "depan"} onClick={() => set({ lapis: sel.lapis === "depan" ? "belakang" : "depan" })}><Layers className="h-3.5 w-3.5" /> {sel.lapis === "depan" ? "Di depan perabot" : "Di belakang perabot"}</Opt>
              <Opt on={false} onClick={() => { const e = { ...sel, id: newId(), x: sel.x + 40 }; ubahElemen((l) => [...l, e]); onPilih(e.id); }}><Copy className="h-3.5 w-3.5" /> Gandakan</Opt>
              <Opt on={false} onClick={() => { ubahElemen((l) => l.filter((e) => e.id !== sel.id)); onPilih(null); }} className="text-danger"><Trash2 className="h-3.5 w-3.5" /> Hapus</Opt>
            </div>
          </div>
        ) : (
          <p className="text-[13px] text-muted">Pilih benda di ruangan, atau tambahkan dari katalog. Setiap benda bisa diperbesar, diwarnai, dibalik, dan dipindah ke depan atau belakang perabot.</p>
        )}
      </div>
    </div>
  );
}

/** Panel dekorasi di bawah panggung: setiap perubahan langsung terlihat di ruangan dan tersimpan otomatis. */
export function Dekorasi({
  cfg,
  pool,
  onRoom,
  onChange,
  ruang,
  elemen,
  pilih,
  onPilih,
  onTataBenda,
  ubahElemen,
  hue,
}: {
  cfg: RumahConfig;
  pool: GalleryItem[];
  onRoom: (r: RoomId) => void;
  onChange: (patch: RumahDoc | null) => void;
  ruang: RoomId;
  elemen: Elemen[];
  pilih: string | null;
  onPilih: (id: string | null) => void;
  onTataBenda: (on: boolean) => void;
  ubahElemen: (fn: (l: Elemen[]) => Elemen[]) => void;
  hue: number;
}) {
  const [tab, setTab] = useState<Tab>("benda");
  const toast = useUI((s) => s.toast);
  const set = (patch: RumahDoc) => onChange(patch);
  const p = cfg.penghuni;
  const setP = (patch: Partial<RumahConfig["penghuni"]>) => set({ penghuni: { ...p, ...patch } });
  useEffect(() => {
    onTataBenda(tab === "benda");
  }, [tab, onTataBenda]);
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
    <div className="mt-3 rounded-xl border border-line bg-surface p-4 text-ink sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Segmented
          size="sm"
          label="Bagian dekorasi"
          value={tab}
          onChange={(t) => {
            setTab(t);
            if (t === "galeri") onRoom("galeri");
            if (t === "penghuni") onRoom("studio");
          }}
          options={[
            { value: "benda", label: "Benda" },
            { value: "ruangan", label: "Ruangan" },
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
            onChange(null);
            onPilih(null);
            toast({ title: "Rumah kembali ke tatanan bawaan" });
          }}
        >
          Kembalikan bawaan
        </Button>
      </div>

      <div className="mt-5 grid gap-5 sm:grid-cols-2">
        {tab === "benda" && <BendaPanel ruang={ruang} elemen={elemen} pilih={pilih} onPilih={onPilih} ubahElemen={ubahElemen} hue={hue} />}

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
            <Group label="Meja kerja">
              {(Object.keys(DESK_LABEL) as DeskKind[]).map((d) => <Opt key={d} on={cfg.meja === d} onClick={() => set({ meja: d })}>{DESK_LABEL[d]}</Opt>)}
            </Group>
            <label className="block">
              <span className="text-[12px] font-semibold uppercase tracking-[0.12em] text-faint">Tulisan bawaan papan neon</span>
              <input value={cfg.motto} maxLength={22} onChange={(e) => set({ motto: e.target.value })} placeholder="mis. buka komisi" className="mt-2 h-11 w-full max-w-sm rounded-sm border border-line bg-bg px-3 text-[14px] outline-none focus:border-accent" />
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
                <p className="mt-2 text-[13px] text-muted">Belum ada yang bisa digantung. Unggah karya di <a href="/buat" className="font-semibold text-accent">Buat</a> atau simpan karya ke Rak.</p>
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
            <Slider label="Warna baju" value={p.baju} min={0} max={359} step={1} onChange={(baju) => setP({ baju })} track={HUE_TRACK} />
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
            <ul className="mt-2 max-w-md divide-y divide-line rounded-md border border-line">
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
                      <button type="button" onClick={() => toggleRoom(id)} className="rounded-full px-2.5 py-1 text-[12px] font-semibold text-accent hover:bg-tint">{shown ? "Sembunyikan" : "Tampilkan"}</button>
                    )}
                  </li>
                );
              })}
            </ul>
            <p className="mt-2 text-[12px] text-faint">Studio selalu ada: di sanalah pengunjung melihatmu bekerja.</p>
          </div>
        )}
      </div>
      <p className="mt-5 text-[11px] text-faint">Tersimpan otomatis dan terlihat sama oleh semua pengunjung rumahmu.</p>
    </div>
  );
}
