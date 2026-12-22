"use client";

import Link from "next/link";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, Check, Lock, Paintbrush, Plus, Redo2, Search, Store, Trash2, Undo2, X } from "lucide-react";
import { KaryaArt } from "@/components/art/KaryaArt";
import { Avatar } from "@/components/ui/primitives";
import { Button } from "@/components/ui/Button";
import { AkunEditor } from "@/features/profil/AkunEditor";
import { SocialLinksEditor, useCreatorLinks } from "@/features/profil/SocialLinks";
import { barangById, KATALOG, KELANGKAAN } from "@/features/toko/katalog";
import { BENTUK, Bentuk, PratinjauBarang, Stiker } from "@/features/toko/Seni";
import { useToko } from "@/features/toko/store";
import { creators, getCreator } from "@/lib/data/creators";
import { karya as katalogKarya } from "@/lib/data/karya";
import { cn } from "@/lib/utils";
import { firstFree, readingOrder } from "./grid";
import { buatBlok, isiBawaan, PRESETS, temaDari } from "./presets";
import { MotifProyek } from "./MotifProyek";
import { useTata } from "./store";
import { AMBIEN, ANIMASI, BAHAN, EFEK_NAMA, FONTS, JENIS, KARTU, MOTIF, POLA, type Blok, type FontId, type IsiMap, type ItemProyek, type Jenis, type MotifId, type KartuId, type ProfilDoc, type Tema } from "./types";

/**
 * Mode Tata: bilah alat di bawah layar dan panel di kanan (lembar di HP).
 * Semua perubahan langsung tampil di papan dan tersimpan otomatis.
 */

type Panel = { jenis: "tambah" } | { jenis: "gaya" } | { jenis: "blok"; id: string } | null;

// ── bahan formulir ──────────────────────────────────────────────────

function Label({ children }: { children: ReactNode }) {
  return <span className="text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">{children}</span>;
}

function Bagian({ judul, children }: { judul: string; children: ReactNode }) {
  return (
    <section className="border-t border-line pt-4 first:border-0 first:pt-0">
      <p className="text-[13px] font-semibold text-ink">{judul}</p>
      <div className="mt-3 space-y-3">{children}</div>
    </section>
  );
}

function Pil<T extends string>({ value, options, onChange, label }: { value: T; options: Record<T, string> | [T, string][]; onChange: (v: T) => void; label: string }) {
  const list = Array.isArray(options) ? options : (Object.entries(options) as [T, string][]);
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {list.map(([k, l]) => (
        <button key={k} type="button" aria-pressed={value === k} onClick={() => onChange(k)} className={cn("h-8 rounded-full border px-3 text-[12px] font-semibold transition-colors", value === k ? "border-accent bg-tint text-accent-soft-fg" : "border-line hover:border-line-strong")}>
          {l}
        </button>
      ))}
    </div>
  );
}

function Warna({ label, value, onChange, kosong }: { label: string; value: string | null | undefined; onChange: (v: string | null) => void; kosong?: string }) {
  return (
    <label className="flex items-center gap-3">
      <span className="relative h-9 w-9 shrink-0 overflow-hidden rounded-full border border-line" style={{ background: value ?? "repeating-conic-gradient(#ccc 0 25%, #fff 0 50%) 50% / 10px 10px" }}>
        <input type="color" value={value ?? "#888888"} onChange={(e) => onChange(e.target.value)} aria-label={label} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" />
      </span>
      <span className="min-w-0 flex-1 text-[13px] font-medium">{label}</span>
      <span className="tabular text-[12px] text-faint">{value ?? kosong ?? "-"}</span>
      {kosong && value && <button type="button" onClick={() => onChange(null)} className="text-[12px] font-semibold text-accent">Ikut tema</button>}
    </label>
  );
}

function Geser({ label, value, min, max, step = 1, onChange, satuan = "" }: { label: string; value: number; min: number; max: number; step?: number; onChange: (v: number) => void; satuan?: string }) {
  return (
    <label className="block">
      <span className="flex justify-between"><Label>{label}</Label><span className="tabular text-[12px] text-muted">{step < 1 ? `${Math.round(value * 100)}%` : `${value}${satuan}`}</span></span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={label} className="mt-1.5 w-full accent-[var(--accent)]" />
    </label>
  );
}

function Isian({ label, value, onChange, max, multi, placeholder }: { label: string; value: string; onChange: (v: string) => void; max: number; multi?: boolean; placeholder?: string }) {
  const cls = "mt-1.5 w-full rounded-md border border-line bg-bg px-3 text-[14px] outline-none focus:border-accent";
  return (
    <label className="block">
      <span className="flex justify-between"><Label>{label}</Label><span className="tabular text-[11px] text-faint">{value.length}/{max}</span></span>
      {multi ? <textarea value={value} maxLength={max} rows={4} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={cn(cls, "resize-y py-2")} /> : <input value={value} maxLength={max} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} className={cn(cls, "h-10")} />}
    </label>
  );
}

/** Daftar kata pendek: satu baris per isi, Enter menambah. */
function Butir({ label, items, maks, panjang, contoh, onChange }: { label: string; items: string[]; maks: number; panjang: number; contoh: string; onChange: (v: string[]) => void }) {
  const [v, setV] = useState("");
  const tambah = () => {
    // tempel "Figma, Blender, Procreate" sekaligus
    const baru = v.split(",").map((x) => x.trim().slice(0, panjang)).filter((x) => x && !items.includes(x));
    if (baru.length) onChange([...items, ...baru].slice(0, maks));
    setV("");
  };
  return (
    <div>
      <span className="flex justify-between"><Label>{label}</Label><span className="tabular text-[11px] text-faint">{items.length}/{maks}</span></span>
      {items.length > 0 && (
        <ul className="mt-1.5 flex flex-wrap gap-1.5">
          {items.map((x) => <li key={x} className="inline-flex items-center gap-1 rounded-full bg-tint py-1 pl-3 pr-1.5 text-[12px] font-semibold text-accent-soft-fg">{x}<button type="button" aria-label={`Hapus ${x}`} onClick={() => onChange(items.filter((y) => y !== x))} className="rounded-full p-0.5 hover:bg-surface"><X className="h-3 w-3" /></button></li>)}
        </ul>
      )}
      {items.length < maks && (
        <div className="mt-1.5 flex gap-1.5">
          <input value={v} onChange={(e) => setV(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); tambah(); } }} placeholder={contoh} aria-label={`Tambah: ${label}`} className="h-9 min-w-0 flex-1 rounded-md border border-line bg-bg px-2.5 text-[13px] outline-none focus:border-accent" />
          <button type="button" onClick={tambah} aria-label="Tambahkan" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-line hover:border-accent"><Plus className="h-4 w-4" /></button>
        </div>
      )}
    </div>
  );
}

