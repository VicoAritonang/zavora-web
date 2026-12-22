"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Check, HandHeart, LifeBuoy, Sparkle, Sparkles, Trash2, X } from "lucide-react";
import { KaryaArt } from "@/components/art/KaryaArt";
import { Avatar, CreatorLink } from "@/components/ui/primitives";
import type { Karya } from "@/lib/core/types";
import { findCreator } from "@/lib/data/creators";
import { getKarya } from "@/lib/data/karya";
import { rasiBerjalan, sinyalAktif } from "@/lib/langit/aturan";
import { BENTUK, bentukDari } from "@/lib/langit/bentuk";
import { BATAS, type Bintang, type Langit, type Rasi } from "@/lib/langit/types";
import { EMAS, lalu, namaRasa, WARNA_RASA, warnaRasa } from "@/lib/langit/warna";
import { cn } from "@/lib/utils";

/** Isi panel langit. Dipakai di atas kanvas 3D dan di tampilan daftar, jadi semua bisa dilakukan tanpa WebGL. */

export const tombol = "inline-flex h-10 items-center justify-center gap-2 rounded-full px-4 text-[14px] font-semibold transition active:scale-[0.97] disabled:pointer-events-none disabled:opacity-40";
export const tombolTerang = cn(tombol, "bg-white text-[#14101f] hover:bg-white/90");
export const tombolKaca = cn(tombol, "bg-white/10 text-white hover:bg-white/20");

export const namaOrang = (h: string) => findCreator(h)?.name ?? `@${h}`;

export function Bingkai({ judul, onTutup, children, kaki }: { judul: string; onTutup: () => void; children: ReactNode; kaki?: ReactNode }) {
  return (
    <section aria-label={judul} className="flex max-h-full flex-col overflow-hidden rounded-[22px] border border-white/12 bg-[#0e0a18]/85 text-white shadow-[0_24px_60px_rgb(0_0_0/0.5)] backdrop-blur-xl">
      <header className="flex shrink-0 items-center justify-between gap-3 pl-5 pr-3 pt-3">
        <h2 className="truncate text-[13px] font-semibold text-white/60">{judul}</h2>
        <button type="button" onClick={onTutup} aria-label="Tutup panel" className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white">
          <X className="h-4 w-4" />
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 pb-5 pt-1">{children}</div>
      {kaki && <footer className="shrink-0 border-t border-white/10 p-4">{kaki}</footer>}
    </section>
  );
}

export function KartuKarya({ id }: { id: string }) {
  const k = getKarya(id);
  if (!k) return null;
  return (
    <Link href={`/k/${k.id}`} className="group mt-4 block overflow-hidden rounded-2xl bg-white/5">
      <KaryaArt karya={k} ratio={1.6} fit="cover" sizes="340px" className="w-full transition-transform duration-700 group-hover:scale-[1.03]" grain={false} />
      <span className="block truncate px-3.5 py-2.5 text-[14px] font-semibold">{k.title}</span>
    </Link>
  );
}

