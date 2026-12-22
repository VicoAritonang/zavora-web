"use client";

import { useEffect, useMemo, useState, type ClipboardEvent } from "react";
import { Check, ClipboardPaste, Link2, LoaderCircle, Plus, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { normalizeSocial, SOCIAL, SOCIAL_GROUPS, SOCIAL_ORDER, socialHandle } from "@/lib/core/social";
import type { SocialLinks, SocialPlatform } from "@/lib/core/types";
import { kenali } from "@/lib/kartu/alamat";
import { useSession } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";
import { SocialIcon } from "../SocialLinks";
import { Mosaik } from "./Mosaik";
import { kunciKlien, mintaKartu, useEntriKartu, type EntriKartu } from "./store";

/**
 * Editor tautan: satu kolom untuk semuanya. Tempel satu atau beberapa alamat,
 * platformnya dikenali sendiri, datanya diambil, dan kartunya langsung
 * tampil di pratinjau. "@nama" saja menawarkan platform yang cocok.
 */

const NAMA = /^@?[\w.-]{2,40}$/;
const SARAN_NAMA: SocialPlatform[] = ["instagram", "tiktok", "youtube", "threads", "x", "soundcloud", "github", "behance"];

function keterangan(p: SocialPlatform, e: EntriKartu | undefined): string {
  if (!e || e.status === "memuat") return "Mengambil data…";
  const k = e.kartu;
  if (k) return [k.nama, k.angka?.[0] && `${k.angka[0].nilai} ${k.angka[0].label}`, k.item?.length ? `${k.item.length} item` : ""].filter(Boolean).join(" · ");
  if (e.status === "tidak-ada") return "Akun ini tidak ditemukan. Periksa lagi alamatnya.";
  if (e.status === "ditolak") return `${SOCIAL[p].label} menutup datanya, jadi kartunya memakai desain khas tanpa isi.`;
  return "Data belum bisa diambil. Kartunya tetap tampil, coba muat ulang nanti.";
}

export function EditorTautan({ open, onClose, current }: { open: boolean; onClose: () => void; current: [SocialPlatform, string][] }) {
  const save = useSession((s) => s.setSocialLinks);
  const nama = useSession((s) => s.user?.name ?? "Kamu");
  const toast = useUI((s) => s.toast);
  const entri = useEntriKartu();
  const [form, setForm] = useState<Partial<Record<SocialPlatform, string>>>(() => Object.fromEntries(current));
  const [teks, setTeks] = useState("");
  const [galat, setGalat] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<SocialPlatform, boolean>>>({});
  const aktif = SOCIAL_ORDER.filter((p) => p in form);
  const sah = useMemo(() => SOCIAL_ORDER.flatMap((p) => { const u = form[p] ? normalizeSocial(p, form[p]!) : null; return u ? [[p, u] as [SocialPlatform, string]] : []; }), [form]);
  const saranNama = NAMA.test(teks.trim()) && !kenali(teks) ? teks.trim().replace(/^@/, "") : null;

  // Data diambil setelah alamat berhenti diketik.
  const daftar = JSON.stringify(sah);
  useEffect(() => {
    const t = window.setTimeout(() => (JSON.parse(daftar) as [SocialPlatform, string][]).forEach(([p, u]) => mintaKartu(p, u)), 600);
    return () => window.clearTimeout(t);
  }, [daftar]);

  const tambah = (raw: string) => {
    const potong = raw.split(/[\s,]+/).filter(Boolean);
    const baru: Partial<Record<SocialPlatform, string>> = {};
    const gagal: string[] = [];
    for (const x of potong) {
      const k = kenali(x);
      if (k) baru[k.platform] = k.url;
      else gagal.push(x);
    }
    if (Object.keys(baru).length) {
      setForm((f) => ({ ...f, ...baru }));
      for (const [p, u] of Object.entries(baru)) mintaKartu(p as SocialPlatform, u);
    }
    setTeks(gagal.join(" "));
    setGalat(gagal.length && !(gagal.length === 1 && NAMA.test(gagal[0])) ? "Alamat ini belum dikenali. Tempel tautan lengkap ke profilmu, misalnya instagram.com/namamu." : null);
  };
  const tempel = (e: ClipboardEvent) => {
    const isi = e.clipboardData.getData("text");
    if (!isi.split(/[\s,]+/).some((x) => kenali(x))) return;
    e.preventDefault();
    tambah(isi);
  };
  const hapus = (p: SocialPlatform) =>
    setForm((f) => {
      const next = { ...f };
      delete next[p];
      return next;
    });

  const submit = () => {
    const next: SocialLinks = {};
    const bad: Partial<Record<SocialPlatform, boolean>> = {};
    for (const p of aktif) {
      const v = form[p]?.trim();
      if (!v) continue;
      const url = normalizeSocial(p, v);
      if (url) next[p] = url;
      else bad[p] = true;
    }
    // tautan yang masih tertulis di kolom tempel ikut disimpan
    const sisa = kenali(teks);
    if (sisa) next[sisa.platform] = sisa.url;
    setErrors(bad);
    if (Object.keys(bad).length) return;
    save(next);
    toast({ title: "Tautan profil tersimpan", tone: "success" });
    onClose();
  };

  return (
    <Sheet open={open} onClose={onClose} label="Atur tautan profil" className="sm:!max-w-2xl">
      <form
        className="p-6"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <p className="heading-3">Tautan profil</p>
        <p className="mt-1 max-w-lg text-[13px] text-muted">Tempel tautan profilmu. Nama, foto, dan isi terbarunya diambil otomatis, lalu jadi kartu.</p>

        <div className="mt-4 flex gap-2">
          <label className="relative min-w-0 flex-1">
            <span className="sr-only">Tempel tautan profil</span>
            <ClipboardPaste aria-hidden className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-faint" />
            <input
              data-autofocus
              value={teks}
              onChange={(e) => {
                setTeks(e.target.value);
                setGalat(null);
              }}
              onPaste={tempel}
              onKeyDown={(e) => {
                if (e.key !== "Enter" || !teks.trim()) return;
                e.preventDefault();
                tambah(teks);
              }}
              placeholder="open.spotify.com/artist/… atau @namamu"
              inputMode="url"
              autoComplete="off"
              className="h-12 w-full rounded-full border border-line-strong bg-bg pl-10 pr-4 text-[15px] outline-none transition-colors focus:border-accent"
            />
          </label>
          <Button type="button" className="h-12" disabled={!teks.trim() || !!saranNama} onClick={() => tambah(teks)}>Tambah</Button>
        </div>
        {galat && <p role="alert" className="mt-2 text-[13px] text-danger">{galat}</p>}
        {saranNama && (
          <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[13px]">
            <span className="text-muted">@{saranNama} di mana?</span>
            {SARAN_NAMA.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => {
                  setForm((f) => ({ ...f, [p]: normalizeSocial(p, saranNama) ?? "" }));
                  setTeks("");
                }}
                className="inline-flex h-8 items-center gap-1.5 rounded-full border border-line pl-1.5 pr-3 font-semibold hover:border-line-strong"
              >
                <Lencana p={p} /> {SOCIAL[p].label}
              </button>
            ))}
          </div>
        )}

        {sah.length > 0 && (
          <div className="mt-5 rounded-lg bg-sunken p-3">
            <Mosaik socials={sah} kartu={entri} owner={nama} tinggi="isi" perkiraan={{ w: 600, h: 300 }} />
          </div>
        )}

        {aktif.length > 0 && (
          <ul className="mt-4 divide-y divide-line">
            {aktif.map((p) => {
              const url = normalizeSocial(p, form[p] ?? "");
              const e = url ? entri[kunciKlien(p, url)] : undefined;
              return (
                <li key={p} className="py-3">
                  <div className="flex items-center gap-2.5">
                    <Lencana p={p} besar />
                    <div className="min-w-0 flex-1">
                      <p className="text-[13.5px] font-semibold">{SOCIAL[p].label} {url && <span className="font-normal text-faint">{socialHandle(p, url)}</span>}</p>
                      {url && <p className="truncate text-[12px] text-muted" title={keterangan(p, e)}>{e?.kartu && <Check className="mr-1 inline h-3 w-3 text-success" />}{keterangan(p, e)}</p>}
                    </div>
                    {url && (e?.status === "memuat" ? <LoaderCircle aria-label="Mengambil data" className="h-4 w-4 animate-spin text-faint" /> : <button type="button" onClick={() => mintaKartu(p, url, true)} aria-label={`Ambil ulang data ${SOCIAL[p].label}`} className="rounded-full p-2 text-faint hover:bg-sunken hover:text-ink"><RefreshCw className="h-3.5 w-3.5" /></button>)}
                    <button type="button" onClick={() => hapus(p)} aria-label={`Hapus ${SOCIAL[p].label}`} className="rounded-full p-2 text-faint hover:bg-sunken hover:text-ink"><X className="h-4 w-4" /></button>
                  </div>
                  <input
                    value={form[p] ?? ""}
                    onChange={(ev) => setForm((f) => ({ ...f, [p]: ev.target.value }))}
                    placeholder={SOCIAL[p].placeholder}
                    aria-label={`Alamat ${SOCIAL[p].label}`}
                    aria-invalid={!!errors[p]}
                    className={cn("mt-2 h-10 w-full rounded-sm border bg-bg px-3 text-[13px] outline-none transition-colors focus:border-accent", errors[p] ? "border-danger" : "border-line")}
                  />
                  {errors[p] && <span className="mt-1 block text-[12px] text-danger">Ini bukan tautan {SOCIAL[p].label} yang valid.</span>}
                </li>
              );
            })}
          </ul>
        )}

        <details className="group/pilih mt-4" open={!aktif.length}>
          <summary className="flex cursor-pointer list-none items-center gap-2 text-[13px] font-semibold text-accent"><Link2 className="h-4 w-4" /> Pilih dari daftar platform</summary>
          <div className="mt-3 space-y-3">
            {SOCIAL_GROUPS.map((g) => {
              const rest = SOCIAL_ORDER.filter((p) => SOCIAL[p].group === g.id && !(p in form));
              if (!rest.length) return null;
              return (
                <fieldset key={g.id}>
                  <legend className="text-[12px] text-faint">{g.label}</legend>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {rest.map((p) => (
                      <button key={p} type="button" onClick={() => setForm((f) => ({ ...f, [p]: "" }))} className="inline-flex h-9 items-center gap-2 rounded-full border border-line bg-surface pl-1.5 pr-3 text-[13px] font-semibold transition-colors hover:border-line-strong">
                        <Lencana p={p} /> {SOCIAL[p].label} <Plus className="h-3.5 w-3.5 text-faint" />
                      </button>
                    ))}
                  </div>
                </fieldset>
              );
            })}
          </div>
        </details>

        <div className="sticky bottom-0 -mx-6 -mb-6 mt-6 flex justify-end gap-2 border-t border-line bg-surface px-6 py-4">
          <Button type="button" variant="ghost" onClick={onClose}>Batal</Button>
          <Button type="submit">Simpan</Button>
        </div>
      </form>
    </Sheet>
  );
}

const Lencana = ({ p, besar }: { p: SocialPlatform; besar?: boolean }) => (
  <span className={cn("flex shrink-0 items-center justify-center rounded-full text-white", besar ? "h-9 w-9" : "h-6 w-6")} style={{ background: SOCIAL[p].color }}>
    <SocialIcon platform={p} className={besar ? "h-4 w-4" : "h-3.5 w-3.5"} />
  </span>
);