/** Pemilih karya dari katalog (karya siapa saja). */
function PilihKarya({ ids, max, onChange }: { ids: string[]; max: number; onChange: (ids: string[]) => void }) {
  const [q, setQ] = useState("");
  const hasil = useMemo(() => {
    const t = q.trim().toLowerCase();
    return katalogKarya.filter((k) => !t || `${k.title} ${getCreator(k.owner).name} ${k.tags.join(" ")}`.toLowerCase().includes(t)).slice(0, 40);
  }, [q]);
  return (
    <div>
      {ids.length > 0 && (
        <ol className="mb-3 space-y-1.5">
          {ids.map((id, i) => {
            const k = katalogKarya.find((x) => x.id === id);
            if (!k) return null;
            return (
              <li key={id} className="flex items-center gap-2 rounded-md bg-sunken p-1.5">
                <span className="tabular w-5 text-center text-[12px] text-faint">{i + 1}</span>
                <KaryaArt karya={k} ratio={1} fit="cover" sizes="32px" className="h-8 w-8 rounded" grain={false} />
                <span className="min-w-0 flex-1 truncate text-[13px] font-medium">{k.title}</span>
                <button type="button" aria-label="Naikkan" disabled={i === 0} onClick={() => { const n = [...ids]; [n[i - 1], n[i]] = [n[i], n[i - 1]]; onChange(n); }} className="rounded p-1 disabled:opacity-30"><ArrowUp className="h-3.5 w-3.5" /></button>
                <button type="button" aria-label={`Lepas ${k.title}`} onClick={() => onChange(ids.filter((x) => x !== id))} className="rounded p-1 text-faint hover:text-danger"><X className="h-3.5 w-3.5" /></button>
              </li>
            );
          })}
        </ol>
      )}
      <label className="flex h-9 items-center gap-2 rounded-full border border-line bg-bg px-3">
        <Search className="h-3.5 w-3.5 text-faint" />
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Cari karya atau kreator…" aria-label="Cari karya" className="min-w-0 flex-1 bg-transparent text-[13px] outline-none" />
      </label>
      <p className="mt-1 text-[11px] text-faint">{ids.length}/{max} dipilih</p>
      <div className="mt-2 grid max-h-56 grid-cols-4 gap-1.5 overflow-y-auto">
        {hasil.map((k) => {
          const on = ids.includes(k.id);
          return (
            <button key={k.id} type="button" aria-pressed={on} title={`${k.title} · ${getCreator(k.owner).name}`} disabled={!on && ids.length >= max} onClick={() => onChange(on ? ids.filter((x) => x !== k.id) : [...ids, k.id])} className={cn("relative aspect-square overflow-hidden rounded-md ring-2 transition disabled:opacity-40", on ? "ring-accent" : "ring-transparent")}>
              <KaryaArt karya={k} ratio={1} fit="cover" sizes="80px" className="h-full w-full" grain={false} />
              {on && <Check className="absolute right-1 top-1 h-4 w-4 rounded-full bg-accent p-0.5 text-on-accent" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ── panel blok ──────────────────────────────────────────────────────

function IsiEditor({ b, set, handle }: { b: Blok; set: (isi: Partial<IsiMap[Jenis]>) => void; handle: string }) {
  const milik = useToko((s) => s.milik);
  const [tautan, setTautan] = useState(false);
  const socials = useCreatorLinks(handle, getCreator(handle).links);
  switch (b.jenis) {
    case "identitas":
      return (
        <>
          <Label>Susunan</Label>
          <Pil label="Susunan identitas" value={b.isi.varian} options={{ poster: "Poster", tengah: "Tengah", ringkas: "Ringkas" }} onChange={(varian) => set({ varian })} />
          <Isian label="Kalimat pembuka (kosong = bio)" value={b.isi.tagline ?? ""} max={160} onChange={(tagline) => set({ tagline })} />
          <div className="border-t border-line pt-3"><AkunEditor /></div>
        </>
      );
    case "kartunama":
      return (
        <>
          <Isian label="Peran" value={b.isi.peran} max={60} placeholder="Ilustrator buku anak" onChange={(peran) => set({ peran })} />
          <Label>Bahan kartu</Label>
          <Pil label="Bahan kartu" value={b.isi.bahan} options={BAHAN} onChange={(bahan) => set({ bahan })} />
          <Butir label="Yang kamu kerjakan (sisi belakang)" items={b.isi.keahlian} maks={5} panjang={28} contoh="Sampul buku" onChange={(keahlian) => set({ keahlian })} />
          <Isian label="Catatan sisi belakang" value={b.isi.catatan} max={120} onChange={(catatan) => set({ catatan })} />
          <p className="text-[12px] text-muted">Pola segel dihitung dari @-mu. Tidak ada dua yang sama.</p>
        </>
      );
    case "proyek": {
      const items = b.isi.items;
      const ubah = (i: number, p: Partial<ItemProyek>) => set({ items: items.map((x, j) => (j === i ? { ...x, ...p } : x)) });
      return (
        <>
          <Pil label="Tampilan proyek" value={b.isi.tampilan} options={{ panggung: "Panggung", daftar: "Daftar" }} onChange={(tampilan) => set({ tampilan })} />
          {items.map((p, i) => (
            <details key={i} open={!p.judul} className="rounded-md bg-sunken p-2.5">
              <summary className="cursor-pointer text-[13px] font-semibold">{p.judul || "Proyek baru"}</summary>
              <div className="mt-3 space-y-3">
                <Isian label="Judul" value={p.judul} max={60} onChange={(judul) => ubah(i, { judul })} />
                <Isian label="Satu kalimat: apa dan untuk siapa" value={p.ringkas} max={180} multi onChange={(ringkas) => ubah(i, { ringkas })} />
                <Isian label="Peranmu" value={p.peran} max={48} onChange={(peran) => ubah(i, { peran })} />
                <Isian label="Tahun" value={p.tahun} max={16} onChange={(tahun) => ubah(i, { tahun })} />
                <Butir label="Alat" items={p.alat} maks={6} panjang={24} contoh="Procreate" onChange={(alat) => ubah(i, { alat })} />
                <Isian label="Tautan" value={p.url} max={500} placeholder="https://…" onChange={(url) => ubah(i, { url })} />
                <Label>Sampul</Label>
                <div className="grid grid-cols-4 gap-1.5">
                  {(Object.keys(MOTIF) as MotifId[]).map((m) => (
                    <button key={m} type="button" aria-pressed={p.motif === m} aria-label={`Sampul ${MOTIF[m]}`} title={MOTIF[m]} onClick={() => ubah(i, { motif: m })} className={cn("aspect-[4/3] overflow-hidden rounded-md ring-2", p.motif === m ? "ring-accent" : "ring-transparent")}><MotifProyek motif={m} warna={p.warna} /></button>
                  ))}
                </div>
                <Warna label="Warna sampul" value={p.warna} onChange={(v) => v && ubah(i, { warna: v })} />
                <div className="flex justify-between text-[12px] font-semibold">
                  <button type="button" disabled={i === 0} onClick={() => set({ items: items.map((x, j) => (j === i - 1 ? items[i] : j === i ? items[i - 1] : x)) })} className="text-muted disabled:opacity-30">Naikkan</button>
                  <button type="button" onClick={() => set({ items: items.filter((_, j) => j !== i) })} className="text-danger">Hapus proyek</button>
                </div>
              </div>
            </details>
          ))}
          {items.length < 8 && <Button size="sm" variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => set({ items: [...items, { judul: "", ringkas: "", peran: "", tahun: String(new Date().getFullYear()), alat: [], url: "", warna: "#5b3df5", motif: "graf" }] })}>Tambah proyek</Button>}
        </>
      );
    }
    case "buka":
      return (
        <>
          <Label>Keadaan</Label>
          <Pil label="Keadaan" value={b.isi.status} options={{ terbuka: "Terbuka", selektif: "Pilih-pilih", penuh: "Penuh" }} onChange={(status) => set({ status })} />
          <Butir label="Terbuka untuk" items={b.isi.untuk} maks={5} panjang={40} contoh="Komisi ilustrasi" onChange={(untuk) => set({ untuk })} />
          <Isian label="Catatan" value={b.isi.catatan} max={160} multi onChange={(catatan) => set({ catatan })} />
          <Isian label="Tautan untuk menghubungimu" value={b.isi.url} max={500} placeholder="https://…" onChange={(url) => set({ url })} />
          <Isian label="Tulisan tombol" value={b.isi.ajakan} max={28} placeholder="Hubungi" onChange={(ajakan) => set({ ajakan })} />
        </>
      );
    case "angka": {
      const items = b.isi.items;
      return (
        <>
          {items.map((it, i) => (
            <div key={i} className="flex gap-1.5">
              <input value={it.nilai} maxLength={14} onChange={(e) => set({ items: items.map((x, j) => (j === i ? { ...x, nilai: e.target.value } : x)) })} aria-label="Angka" placeholder="120" className="h-9 w-20 rounded border border-line bg-bg px-2 text-[13px]" />
              <input value={it.label} maxLength={80} onChange={(e) => set({ items: items.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)) })} aria-label="Cerita di baliknya" placeholder="halaman komik selesai" className="h-9 min-w-0 flex-1 rounded border border-line bg-bg px-2 text-[13px]" />
              <button type="button" aria-label="Hapus angka" onClick={() => set({ items: items.filter((_, j) => j !== i) })} className="px-1 text-faint hover:text-danger"><X className="h-4 w-4" /></button>
            </div>
          ))}
          {items.length < 6 && <Button size="sm" variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => set({ items: [...items, { nilai: "", label: "" }] })}>Tambah angka</Button>}
        </>
      );
    }
    case "alat":
      return (
        <>
          <Pil label="Tampilan alat" value={b.isi.tampilan} options={{ pita: "Pita berjalan", awan: "Diam" }} onChange={(tampilan) => set({ tampilan })} />
          <Butir label="Alat" items={b.isi.items} maks={30} panjang={24} contoh="Blender" onChange={(items) => set({ items })} />
        </>
      );
    case "tanya": {
      const items = b.isi.items;
      return (
        <>
          {items.map((it, i) => (
            <div key={i} className="space-y-1.5 rounded-md bg-sunken p-2">
              <input value={it.t} maxLength={90} onChange={(e) => set({ items: items.map((x, j) => (j === i ? { ...x, t: e.target.value } : x)) })} aria-label="Pertanyaan" placeholder="Pertanyaan" className="h-9 w-full rounded border border-line bg-bg px-2 text-[13px] font-semibold" />
              <textarea value={it.j} maxLength={280} rows={3} onChange={(e) => set({ items: items.map((x, j) => (j === i ? { ...x, j: e.target.value } : x)) })} aria-label="Jawaban" placeholder="Jawabanmu" className="w-full resize-y rounded border border-line bg-bg px-2 py-1.5 text-[13px]" />
              <button type="button" onClick={() => set({ items: items.filter((_, j) => j !== i) })} className="text-[12px] font-semibold text-danger">Hapus</button>
            </div>
          ))}
          {items.length < 8 && (
            <>
              <Label>Pilih pertanyaan</Label>
              <div className="flex flex-wrap gap-1.5">
                {["Mulai berkarya sejak kapan?", "Apa yang sedang membuatmu penasaran?", "Karya mana yang paling susah dilepas?", "Nasihat yang kamu pakai sampai sekarang?", "Kalau diajak kolaborasi, mulai dari mana?"].filter((t) => !items.some((x) => x.t === t)).map((t) => (
                  <button key={t} type="button" onClick={() => set({ items: [...items, { t, j: "" }] })} className="rounded-full border border-line px-3 py-1.5 text-left text-[12px] font-semibold hover:border-accent">{t}</button>
                ))}
                <button type="button" onClick={() => set({ items: [...items, { t: "", j: "" }] })} className="rounded-full border border-dashed border-line-strong px-3 py-1.5 text-[12px] font-semibold">Tulis sendiri</button>
              </div>
            </>
          )}
        </>
      );
    }
    case "waktu":
      return (
        <>
          <Isian label="Kota (kosong = kota di data dirimu)" value={b.isi.kota} max={40} onChange={(kota) => set({ kota })} />
          <Label>Zona waktu</Label>
          <Pil label="Zona waktu" value={b.isi.zona} options={{ wib: "WIB", wita: "WITA", wit: "WIT" }} onChange={(zona) => set({ zona })} />
          <Isian label="Kebiasaanmu" value={b.isi.catatan} max={80} placeholder="Biasanya membalas malam hari." onChange={(catatan) => set({ catatan })} />
        </>
      );
    case "tautan":
      return (
        <>
          <Label>Tampilan</Label>
          <Pil label="Tampilan tautan" value={b.isi.tampilan} options={{ ubin: "Kartu", ikon: "Ikon bulat", daftar: "Daftar" }} onChange={(tampilan) => set({ tampilan })} />
          {b.isi.tampilan === "ubin" && <p className="text-[12px] text-muted">Kartu selalu mengisi blok tepat. Perbesar bloknya untuk menampilkan daftar lagu, video, dan foto.</p>}
          <label className="flex items-center gap-2 text-[13px]"><input type="checkbox" checked={b.isi.halaman} onChange={(e) => set({ halaman: e.target.checked })} /> Sertakan isi halaman tautan utama</label>
          <Button size="sm" variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => setTautan(true)}>Atur platform ({socials.length})</Button>
          <SocialLinksEditor key={String(tautan)} open={tautan} onClose={() => setTautan(false)} current={socials} />
        </>
      );
    case "rumah":
      return <p className="text-[13px] text-muted">Tekan tombol Dekorasi di dalam rumah untuk menata benda per ruangan: pindah, warnai, perbesar, balik, dan tambah benda langka dari Toko.</p>;
    case "karya":
      return (
        <>
          <Label>Sumber</Label>
          <Pil label="Sumber karya" value={b.isi.sumber} options={{ semua: "Semua karyaku", pilihan: "Pilihan", jejak: "Jejak (proses)" }} onChange={(sumber) => set({ sumber })} />
          <Label>Tampilan</Label>
          <Pil label="Tampilan karya" value={b.isi.tampilan} options={{ masonry: "Masonry", kisi: "Kisi persegi", pita: "Pita geser" }} onChange={(tampilan) => set({ tampilan })} />
          {b.isi.tampilan !== "pita" && <Geser label="Kolom" value={b.isi.kolom} min={1} max={5} onChange={(kolom) => set({ kolom })} />}
          {b.isi.sumber === "pilihan" && <PilihKarya ids={b.isi.ids} max={24} onChange={(ids) => set({ ids })} />}
        </>
      );
    case "favorit":
      return (
        <>
          <Geser label="Jumlah" value={b.isi.jumlah} min={3} max={8} onChange={(jumlah) => set({ jumlah, ids: b.isi.ids.slice(0, jumlah) })} />
          <PilihKarya ids={b.isi.ids} max={b.isi.jumlah} onChange={(ids) => set({ ids })} />
        </>
      );
    case "pengaruh": {
      const items = b.isi.items;
      return (
        <>
          {items.map((it, i) => (
            <div key={it.handle} className="rounded-md bg-sunken p-2">
              <div className="flex items-center gap-2">
                <Avatar handle={it.handle} size={26} />
                <span className="flex-1 text-[13px] font-semibold">{getCreator(it.handle).name}</span>
                <button type="button" aria-label="Lepas" onClick={() => set({ items: items.filter((_, j) => j !== i) })} className="text-faint hover:text-danger"><X className="h-4 w-4" /></button>
              </div>
              <input value={it.catatan} maxLength={100} onChange={(e) => set({ items: items.map((x, j) => (j === i ? { ...x, catatan: e.target.value } : x)) })} placeholder="Apa yang kamu pelajari darinya?" className="mt-1.5 h-9 w-full rounded border border-line bg-bg px-2 text-[13px] outline-none focus:border-accent" />
            </div>
          ))}
          {items.length < 8 && (
            <select value="" onChange={(e) => e.target.value && set({ items: [...items, { handle: e.target.value, catatan: "" }] })} aria-label="Tambah kreator" className="h-10 w-full rounded-md border border-line bg-bg px-2 text-[13px]">
              <option value="">+ Tambah kreator…</option>
              {creators.filter((c) => c.handle !== handle && !items.some((x) => x.handle === c.handle) && c.handle !== "zavora.demo").map((c) => <option key={c.handle} value={c.handle}>{c.name} (@{c.handle})</option>)}
            </select>
          )}
        </>
      );
    }
    case "kurasi":
      return (
        <>
          <Isian label="Judul kurasi" value={b.isi.judul} max={60} onChange={(judul) => set({ judul })} />
          <Isian label="Deskripsi" value={b.isi.deskripsi} max={200} multi onChange={(deskripsi) => set({ deskripsi })} />
          <PilihKarya ids={b.isi.ids} max={24} onChange={(ids) => set({ ids })} />
        </>
      );
    case "teks":
      return (
        <>
          <Isian label="Isi" value={b.isi.isi} max={1200} multi onChange={(isi) => set({ isi })} />
          <Label>Ukuran</Label>
          <Pil label="Ukuran teks" value={b.isi.ukuran} options={{ kecil: "Kecil", sedang: "Sedang", besar: "Besar", raksasa: "Raksasa" }} onChange={(ukuran) => set({ ukuran })} />
          <Label>Gaya</Label>
          <Pil label="Gaya teks" value={b.isi.gaya} options={{ biasa: "Biasa", kutipan: "Kutipan", manifesto: "Manifesto" }} onChange={(gaya) => set({ gaya })} />
        </>
      );
    case "sedang":
      return (
        <>
          {(["mengerjakan", "mendengarkan", "membaca", "belajar"] as const).map((k) => <Isian key={k} label={k} value={b.isi[k]} max={80} onChange={(v) => set({ [k]: v })} />)}
        </>
      );
    case "perjalanan": {
      const items = b.isi.items;
      return (
        <>
          {items.map((it, i) => (
            <div key={i} className="flex gap-1.5">
              <input value={it.tahun} maxLength={12} onChange={(e) => set({ items: items.map((x, j) => (j === i ? { ...x, tahun: e.target.value } : x)) })} aria-label="Tahun" className="h-9 w-20 rounded border border-line bg-bg px-2 text-[13px]" />
              <input value={it.teks} maxLength={140} onChange={(e) => set({ items: items.map((x, j) => (j === i ? { ...x, teks: e.target.value } : x)) })} aria-label="Tonggak" className="h-9 min-w-0 flex-1 rounded border border-line bg-bg px-2 text-[13px]" />
              <button type="button" aria-label="Hapus tonggak" onClick={() => set({ items: items.filter((_, j) => j !== i) })} className="px-1 text-faint hover:text-danger"><X className="h-4 w-4" /></button>
            </div>
          ))}
          {items.length < 12 && <Button size="sm" variant="secondary" icon={<Plus className="h-4 w-4" />} onClick={() => set({ items: [...items, { tahun: String(new Date().getFullYear()), teks: "" }] })}>Tambah tonggak</Button>}
        </>
      );
    }
    case "etalase": {
      const owned = milik.map((m) => barangById(m.id)).filter((x): x is NonNullable<typeof x> => !!x);
      if (!owned.length) return <p className="text-[13px] text-muted">Koleksimu masih kosong. <Link href="/toko" className="font-semibold text-accent">Kunjungi Toko →</Link></p>;
      return (
        <div className="grid grid-cols-3 gap-2">
          {owned.map((it) => {
            const on = b.isi.ids.includes(it.id);
            return (
              <button key={it.id} type="button" aria-pressed={on} onClick={() => set({ ids: on ? b.isi.ids.filter((x) => x !== it.id) : [...b.isi.ids, it.id].slice(0, 8) })} className={cn("flex flex-col items-center rounded-md border p-2 text-[11px] font-semibold", on ? "border-accent bg-tint" : "border-line")}>
                <PratinjauBarang barang={it} className="h-12 w-12" />
                <span className="mt-1 line-clamp-1">{it.nama}</span>
              </button>
            );
          })}
        </div>
      );
    }
    case "pemutar":
      return (
        <>
          <Isian label="Tautan lagu, album, playlist, atau video" value={b.isi.url} max={500} placeholder="https://open.spotify.com/album/…" onChange={(url) => set({ url })} />
          <p className="text-[12px] text-muted">Spotify, YouTube, SoundCloud, atau Apple Music. Kosong = pemutar pertama dari tautan profilmu.</p>
        </>
      );
    case "hiasan": {
      const stiker = milik.filter((m) => m.id.startsWith("stiker-"));
      return (
        <>
          <Label>Bentuk</Label>
          <div className="grid grid-cols-5 gap-1.5">
            {Object.entries(BENTUK).map(([id, v]) => (
              <button key={id} type="button" aria-pressed={b.isi.bentuk === id} title={v.label} onClick={() => set({ bentuk: id })} className={cn("aspect-square rounded-md border p-1.5", b.isi.bentuk === id ? "border-accent bg-tint" : "border-line")}>
                <Bentuk id={id} warna={b.isi.warna} className="h-full w-full" />
              </button>
            ))}
            {KATALOG.filter((x) => x.jenis === "stiker").map((x) => {
              const owned = stiker.some((m) => m.id === x.id);
              return (
                <button key={x.id} type="button" aria-pressed={b.isi.bentuk === x.id} disabled={!owned} title={owned ? x.nama : `${x.nama} (Toko)`} onClick={() => set({ bentuk: x.id })} className={cn("relative aspect-square rounded-md border p-1", b.isi.bentuk === x.id ? "border-accent bg-tint" : "border-line", !owned && "opacity-40")}>
                  <Stiker id={x.id} className="h-full w-full" />
                  {!owned && <Lock className="absolute right-0.5 top-0.5 h-3 w-3" />}
                </button>
              );
            })}
          </div>
          {!b.isi.bentuk.startsWith("stiker-") && <Warna label="Warna" value={b.isi.warna} onChange={(v) => v && set({ warna: v })} />}
          <Geser label="Putar" value={b.isi.putar} min={-180} max={180} onChange={(putar) => set({ putar })} satuan="°" />
          <Label>Gerak</Label>
          <Pil label="Gerak hiasan" value={b.isi.gerak} options={{ diam: "Diam", melayang: "Melayang", berputar: "Berputar", berdenyut: "Berdenyut" }} onChange={(gerak) => set({ gerak })} />
          <Isian label="Teks kecil" value={b.isi.teks} max={40} onChange={(teks) => set({ teks })} />
        </>
      );
    }
    default:
      return <p className="text-[13px] text-muted">Blok ini mengikuti datamu sendiri.</p>;
  }
}

function PanelBlok({ b, doc, ubah, onTutup, handle }: { b: Blok; doc: ProfilDoc; ubah: (fn: (d: ProfilDoc) => ProfilDoc, gabung?: boolean) => void; onTutup: () => void; handle: string }) {
  const setBlok = (patch: Partial<Blok>, gabung?: boolean) => ubah((d) => ({ ...d, blok: d.blok.map((x) => (x.id === b.id ? ({ ...x, ...patch } as Blok) : x)) }), gabung);
  const setIsi = (isi: Partial<IsiMap[Jenis]>) => ubah((d) => ({ ...d, blok: d.blok.map((x) => (x.id === b.id ? ({ ...x, isi: { ...x.isi, ...isi } } as Blok) : x)) }), true);
  const setGaya = (g: Partial<Blok["gaya"]>, gabung = true) => setBlok({ gaya: { ...b.gaya, ...g } }, gabung);
  const order = readingOrder(doc.blok);
  const i = order.findIndex((x) => x.id === b.id);
  // tukar posisi dengan blok sebelum/sesudahnya dalam urutan baca (berguna di HP)
  const tukar = (d: -1 | 1) => {
    const o = order[i + d];
    if (!o) return;
    ubah((doc2) => ({ ...doc2, blok: doc2.blok.map((x) => (x.id === b.id ? { ...x, x: o.x, y: o.y } : x.id === o.id ? { ...x, x: b.x, y: b.y } : x)) as Blok[] }));
  };
  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <p className="heading-3">{JENIS[b.jenis].label}</p>
        <div className="mr-9 flex gap-1">
          <button type="button" aria-label="Pindah ke atas" disabled={i <= 0} onClick={() => tukar(-1)} className="rounded-full p-1.5 hover:bg-sunken disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
          <button type="button" aria-label="Pindah ke bawah" disabled={i >= order.length - 1} onClick={() => tukar(1)} className="rounded-full p-1.5 hover:bg-sunken disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
          <button type="button" aria-label="Hapus blok" onClick={() => { ubah((d) => ({ ...d, blok: d.blok.filter((x) => x.id !== b.id) })); onTutup(); }} className="rounded-full p-1.5 text-danger hover:bg-sunken"><Trash2 className="h-4 w-4" /></button>
        </div>
      </div>
      <Bagian judul="Isi">
        <IsiEditor b={b} set={setIsi} handle={handle} />
      </Bagian>
      <Bagian judul="Tampilan blok">
        <Isian label="Judul blok (kosong = tanpa judul)" value={b.gaya.judul ?? ""} max={60} onChange={(judul) => setGaya({ judul })} />
        <Label>Kartu</Label>
        <Pil label="Gaya kartu blok" value={(b.gaya.kartu ?? "ikut") as KartuId | "ikut"} options={[["ikut", "Ikut tema"], ...(Object.entries(KARTU) as [KartuId, string][])]} onChange={(k) => setGaya({ kartu: k === "ikut" ? null : k }, false)} />
        <Warna label="Warna latar blok" value={b.gaya.latar} kosong="ikut tema" onChange={(latar) => setGaya({ latar })} />
        <Warna label="Warna teks blok" value={b.gaya.tinta} kosong="ikut tema" onChange={(tinta) => setGaya({ tinta })} />
        <Label>Rata</Label>
        <Pil label="Rata teks" value={b.gaya.rata ?? "kiri"} options={{ kiri: "Kiri", tengah: "Tengah" }} onChange={(rata) => setGaya({ rata }, false)} />
        <div className="grid grid-cols-2 gap-3">
          <Geser label="Lebar (kolom)" value={b.w} min={JENIS[b.jenis].min[0]} max={12} onChange={(w) => ubah((d) => ({ ...d, blok: d.blok.map((x) => (x.id === b.id ? { ...x, w, x: Math.min(x.x, 12 - w) } : x)) as Blok[] }), true)} />
          <Geser label="Tinggi (baris)" value={b.h} min={JENIS[b.jenis].min[1]} max={40} onChange={(h) => setBlok({ h }, true)} />
        </div>
      </Bagian>
    </div>
  );
}

// ── panel gaya ──────────────────────────────────────────────────────

function PanelGaya({ doc, ubah }: { doc: ProfilDoc; ubah: (fn: (d: ProfilDoc) => ProfilDoc, gabung?: boolean) => void }) {
  const t = doc.tema;
  const punya = useToko((s) => s.punya);
  const set = (patch: Partial<Tema>, gabung = true) => ubah((d) => ({ ...d, tema: { ...d.tema, ...patch } }), gabung);
  const fonts = Object.entries(FONTS).map(([k, v]) => [k, v.label]) as [FontId, string][];
  return (
    <div className="space-y-5">
      <Bagian judul="Gaya siap pakai">
        <div className="grid grid-cols-2 gap-2">
          {Object.entries(PRESETS).map(([id, p]) => (
            <button key={id} type="button" aria-pressed={t.preset === id} onClick={() => ubah((d) => ({ ...d, tema: temaDari(id, { bingkai: d.tema.bingkai, efekNama: d.tema.efekNama, lebar: d.tema.lebar }) }))} className={cn("overflow-hidden rounded-lg border-2 text-left transition-transform hover:-translate-y-0.5", t.preset === id ? "border-accent" : "border-line")}>
              <span className="flex h-14 items-end gap-1 p-2" style={{ background: p.warna.bg }}>
                <span className="h-8 flex-1 rounded" style={{ background: p.warna.surface, border: `1px solid ${p.warna.line}`, borderRadius: Math.min(p.radius, 10) }} />
                <span className="h-5 w-5 rounded-full" style={{ background: p.warna.accent }} />
              </span>
              <span className="block px-2 py-1.5 text-[12px] font-semibold" style={{ fontFamily: FONTS[p.huruf.judul].css }}>{p.label}</span>
            </button>
          ))}
        </div>
      </Bagian>
      <Bagian judul="Warna">
        {(["bg", "surface", "ink", "muted", "accent", "line"] as const).map((k) => (
          <Warna key={k} label={{ bg: "Latar halaman", surface: "Kartu", ink: "Teks", muted: "Teks lembut", accent: "Aksen", line: "Garis" }[k]} value={t.warna[k]} onChange={(v) => v && set({ warna: { ...t.warna, [k]: v }, preset: "kustom" })} />
        ))}
      </Bagian>
      <Bagian judul="Huruf">
        <label className="block"><Label>Judul</Label><select value={t.huruf.judul} onChange={(e) => set({ huruf: { ...t.huruf, judul: e.target.value as FontId } }, false)} className="mt-1.5 h-10 w-full rounded-md border border-line bg-bg px-2 text-[14px]">{fonts.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
        <label className="block"><Label>Isi</Label><select value={t.huruf.isi} onChange={(e) => set({ huruf: { ...t.huruf, isi: e.target.value as FontId } }, false)} className="mt-1.5 h-10 w-full rounded-md border border-line bg-bg px-2 text-[14px]">{fonts.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select></label>
      </Bagian>
      <Bagian judul="Bentuk">
        <Geser label="Sudut" value={t.radius} min={0} max={32} onChange={(radius) => set({ radius })} satuan="px" />
        <Label>Kartu</Label>
        <Pil label="Gaya kartu" value={t.kartu} options={KARTU} onChange={(kartu) => set({ kartu }, false)} />
        <Label>Lebar halaman</Label>
        <Pil label="Lebar halaman" value={t.lebar} options={{ normal: "Normal", lebar: "Lebar" }} onChange={(lebar) => set({ lebar }, false)} />
      </Bagian>
      <Bagian judul="Latar">
        <div className="grid grid-cols-3 gap-1.5">
          {Object.entries(POLA).map(([id, p]) => {
            const ok = !p.toko || punya(p.toko);
            return (
              <button key={id} type="button" aria-pressed={t.latar.pola === id} disabled={!ok} onClick={() => set({ latar: { ...t.latar, pola: id as Tema["latar"]["pola"] } }, false)} className={cn("relative h-9 rounded-md border px-2 text-[11px] font-semibold", t.latar.pola === id ? "border-accent bg-tint" : "border-line", !ok && "opacity-45")} title={ok ? p.label : `${p.label}: dapatkan di Toko`}>
                {p.label}
                {!ok && <Lock className="absolute right-1 top-1 h-3 w-3" />}
              </button>
            );
          })}
        </div>
        <Warna label="Warna pola" value={t.latar.warna} onChange={(v) => v && set({ latar: { ...t.latar, warna: v } })} />
        <Geser label="Kekuatan" value={t.latar.kuat} min={0} max={1} step={0.05} onChange={(kuat) => set({ latar: { ...t.latar, kuat } })} />
      </Bagian>
      <Bagian judul="Gerak">
        <Label>Masuk</Label>
        <Pil label="Animasi masuk" value={t.animasi} options={ANIMASI} onChange={(animasi) => set({ animasi }, false)} />
        <Label>Suasana</Label>
        <Pil label="Ambien" value={t.ambien} options={AMBIEN} onChange={(ambien) => set({ ambien }, false)} />
      </Bagian>
      <Bagian judul="Dari koleksimu">
        <Label>Bingkai avatar</Label>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" aria-pressed={!t.bingkai} onClick={() => set({ bingkai: null }, false)} className={cn("h-9 rounded-full border px-3 text-[12px] font-semibold", !t.bingkai ? "border-accent bg-tint" : "border-line")}>Tanpa</button>
          {KATALOG.filter((x) => x.jenis === "bingkai").map((x) => {
            const ok = punya(x.id);
            return (
              <button key={x.id} type="button" disabled={!ok} aria-pressed={t.bingkai === x.id} onClick={() => set({ bingkai: x.id }, false)} className={cn("inline-flex h-9 items-center gap-1 rounded-full border px-3 text-[12px] font-semibold", t.bingkai === x.id ? "border-accent bg-tint" : "border-line", !ok && "opacity-45")} style={{ color: ok ? KELANGKAAN[x.kelangkaan].warna : undefined }}>
                {!ok && <Lock className="h-3 w-3" />} {x.nama}
              </button>
            );
          })}
        </div>
        <Label>Efek nama</Label>
        <div className="flex flex-wrap gap-1.5">
          {Object.entries(EFEK_NAMA).map(([id, e]) => {
            const ok = !e.toko || punya(e.toko);
            return (
              <button key={id} type="button" disabled={!ok} aria-pressed={t.efekNama === id} onClick={() => set({ efekNama: id as Tema["efekNama"] }, false)} className={cn("inline-flex h-9 items-center gap-1 rounded-full border px-3 text-[12px] font-semibold", t.efekNama === id ? "border-accent bg-tint" : "border-line", !ok && "opacity-45")}>
                {!ok && <Lock className="h-3 w-3" />} {e.label}
              </button>
            );
          })}
        </div>
        <Link href="/toko" className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-accent"><Store className="h-4 w-4" /> Buka Toko</Link>
      </Bagian>
    </div>
  );
}

function PanelTambah({ doc, ubah, onPilih }: { doc: ProfilDoc; ubah: (fn: (d: ProfilDoc) => ProfilDoc) => void; onPilih: (id: string) => void }) {
  const ada = new Set(doc.blok.map((b) => b.jenis));
  const unik: Jenis[] = ["identitas", "rumah", "kartunama", "signal", "waktu"];
  return (
    <div className="grid grid-cols-2 gap-2">
      {(Object.keys(JENIS) as Jenis[]).map((j) => {
        const habis = unik.includes(j) && ada.has(j);
        return (
          <button
            key={j}
            type="button"
            disabled={habis || doc.blok.length >= 32}
            onClick={() => {
              const [w, h] = JENIS[j].def;
              const r = firstFree(doc.blok, w, h);
              const b = buatBlok(j, r, isiBawaan(j));
              ubah((d) => ({ ...d, blok: [...d.blok, b] }));
              onPilih(b.id);
              window.setTimeout(() => document.querySelector(`[data-pilih="1"]`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 120);
            }}
            className="rounded-lg border border-line bg-surface p-3 text-left transition-colors hover:border-accent disabled:opacity-40"
          >
            <span className="block text-[14px] font-semibold">{JENIS[j].label}</span>
            <span className="mt-0.5 block text-[12px] leading-snug text-muted">{habis ? "Sudah ada" : JENIS[j].hint}</span>
          </button>
        );
      })}
    </div>
  );
}

// ── editor ──────────────────────────────────────────────────────────

export default function Editor({ handle, pilih, onPilih, panelAwal, onSelesai }: { handle: string; pilih: string | null; onPilih: (id: string | null) => void; panelAwal: "gaya" | "tambah" | null; onSelesai: () => void }) {
  const doc = useTata((s) => s.doc);
  const status = useTata((s) => s.status);
  const pesan = useTata((s) => s.pesan);
  const canUndo = useTata((s) => s.past.length > 0);
  const canRedo = useTata((s) => s.future.length > 0);
  const { ubah: ubahStore, urungkan, ulangi } = useTata.getState();
  const muatToko = useToko((s) => s.muat);
  const siap = useToko((s) => s.siap);
  const [panel, setPanel] = useState<Panel>(panelAwal ? { jenis: panelAwal } : null);
  const ubah = (fn: (d: ProfilDoc) => ProfilDoc, gabung?: boolean) => ubahStore(fn, { gabung });

  useEffect(() => {
    if (!siap) void muatToko();
  }, [siap, muatToko]);
  useEffect(() => {
    const on = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) ulangi();
        else urungkan();
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        ulangi();
      } else if ((e.key === "Delete" || e.key === "Backspace") && pilih) {
        e.preventDefault();
        useTata.getState().ubah((d) => ({ ...d, blok: d.blok.filter((x) => x.id !== pilih) }));
        onPilih(null);
        setPanel(null);
      } else if (e.key === "Escape") {
        if (panel) setPanel(null);
        else onPilih(null);
      }
    };
    window.addEventListener("keydown", on);
    return () => window.removeEventListener("keydown", on);
  }, [pilih, panel, onPilih, urungkan, ulangi]);

  if (!doc) return null;
  // blok yang dipilih di papan selalu membuka panel blok; tanpa pilihan, panel Tambah/Gaya
  const tampil: Panel = pilih ? { jenis: "blok", id: pilih } : panel;
  const sel = tampil?.jenis === "blok" ? doc.blok.find((b) => b.id === tampil.id) : undefined;
  const tutup = () => {
    setPanel(null);
    onPilih(null);
  };

  return (
    <>
      {tampil && (tampil.jenis !== "blok" || sel) && (
        <aside aria-label="Panel tata" className="fixed inset-x-0 bottom-0 z-[74] max-h-[62dvh] overflow-y-auto rounded-t-[var(--radius-xl)] border border-line bg-surface p-5 pb-28 text-ink shadow-lg sm:inset-x-auto sm:bottom-4 sm:right-4 sm:top-20 sm:max-h-none sm:w-[380px] sm:rounded-xl sm:pb-5">
          <button type="button" onClick={tutup} aria-label="Tutup panel" className="absolute right-3 top-3 rounded-full p-1.5 text-muted hover:bg-sunken"><X className="h-4 w-4" /></button>
          {tampil.jenis === "gaya" && (
            <>
              <p className="heading-3 mb-4">Gaya profil</p>
              <PanelGaya doc={doc} ubah={ubah} />
            </>
          )}
          {tampil.jenis === "tambah" && (
            <>
              <p className="heading-3 mb-4">Tambah blok</p>
              <PanelTambah doc={doc} ubah={(fn) => ubah(fn)} onPilih={onPilih} />
            </>
          )}
          {sel && <PanelBlok key={sel.id} b={sel} doc={doc} ubah={ubah} onTutup={tutup} handle={handle} />}
        </aside>
      )}
      <div role="toolbar" aria-label="Mode Tata" className="fixed bottom-20 left-1/2 z-[75] flex max-w-[calc(100vw-24px)] -translate-x-1/2 items-center gap-1 overflow-x-auto rounded-full border border-white/10 bg-night/92 p-1.5 text-white shadow-[0_20px_50px_-12px_rgba(0,0,0,0.6)] backdrop-blur-md lg:bottom-6">
        <button type="button" onClick={() => { onPilih(null); setPanel(tampil?.jenis === "tambah" ? null : { jenis: "tambah" }); }} className={cn("inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold", tampil?.jenis === "tambah" ? "bg-lavender text-night" : "hover:bg-white/10")}><Plus className="h-4 w-4" /> Blok</button>
        <button type="button" onClick={() => { onPilih(null); setPanel(tampil?.jenis === "gaya" ? null : { jenis: "gaya" }); }} className={cn("inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold", tampil?.jenis === "gaya" ? "bg-lavender text-night" : "hover:bg-white/10")}><Paintbrush className="h-4 w-4" /> Gaya</button>
        <span className="mx-1 h-6 w-px bg-white/15" />
        <button type="button" aria-label="Urungkan (Ctrl+Z)" title="Urungkan (Ctrl+Z)" disabled={!canUndo} onClick={urungkan} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-white/10 disabled:opacity-30"><Undo2 className="h-4 w-4" /></button>
        <button type="button" aria-label="Ulangi (Ctrl+Shift+Z)" title="Ulangi" disabled={!canRedo} onClick={ulangi} className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full hover:bg-white/10 disabled:opacity-30"><Redo2 className="h-4 w-4" /></button>
        <span className="tabular shrink-0 px-2 text-[12px] text-white/60" role="status" title={pesan ?? undefined}>
          {status === "menyimpan" ? "Menyimpan…" : status === "gagal" ? "Gagal tersimpan" : status === "tersimpan" ? "Tersimpan ✓" : "Tersimpan otomatis"}
        </span>
        <button type="button" onClick={onSelesai} className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-lavender px-4 text-[13px] font-semibold text-night"><Check className="h-4 w-4" /> Selesai</button>
      </div>
    </>
  );
}