export function IsiBintang({ b, now, saya, host, disinari, onSinar, onBantu, onTerjawab, onPadam }: { b: Bintang; now: number; saya: boolean; host: boolean; disinari: boolean; onSinar: () => void; onBantu: () => void; onTerjawab: () => void; onPadam: () => void }) {
  const [yakin, setYakin] = useState(false);
  const sinyal = b.jenis === "sinyal";
  const aktif = sinyalAktif(b, now);
  return (
    <div>
      <div className="mt-2 flex items-center gap-3">
        <span className="rounded-full p-[3px]" style={{ background: b.sematan ? EMAS : warnaRasa(b.warna) }}>
          <Avatar handle={b.handle} size={42} />
        </span>
        <div className="min-w-0">
          <CreatorLink handle={b.handle} className="block truncate text-[15px] font-semibold" />
          <p className="text-[12px] text-white/55">{lalu(b.dibuat, now)}{!b.otomatis && ` · terasa ${namaRasa(b.warna)}`}</p>
        </div>
      </div>
      {sinyal && (
        <p className={cn("mt-4 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[12px] font-semibold", aktif ? "bg-[#ff7a6b]/20 text-[#ffb3a8]" : "bg-white/10 text-white/60")}>
          <LifeBuoy className="h-3.5 w-3.5" /> {b.terjawab ? "Sudah terbantu" : aktif ? "Butuh bantuan" : "Sinyal lama"}
        </p>
      )}
      {b.kalimat && !b.otomatis && <p className="mt-3 text-balance font-display text-[22px] leading-snug">{b.kalimat}</p>}
      {b.otomatis && <p className="mt-3 text-[13px] text-white/60">{b.sematan ? "Disematkan host sebagai bintang emas." : "Menyala sendiri saat karya ini terbit di Ruang."}</p>}
      {b.karya && <KartuKarya id={b.karya} />}
      {b.bantu.length > 0 && (
        <div className="mt-4 rounded-2xl bg-white/5 p-3">
          <p className="text-[12px] text-white/55">Menawarkan bantuan</p>
          <ul className="mt-2 space-y-2">
            {b.bantu.map((h) => (
              <li key={h} className="flex items-center gap-2 text-[14px]">
                <Avatar handle={h} size={26} /> <CreatorLink handle={h} />
              </li>
            ))}
          </ul>
        </div>
      )}
      <div className="mt-5 flex flex-wrap items-center gap-2">
        {!saya && !b.otomatis && aktif && !(disinari && b.bantu.length > 0) && (
          <button type="button" className={tombolTerang} onClick={onBantu}>
            <HandHeart className="h-4 w-4" /> Aku bisa bantu
          </button>
        )}
        {!saya && !b.otomatis && (
          <button type="button" aria-pressed={disinari} className={disinari ? cn(tombol, "bg-[#ffd36b] text-[#2a1c00]") : aktif ? tombolKaca : tombolTerang} onClick={onSinar}>
            {disinari ? <Check className="h-4 w-4" /> : <Sparkles className="h-4 w-4" />} {disinari ? "Kamu sinari" : "Sinari"}
          </button>
        )}
        {saya && aktif && (
          <button type="button" className={tombolTerang} onClick={onTerjawab}>
            <Check className="h-4 w-4" /> Sudah terbantu
          </button>
        )}
        {!b.otomatis && <span className="tabular text-[13px] text-white/55">{b.sinar ? `${b.sinar} orang menyinari` : saya ? "Belum ada yang menyinari" : "Jadi yang pertama menyinari"}</span>}
      </div>
      {(saya || host) && !b.otomatis && (
        <button type="button" onClick={() => (yakin ? onPadam() : setYakin(true))} className="mt-5 inline-flex items-center gap-1.5 text-[13px] font-semibold text-white/50 hover:text-[#ff9a8d]">
          <Trash2 className="h-3.5 w-3.5" /> {yakin ? "Tekan sekali lagi untuk memadamkan" : "Padamkan bintang"}
        </button>
      )}
    </div>
  );
}

/** Lampirkan karya sendiri yang sudah tayang. */
export function PilihKarya({ karya, nilai, onPilih }: { karya: Karya[]; nilai?: string; onPilih: (id?: string) => void }) {
  if (!karya.length) return null;
  return (
    <div className="mt-4">
      <p className="text-[12px] font-semibold text-white/60">Lampirkan karyamu (opsional)</p>
      <div className="-mx-5 mt-2 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none]">
        {karya.slice(0, 18).map((k) => (
          <button key={k.id} type="button" aria-pressed={nilai === k.id} aria-label={`Lampirkan ${k.title}`} onClick={() => onPilih(nilai === k.id ? undefined : k.id)} className={cn("relative w-16 shrink-0 overflow-hidden rounded-xl border-2 transition", nilai === k.id ? "border-white" : "border-transparent opacity-65 hover:opacity-100")}>
            <KaryaArt karya={k} ratio={1} fit="cover" sizes="64px" className="aspect-square w-full" grain={false} />
          </button>
        ))}
      </div>
    </div>
  );
}

