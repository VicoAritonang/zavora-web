"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Check, Copy, DoorOpen, Lock, Share2, Unlock, UserMinus, UserPlus, X } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { Avatar } from "@/components/ui/primitives";
import type { AnggotaRow } from "@/lib/db/studio";
import { creators, DEMO_HANDLE } from "@/lib/data/creators";
import { useSession } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";
import { useStudio } from "../store";
import { DiLapisan, JudulKartu, Kartu } from "../suasana/Panggung";
import { kirim } from "../useStudioRoom";
import { rumahApi, tautanRumah } from "./api";

const STATUS = { diundang: "diundang", mengetuk: "mengetuk", anggota: "penghuni", ditolak: "ditolak" } as const;

/** Daftar anggota dari API (hanya tuan rumah melihat semua status). */
export function useAnggota(kode: string | undefined, tuan: boolean) {
  const [list, setList] = useState<AnggotaRow[]>([]);
  const muat = useCallback(async () => {
    if (!kode) return;
    try {
      setList((await rumahApi.anggota(kode)).anggota);
    } catch {}
  }, [kode]);
  useEffect(() => {
    if (!kode) return;
    const t = window.setTimeout(() => void muat(), 0);
    // Ketukan bisa datang saat tuan rumah sedang tidak di rumah: segarkan pelan-pelan.
    const iv = tuan ? window.setInterval(() => void muat(), 30_000) : 0;
    return () => {
      window.clearTimeout(t);
      window.clearInterval(iv);
    };
  }, [kode, tuan, muat]);
  return { list, setList, muat };
}