export function Kalimat({ nilai, onUbah, label, contoh, baris = 3 }: { nilai: string; onUbah: (v: string) => void; label: string; contoh: string; baris?: number }) {
  const sisa = BATAS.kalimat - nilai.length;
  return (
    <label className="mt-4 block">
      <span className="flex items-baseline justify-between text-[12px] font-semibold text-white/60">
        {label} <span className={cn("tabular font-normal", sisa < 20 && "text-[#ffd36b]")}>{sisa}</span>
      </span>
      <textarea value={nilai} rows={baris} maxLength={BATAS.kalimat} placeholder={contoh} onChange={(e) => onUbah(e.target.value.replace(/\n/g, " "))} className="mt-1.5 w-full resize-none rounded-2xl border border-white/15 bg-white/5 px-3.5 py-3 text-[15px] leading-snug outline-none placeholder:text-white/35 focus:border-white/50" />
    </label>
  );
}

export interface DrafBintang {
  jenis: "kabar" | "sinyal";
  kalimat: string;
  karya?: string;
  warna: number;
  x: number;
  y: number;
}

export function PenyusunBintang({ draf, karya, ubah, petunjuk }: { draf: DrafBintang; karya: Karya[]; ubah: (d: Partial<DrafBintang>) => void; petunjuk?: string }) {
  return (
    <div>
      <div role="radiogroup" aria-label="Jenis bintang" className="mt-2 grid grid-cols-2 gap-2">
        {([["kabar", "Kabar hari ini", Sparkle], ["sinyal", "Butuh bantuan", LifeBuoy]] as const).map(([id, nama, Ikon]) => (
          <button key={id} type="button" role="radio" aria-checked={draf.jenis === id} onClick={() => ubah({ jenis: id })} className={cn("flex items-center gap-2 rounded-2xl border px-3 py-2.5 text-[14px] font-semibold transition", draf.jenis === id ? "border-white bg-white/15" : "border-white/15 text-white/65 hover:text-white")}>
            <Ikon className="h-4 w-4 shrink-0" /> {nama}
          </button>
        ))}
      </div>
      <Kalimat nilai={draf.kalimat} onUbah={(kalimat) => ubah({ kalimat })} label={draf.jenis === "sinyal" ? "Bantuan apa yang kamu cari?" : "Satu kalimat tentang hari ini"} contoh={draf.jenis === "sinyal" ? "Butuh satu orang untuk mencoba demo 5 menit." : "Akhirnya selesai satu halaman."} />
      <fieldset className="mt-4">
        <legend className="text-[12px] font-semibold text-white/60">Rasanya {namaRasa(draf.warna)}</legend>
        <div className="mt-2 grid grid-cols-12 gap-1">
          {WARNA_RASA.map((w, i) => (
            <button key={w} type="button" aria-label={namaRasa(i)} aria-pressed={draf.warna === i} title={namaRasa(i)} onClick={() => ubah({ warna: i })} className="flex aspect-square items-center justify-center rounded-full">
              <span className={cn("block rounded-full transition-all", draf.warna === i ? "h-full w-full ring-2 ring-white ring-offset-2 ring-offset-[#0e0a18]" : "h-[78%] w-[78%] opacity-75 hover:opacity-100")} style={{ background: w }} />
            </button>
          ))}
        </div>
      </fieldset>
      <PilihKarya karya={karya} nilai={draf.karya} onPilih={(id) => ubah({ karya: id })} />
      {petunjuk && <p className="mt-4 text-[13px] text-white/60">{petunjuk}</p>}
    </div>
  );
}