/** Penghuni yang sedang di rumah, yang mengetuk pintu, dan tombol undang. */
export function Penghuni({ i = 0, anggota }: { i?: number; anggota: ReturnType<typeof useAnggota> }) {
  const semua = useStudio((s) => s.peers);
  const rumah = useStudio((s) => s.rumah);
  const sesi = useStudio((s) => s.sesiRumah);
  const toast = useUI((s) => s.toast);
  const [undang, setUndang] = useState(false);
  // satu akun di dua perangkat = satu penghuni
  const peers = useMemo(() => semua.filter((p, n, a) => !p.handle || a.findIndex((q) => q.handle === p.handle) === n), [semua]);
  const tuan = rumah?.peran === "tuan";
  const pintuLive = rumah?.pintu ?? [];
  // Ketukan yang tercatat di database (tamu sudah pergi), selain yang sedang berdiri di pintu.
  const pintuDb = anggota.list.filter((a) => a.status === "mengetuk" && !pintuLive.some((p) => p.handle === a.handle));

  const putuskan = async (handle: string, terima: boolean, nama: string) => {
    if (!sesi) return;
    try {
      const r = await rumahApi.putuskan(sesi.kode, handle, terima);
      anggota.setList(r.anggota);
      kirim(terima ? { terima: handle } : { tolak: handle });
      toast({ title: terima ? `${nama} dipersilakan masuk` : `${nama} tidak dibukakan pintu`, tone: terima ? "success" : undefined });
    } catch (e) {
      toast({ title: (e as Error).message });
    }
  };

  return (
    <Kartu i={i} label="Penghuni rumah">
      <JudulKartu aside={`${peers.length} di rumah`}>Penghuni</JudulKartu>
      <AnimatePresence initial={false}>
        {tuan && (pintuLive.length > 0 || pintuDb.length > 0) && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} className="mt-3 overflow-hidden rounded-xl border border-[color:var(--sh-accent)]/40 bg-[color:var(--sh-accent)]/10 p-3">
            <p className="flex items-center gap-2 text-[12px] font-semibold sh-aksen">
              <DoorOpen className="h-4 w-4" /> Ada yang mengetuk pintu
            </p>
            <ul className="mt-2 space-y-2">
              {[...pintuLive.map((p) => ({ handle: p.handle ?? "", name: p.name, live: true })), ...pintuDb.map((a) => ({ handle: a.handle, name: a.name, live: false }))].map((p) => (
                <li key={p.handle} className="flex items-center gap-2.5">
                  <span className={cn("rounded-full", p.live && "sh-ketuk")}>
                    <Avatar handle={p.handle} size={30} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold">{p.name}</span>
                    <span className="block text-[11px] text-white/50">{p.live ? "berdiri di depan pintu" : "mengetuk saat kamu pergi"}</span>
                  </span>
                  <button type="button" onClick={() => void putuskan(p.handle, true, p.name)} aria-label={`Terima ${p.name}`} className="inline-flex h-8 items-center gap-1 rounded-full px-3 text-[12px] font-semibold sh-tombol">
                    <Check className="h-3.5 w-3.5" /> Terima
                  </button>
                  <button type="button" onClick={() => void putuskan(p.handle, false, p.name)} aria-label={`Tolak ${p.name}`} className="inline-flex h-8 w-8 items-center justify-center rounded-full bg-white/10 hover:bg-white/20">
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          </motion.div>
        )}
      </AnimatePresence>
      <ul className="mt-3 space-y-2">
        {peers.map((p) => (
          <li key={p.id} className="group flex items-center gap-2.5">
            <span className="relative">
              <Avatar handle={p.handle ?? p.name} size={32} />
              <span className={cn("absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full border-2 border-black/70", p.status === "fokus" ? "sh-tombol" : p.status === "istirahat" ? "bg-[#5fd3a2]" : "bg-white/30")} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex items-center gap-1.5 text-[13px] font-semibold">
                <span className="truncate">{p.handle === sesi?.aku.handle ? `${p.name} (kamu)` : p.name}</span>
                {p.peran === "tuan" && <span className="rounded-full bg-[color:var(--sh-accent)]/15 px-1.5 text-[10px] sh-aksen">tuan rumah</span>}
              </span>
              <span className="block truncate text-[11px] text-white/50">
                {p.zone === "kerja" ? "meja kerja" : "meja belajar"} · {p.status === "istirahat" ? "istirahat di sofa" : p.task || (p.status === "fokus" ? "fokus" : "siap")}
              </span>
            </span>
            {tuan && p.peran !== "tuan" && p.handle && (
              <button type="button" onClick={() => void putuskan(p.handle!, false, p.name)} aria-label={`Keluarkan ${p.name}`} title="Keluarkan dari rumah" className="inline-flex h-8 w-8 items-center justify-center rounded-full text-white/30 transition-colors hover:bg-white/10 hover:text-white group-hover:text-white/70">
                <UserMinus className="h-4 w-4" />
              </button>
            )}
          </li>
        ))}
      </ul>
      <button type="button" onClick={() => setUndang(true)} className="mt-4 inline-flex h-10 w-full items-center justify-center gap-2 rounded-full border border-white/15 text-[13px] font-semibold hover:bg-white/10">
        <UserPlus className="h-4 w-4" /> Undang teman
      </button>
      <DiLapisan>
        <Undang open={undang} onClose={() => setUndang(false)} anggota={anggota} />
      </DiLapisan>
    </Kartu>
  );
}

/** Lembar undangan: salin/bagikan tautan, atau undang teman langsung (mereka mendapat notifikasi). */
function Undang({ open, onClose, anggota }: { open: boolean; onClose: () => void; anggota: ReturnType<typeof useAnggota> }) {
  const sesi = useStudio((s) => s.sesiRumah);
  const tuan = useStudio((s) => s.rumah?.peran === "tuan");
  const mode = useSession((s) => s.mode);
  const following = useSession((s) => s.following);
  const toast = useUI((s) => s.toast);
  const [teman, setTeman] = useState<{ handle: string; name: string }[]>([]);
  const [handle, setHandle] = useState("");
  useEffect(() => {
    if (!open || !tuan) return;
    let batal = false;
    void rumahApi
      .ringkas()
      .then((r) => !batal && setTeman(r.teman))
      .catch(() => {});
    return () => {
      batal = true;
    };
  }, [open, tuan]);
  // Mode demo: teman = yang kamu ikuti + beberapa kreator contoh.
  const akuHandle = sesi?.aku.handle;
  const daftar = useMemo(() => {
    if (mode === "live" || teman.length) return teman;
    const pool = [...following, "raka", "dita", "sekar", "bima", "nadia", "laras"].filter((h, n, a) => a.indexOf(h) === n && h !== DEMO_HANDLE && h !== akuHandle);
    return pool.slice(0, 8).map((h) => ({ handle: h, name: creators.find((c) => c.handle === h)?.name ?? h }));
  }, [mode, teman, following, akuHandle]);
  if (!sesi) return null;
  const url = tautanRumah(sesi.kode);
  const statusOf = (h: string) => anggota.list.find((a) => a.handle === h)?.status;

  const undangKe = async (h: string) => {
    try {
      const r = await rumahApi.undang(sesi.kode, h.replace(/^@/, "").trim().toLowerCase());
      anggota.setList(r.anggota);
      // Yang sedang berdiri di depan pintu langsung dibukakan; yang lain masuk lewat undangannya nanti.
      if (useStudio.getState().rumah?.pintu.some((p) => p.handle === h)) kirim({ terima: h });
      toast({ title: `@${h} diundang`, body: "Mereka bisa langsung masuk tanpa mengetuk.", tone: "success" });
      setHandle("");
    } catch (e) {
      toast({ title: (e as Error).message });
    }
  };

  return (
    <Sheet open={open} onClose={onClose} label="Undang teman ke rumah" className="max-w-md">
      <div data-theme="dark" className="p-1">
        <p className="text-[1.3rem] font-semibold tracking-tight">Undang ke {sesi.nama}</p>
        <p className="mt-1 text-[13px] text-muted">
          {sesi.kunci ? "Pintu terkunci: yang diundang langsung masuk, yang lain mengetuk dulu." : "Pintu terbuka: siapa pun dengan tautan ini langsung masuk."}
        </p>
        <div className="mt-4 flex items-center gap-2 rounded-full border border-line bg-sunken p-1 pl-4">
          <span className="min-w-0 flex-1 truncate text-[13px]">{url}</span>
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                toast({ title: "Tautan disalin", tone: "success" });
              } catch {
                toast({ title: "Salin manual", body: url });
              }
            }}
            className="inline-flex h-9 items-center gap-1.5 rounded-full bg-accent px-3.5 text-[13px] font-semibold text-on-accent"
          >
            <Copy className="h-3.5 w-3.5" /> Salin
          </button>
          {typeof navigator !== "undefined" && "share" in navigator && (
            <button type="button" onClick={() => void navigator.share({ title: sesi.nama, text: "Belajar bareng di rumahku di Zavora", url }).catch(() => {})} aria-label="Bagikan tautan" className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-tint">
              <Share2 className="h-4 w-4" />
            </button>
          )}
        </div>
        {tuan && (
          <>
            <form
              className="mt-5 flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (handle.trim()) void undangKe(handle);
              }}
            >
              <label htmlFor="undang-handle" className="sr-only">
                Handle teman
              </label>
              <input id="undang-handle" value={handle} onChange={(e) => setHandle(e.target.value)} placeholder="@handle teman" className="h-10 min-w-0 flex-1 rounded-full border border-line bg-surface px-4 text-[13px] outline-none focus:border-accent" />
              <button type="submit" disabled={!handle.trim()} className="h-10 rounded-full bg-accent px-4 text-[13px] font-semibold text-on-accent disabled:opacity-40">
                Undang
              </button>
            </form>
            {daftar.length > 0 && (
              <>
                <p className="eyebrow mt-5 text-faint">Teman</p>
                <ul className="mt-2 max-h-[260px] space-y-1 overflow-y-auto">
                  {daftar.map((t) => {
                    const st = statusOf(t.handle);
                    return (
                      <li key={t.handle} className="flex items-center gap-3 rounded-xl px-2 py-1.5 hover:bg-tint">
                        <Avatar handle={t.handle} size={32} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-[13px] font-semibold">{t.name}</span>
                          <span className="block text-[11px] text-faint">@{t.handle}</span>
                        </span>
                        {st && st !== "ditolak" ? (
                          <span className="text-[12px] font-semibold text-muted">{STATUS[st]}</span>
                        ) : (
                          <button type="button" onClick={() => void undangKe(t.handle)} className="h-8 rounded-full bg-tint px-3 text-[12px] font-semibold hover:bg-accent hover:text-on-accent">
                            Undang
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </>
        )}
      </div>
    </Sheet>
  );
}

function Saklar({ on, label, sub, onClick, icon }: { on: boolean; label: string; sub: string; onClick: () => void; icon?: ReactNode }) {
  return (
    <button type="button" role="switch" aria-checked={on} onClick={onClick} className="flex w-full items-center gap-3 rounded-xl px-2 py-2 text-left hover:bg-white/5">
      <span className="min-w-0 flex-1">
        <span className="flex items-center gap-1.5 text-[13px] font-semibold">
          {icon}
          {label}
        </span>
        <span className="block text-[11px] text-white/45">{sub}</span>
      </span>
      <span className={cn("relative h-6 w-10 shrink-0 rounded-full transition-colors", on ? "sh-tombol" : "bg-white/15")}>
        <span className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform", on ? "translate-x-[18px]" : "translate-x-0.5")} />
      </span>
    </button>
  );
}

/** Setelan tuan rumah: nama, kunci pintu, hening saat fokus, siapa boleh mengatur timer. */
export function Pengaturan({ i = 0, onRumah }: { i?: number; onRumah: (patch: { nama?: string; kunci?: boolean }) => void }) {
  const sesi = useStudio((s) => s.sesiRumah);
  const rumah = useStudio((s) => s.rumah);
  const toast = useUI((s) => s.toast);
  const [nama, setNama] = useState<string | null>(null);
  if (!sesi || rumah?.peran !== "tuan") return null;
  const atur = async (patch: { nama?: string; kunci?: boolean }) => {
    try {
      await rumahApi.atur(sesi.kode, patch);
      onRumah(patch);
    } catch (e) {
      toast({ title: (e as Error).message });
    }
  };
  return (
    <Kartu i={i} label="Setelan rumah">
      <JudulKartu>Setelan rumah</JudulKartu>
      <form
        className="mt-3 flex items-center gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          const v = (nama ?? "").trim();
          if (v && v !== sesi.nama) void atur({ nama: v });
          setNama(null);
        }}
      >
        <label htmlFor="ubah-nama-rumah" className="sr-only">
          Nama rumah
        </label>
        <input id="ubah-nama-rumah" value={nama ?? sesi.nama} onChange={(e) => setNama(e.target.value)} maxLength={40} className="h-9 min-w-0 flex-1 rounded-full border border-white/12 bg-black/20 px-3.5 text-[13px] outline-none focus:border-[color:var(--sh-accent)]" />
        {nama != null && nama.trim() !== sesi.nama && (
          <button type="submit" className="h-9 rounded-full px-3 text-[12px] font-semibold sh-tombol">
            Simpan
          </button>
        )}
      </form>
      <div className="mt-2 space-y-0.5">
        <Saklar on={sesi.kunci} icon={sesi.kunci ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />} label="Kunci pintu" sub={sesi.kunci ? "Tamu baru mengetuk dulu" : "Siapa pun dengan tautan langsung masuk"} onClick={() => void atur({ kunci: !sesi.kunci })} />
        <Saklar on={!!rumah.hening} label="Hening saat fokus" sub="Obrolan dikunci selama fase fokus" onClick={() => kirim({ atur: { hening: !rumah.hening } })} />
        <Saklar on={!!rumah.bebasTimer} label="Semua boleh atur timer" sub="Bukan hanya tuan rumah" onClick={() => kirim({ atur: { bebasTimer: !rumah.bebasTimer } })} />
      </div>
    </Kartu>
  );
}