/** Bentuk rasi dalam SVG; titik yang sudah terisi menyala. */
export function GambarRasi({ bentuk, terisi, className, warna = "#fff" }: { bentuk: string; terisi: number; className?: string; warna?: string }) {
  const { titik, garis } = bentukDari(bentuk);
  return (
    <svg viewBox="-1.15 -1.15 2.3 2.3" aria-hidden className={className}>
      {garis.map(([a, b], i) => {
        const nyala = a < terisi && b < terisi;
        return <line key={i} x1={titik[a][0]} y1={titik[a][1]} x2={titik[b][0]} y2={titik[b][1]} stroke={warna} strokeWidth={nyala ? 0.035 : 0.022} strokeOpacity={nyala ? 0.85 : 0.28} strokeDasharray={nyala ? undefined : "0.05 0.06"} strokeLinecap="round" />;
      })}
      {titik.map(([x, y], i) => <circle key={i} cx={x} cy={y} r={i < terisi ? 0.075 : 0.05} fill={i < terisi ? warna : "transparent"} stroke={warna} strokeOpacity={i < terisi ? 1 : 0.5} strokeWidth={0.02} />)}
    </svg>
  );
}

export function IsiRasi({ r, now }: { r: Rasi; now: number }) {
  const orang = new Set(r.titik.map((t) => t.handle)).size;
  return (
    <div>
      <div className="mt-1 flex items-center gap-4">
        <GambarRasi bentuk={r.bentuk} terisi={r.titik.length} className="h-24 w-24 shrink-0" />
        <div className="min-w-0">
          <p className="font-display text-[24px] leading-tight">{r.judul}</p>
          <p className="tabular mt-1 text-[13px] text-white/60">{r.selesai ? `${bentukDari(r.bentuk).nama} · selesai oleh ${orang} orang` : `${r.titik.length} dari ${r.jumlah} titik terisi`}</p>
        </div>
      </div>
      {r.ajakan && <p className="mt-4 text-[15px] text-white/80">{r.ajakan}</p>}
      <ol className="relative mt-5 space-y-4 pl-10">
        {r.titik.length > 1 && <span aria-hidden className="absolute bottom-4 left-[13px] top-3 w-px bg-white/20" />}
        {r.titik.map((t) => (
          <li key={t.urut} className="relative">
            <span className="absolute -left-10 top-0"><Avatar handle={t.handle} size={28} /></span>
            {t.kalimat && <p className="text-[15px] leading-snug">{t.kalimat}</p>}
            {t.karya && <KartuKarya id={t.karya} />}
            <p className="mt-0.5 text-[12px] text-white/50"><CreatorLink handle={t.handle} /> · {lalu(t.dibuat, now)}</p>
          </li>
        ))}
        {!r.titik.length && <li className="-ml-10 text-[14px] text-white/60">Belum ada titik. Yang pertama menentukan arahnya.</li>}
      </ol>
    </div>
  );
}

export function BukaRasi({ nilai, ubah }: { nilai: { bentuk: string; judul: string; ajakan: string }; ubah: (n: Partial<{ bentuk: string; judul: string; ajakan: string }>) => void }) {
  return (
    <div>
      <p className="mt-1 text-[14px] text-white/70">Satu gambar, dikerjakan bergiliran. Setiap orang mengisi satu titik dengan kalimat atau karya yang menjawab titik sebelumnya.</p>
      <div className="mt-4 grid grid-cols-5 gap-2">
        {Object.entries(BENTUK).map(([id, b]) => (
          <button key={id} type="button" aria-pressed={nilai.bentuk === id} title={`${b.nama}, ${b.titik.length} titik`} aria-label={`${b.nama}, ${b.titik.length} titik`} onClick={() => ubah({ bentuk: id })} className={cn("rounded-2xl border p-1.5 transition", nilai.bentuk === id ? "border-white bg-white/15" : "border-white/12 hover:border-white/40")}>
            <GambarRasi bentuk={id} terisi={nilai.bentuk === id ? 99 : 0} className="w-full" />
          </button>
        ))}
      </div>
      <p className="mt-2 text-[13px] text-white/60">{bentukDari(nilai.bentuk).nama}, untuk {bentukDari(nilai.bentuk).titik.length} giliran</p>
      <label className="mt-4 block text-[12px] font-semibold text-white/60">
        Judul
        <input value={nilai.judul} maxLength={60} placeholder="Kucing yang pulang telat" onChange={(e) => ubah({ judul: e.target.value })} className="mt-1.5 h-11 w-full rounded-2xl border border-white/15 bg-white/5 px-3.5 text-[15px] font-normal text-white outline-none placeholder:text-white/35 focus:border-white/50" />
      </label>
      <label className="mt-4 block text-[12px] font-semibold text-white/60">
        Ajakan untuk pengisi
        <textarea value={nilai.ajakan} maxLength={200} rows={2} placeholder="Sambung ceritanya satu kalimat." onChange={(e) => ubah({ ajakan: e.target.value })} className="mt-1.5 w-full resize-none rounded-2xl border border-white/15 bg-white/5 px-3.5 py-3 text-[15px] font-normal text-white outline-none placeholder:text-white/35 focus:border-white/50" />
      </label>
    </div>
  );
}

/** Tampilan daftar: isi langit yang sama sebagai teks. Untuk pembaca layar, perangkat tanpa 3D, atau yang lebih suka membaca. */
export function DaftarLangit({ l, now, onBintang, onRasi }: { l: Langit; now: number; onBintang: (id: string) => void; onRasi: (id: string) => void }) {
  const [batas, setBatas] = useState(24);
  const sinyal = l.bintang.filter((b) => sinyalAktif(b, now));
  const jalan = rasiBerjalan(l);
  const lain = l.bintang.filter((b) => !sinyalAktif(b, now));
  const baris = (b: Bintang) => (
    <li key={b.id}>
      <button type="button" onClick={() => onBintang(b.id)} className="flex w-full items-start gap-3 rounded-2xl p-3 text-left transition-colors hover:bg-white/8">
        <span aria-hidden className="mt-1.5 h-3 w-3 shrink-0 rounded-full" style={{ background: b.sematan ? EMAS : warnaRasa(b.warna), boxShadow: `0 0 12px ${b.sematan ? EMAS : warnaRasa(b.warna)}` }} />
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] leading-snug">{b.kalimat || getKarya(b.karya ?? "")?.title || "Bintang tanpa kata"}</span>
          <span className="tabular mt-0.5 block text-[12px] text-white/50">{namaOrang(b.handle)} · {b.otomatis ? "karya terbit " : ""}{lalu(b.dibuat, now)}{!b.otomatis && b.sinar > 0 && ` · ${b.sinar} sinar`}</span>
        </span>
      </button>
    </li>
  );
  return (
    <div className="space-y-8">
      {sinyal.length > 0 && (
        <section>
          <h2 className="font-display text-2xl">Butuh bantuan sekarang</h2>
          <ul className="-mx-3 mt-2">{sinyal.map(baris)}</ul>
        </section>
      )}
      {l.rasi.length > 0 && (
        <section>
          <h2 className="font-display text-2xl">Rasi</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {[...l.rasi].reverse().map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => onRasi(r.id)} className={cn("flex w-full items-center gap-3 rounded-2xl p-3 text-left transition-colors", r === jalan ? "bg-white/12 hover:bg-white/18" : "bg-white/5 hover:bg-white/10")}>
                  <GambarRasi bentuk={r.bentuk} terisi={r.titik.length} className="h-16 w-16 shrink-0" />
                  <span className="min-w-0">
                    <span className="block truncate text-[15px] font-semibold">{r.judul}</span>
                    <span className="tabular block text-[13px] text-white/60">{r.selesai ? "Selesai" : `Menunggu titik ke-${r.titik.length + 1} dari ${r.jumlah}`}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <section>
        <h2 className="font-display text-2xl">Bintang terbaru</h2>
        {lain.length ? <ul className="-mx-3 mt-2">{lain.slice(0, batas).map(baris)}</ul> : <p className="mt-2 text-[15px] text-white/60">Langit ini masih gelap. Bintang pertama menentukan arahnya.</p>}
        {lain.length > batas && <button type="button" className={cn(tombolKaca, "mt-3")} onClick={() => setBatas((n) => n + 40)}>Tampilkan lebih banyak</button>}
      </section>
    </div>
  );
}
