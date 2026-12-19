"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { ArrowRight, Copy, DoorOpen, KeyRound, Lock, MessageCircle, Unlock, UserPlus } from "lucide-react";
import { Avatar } from "@/components/ui/primitives";
import { useAuthAction } from "@/lib/stores/intent";
import { useSession } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";
import { JudulKartu, Kartu } from "../suasana/Panggung";
import { kodeDari, rumahApi, tautanRumah, type Ringkas } from "./api";

/**
 * Segmen Rumah: rumahmu (atau tombol membangunnya), undangan dari teman,
 * rumah yang pernah kamu masuki, dan kolom untuk menempel tautan rumah teman.
 */

const LABEL = { diundang: "Undangan baru", anggota: "Penghuni", mengetuk: "Menunggu dibukakan", ditolak: "Ditolak" } as const;

function RumahKecil({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 120 100" className={className} aria-hidden>
      <motion.polygon points="10,48 60,8 110,48" fill="var(--sh-accent)" initial={{ y: -18, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ type: "spring", stiffness: 160, damping: 12, delay: 0.15 }} />
      <motion.rect x="22" y="46" width="76" height="48" rx="3" fill="#f4efe2" initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} style={{ originY: 1 }} transition={{ duration: 0.4 }} />
      <rect x="32" y="58" width="22" height="18" rx="2" fill="#2c2418" />
      <rect x="34" y="60" width="18" height="14" fill="var(--sh-accent)" opacity="0.7" />
      <rect x="66" y="60" width="20" height="34" rx="2" fill="#7a4e2a" />
      <circle cx="82" cy="78" r="1.8" fill="var(--sh-accent)" />
      <rect x="84" y="16" width="10" height="20" fill="#7a4e2a" />
    </svg>
  );
}

function Tamu() {
  const run = useAuthAction();
  return (
    <Kartu className="mx-auto mt-6 flex max-w-2xl flex-col items-center px-6 py-10 text-center">
      <RumahKecil className="h-24 w-28" />
      <h2 className="mt-4 font-display text-[2rem] italic leading-tight">Rumah untuk belajar bareng teman.</h2>
      <p className="mt-2 max-w-md text-[14px] text-white/60">Meja belajar dan meja kerja, obrolan, dan timer yang kalian atur sendiri. Tamu yang belum diundang mengetuk pintu dulu.</p>
      <button type="button" onClick={() => run({ type: "buka-rumah", kode: null, to: "rumahmu" })} className="mt-6 inline-flex h-11 items-center gap-2 rounded-full px-5 text-[14px] font-semibold sh-tombol">
        <KeyRound className="h-4 w-4" /> Masuk untuk punya rumah
      </button>
    </Kartu>
  );
}

const LANGKAH = [
  { icon: KeyRound, t: "Bangun rumahmu", d: "Satu rumah per akun, dengan meja belajar dan meja kerja." },
  { icon: UserPlus, t: "Undang atau terima ketukan", d: "Teman yang diundang langsung masuk. Yang lain mengetuk pintu, kamu yang memutuskan." },
  { icon: MessageCircle, t: "Belajar bareng, ngobrol", d: "Timer bersama yang kamu atur, obrolan yang bisa dikunci selama fokus." },
];

export function RumahHub() {
  const user = useSession((s) => s.user);
  const mode = useSession((s) => s.mode);
  const router = useRouter();
  const toast = useUI((s) => s.toast);
  const [data, setData] = useState<Ringkas | null>(null);
  const [galat, setGalat] = useState<string | null>(null);
  const [nama, setNama] = useState("");
  const [tempel, setTempel] = useState("");
  const [sibuk, setSibuk] = useState(false);

  const muat = useCallback(async () => {
    try {
      setData(await rumahApi.ringkas());
      setGalat(null);
    } catch (e) {
      setGalat((e as Error).message);
    }
  }, []);

  useEffect(() => {
    if (!user || mode === "unknown") return;
    const t = window.setTimeout(() => void muat(), 0);
    return () => window.clearTimeout(t);
  }, [user, mode, muat]);

  if (!user) return <Tamu />;

  const bangun = async () => {
    setSibuk(true);
    try {
      const { rumah } = await rumahApi.buat(nama.trim() || undefined);
      router.push(`/studio-hours/rumah/${rumah.kode}`);
    } catch (e) {
      toast({ title: (e as Error).message });
      setSibuk(false);
    }
  };

  const salin = async (kode: string) => {
    try {
      await navigator.clipboard.writeText(tautanRumah(kode));
      toast({ title: "Tautan rumah disalin", body: "Teman yang membukanya akan mengetuk pintumu.", tone: "success" });
    } catch {
      toast({ title: "Salin manual", body: tautanRumah(kode) });
    }
  };

  const rumah = data?.rumah;
  const ketuk = data?.anggota.filter((a) => a.status === "mengetuk") ?? [];
  const lain = data?.undangan ?? [];

  return (
    <div className="mt-2">
      <div className="max-w-3xl">
        <p className="eyebrow text-white/50">Studio Hours · rumah</p>
        <h1 className="mt-2 font-display text-[clamp(2.6rem,7vw,5rem)] italic leading-[0.92] tracking-[-0.03em]">
          Rumah<span className="sh-aksen">.</span>
        </h1>
        <p className="mt-3 max-w-xl text-[15px] leading-relaxed text-white/70">Belajar bareng teman yang kamu pilih. Meja belajar untuk mengerjakan tugas, meja kerja untuk proyek, dan sofa untuk istirahat sambil ngobrol.</p>
      </div>

      {galat && <p className="mt-6 rounded-xl bg-[#ff6b6b]/15 px-4 py-3 text-[13px] text-[#ffb3b3]">{galat}</p>}

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div className="space-y-4">
          <div data-tur="rumahmu">
          <Kartu i={1} className="overflow-hidden">
            <JudulKartu aside={rumah ? (rumah.kunci ? "pintu terkunci" : "pintu terbuka") : undefined}>Rumahmu</JudulKartu>
            {!data ? (
              <div className="mt-4 h-28 animate-pulse rounded-xl bg-white/5" />
            ) : rumah ? (
              <div className="mt-4 flex flex-wrap items-center gap-5">
                <RumahKecil className="h-24 w-28 shrink-0" />
                <div className="min-w-0 flex-1">
                  <p className="font-display text-[1.7rem] italic leading-tight">{rumah.nama}</p>
                  <p className="mt-1 flex items-center gap-1.5 text-[12px] text-white/50">
                    {rumah.kunci ? <Lock className="h-3.5 w-3.5" /> : <Unlock className="h-3.5 w-3.5" />} {rumah.kunci ? "Tamu baru mengetuk dulu" : "Siapa pun dengan tautan langsung masuk"} · <span className="tabular">{data.anggota.filter((a) => a.status === "anggota").length}</span> penghuni
                  </p>
                  {ketuk.length > 0 && (
                    <p className="mt-2 inline-flex items-center gap-2 rounded-full bg-[color:var(--sh-accent)]/15 px-3 py-1 text-[12px] font-semibold sh-aksen">
                      <DoorOpen className="h-3.5 w-3.5" /> {ketuk.length} orang mengetuk pintumu
                    </p>
                  )}
                  <div className="mt-4 flex flex-wrap gap-2">
                    <Link href={`/studio-hours/rumah/${rumah.kode}`} className="inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-semibold sh-tombol">
                      Masuk rumah <ArrowRight className="h-4 w-4" />
                    </Link>
                    <button type="button" onClick={() => void salin(rumah.kode)} className="inline-flex h-10 items-center gap-2 rounded-full border border-white/15 px-4 text-[13px] font-semibold hover:bg-white/10">
                      <Copy className="h-4 w-4" /> Salin tautan
                    </button>
                  </div>
                </div>
              </div>
            ) : (
              <form
                className="mt-4"
                onSubmit={(e) => {
                  e.preventDefault();
                  void bangun();
                }}
              >
                <div className="flex flex-wrap items-center gap-5">
                  <RumahKecil className="h-24 w-28 shrink-0 opacity-70" />
                  <div className="min-w-0 flex-1">
                    <label htmlFor="nama-rumah" className="text-[13px] font-semibold text-white/80">
                      Nama rumahmu
                    </label>
                    <input id="nama-rumah" value={nama} onChange={(e) => setNama(e.target.value)} maxLength={40} placeholder={`Rumah ${user.name.split(" ")[0]}`} className="mt-1.5 h-11 w-full rounded-full border border-white/15 bg-black/20 px-4 text-[14px] outline-none placeholder:text-white/35 focus:border-[color:var(--sh-accent)]" />
                    <button type="submit" disabled={sibuk} className="mt-3 inline-flex h-10 items-center gap-2 rounded-full px-4 text-[13px] font-semibold sh-tombol disabled:opacity-50">
                      <KeyRound className="h-4 w-4" /> {sibuk ? "Membangun…" : "Bangun rumah"}
                    </button>
                  </div>
                </div>
              </form>
            )}
          </Kartu>
          </div>

          <div data-tur="rumah-teman">
          <Kartu i={2}>
            <JudulKartu aside={lain.length ? `${lain.length}` : undefined}>Rumah teman</JudulKartu>
            {lain.length ? (
              <ul className="mt-3 divide-y divide-white/8">
                {lain.map((u) => (
                  <li key={u.kode} className="flex items-center gap-3 py-3">
                    <Avatar handle={u.pemilik.handle} size={36} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-semibold">{u.nama}</span>
                      <span className="block truncate text-[12px] text-white/50">
                        milik {u.pemilik.name} · <span className={cn(u.status === "diundang" && "sh-aksen font-semibold")}>{LABEL[u.status]}</span>
                      </span>
                    </span>
                    <Link href={`/studio-hours/rumah/${u.kode}`} className={cn("inline-flex h-9 shrink-0 items-center rounded-full px-3.5 text-[12px] font-semibold", u.status === "mengetuk" ? "border border-white/15 hover:bg-white/10" : "sh-tombol")}>
                      {u.status === "mengetuk" ? "Ketuk lagi" : "Masuk"}
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-3 text-[13px] text-white/50">Belum ada undangan. Minta tautan rumah ke temanmu, atau tempel di bawah.</p>
            )}
            <form
              className="mt-4 flex items-center gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                const kode = kodeDari(tempel);
                if (!kode) return toast({ title: "Tautan atau kode rumah tidak dikenali" });
                router.push(`/studio-hours/rumah/${kode}`);
              }}
            >
              <label htmlFor="tempel-rumah" className="sr-only">
                Tautan atau kode rumah teman
              </label>
              <input id="tempel-rumah" value={tempel} onChange={(e) => setTempel(e.target.value)} placeholder="Tempel tautan rumah teman" className="h-10 min-w-0 flex-1 rounded-full border border-white/15 bg-black/20 px-4 text-[13px] outline-none placeholder:text-white/35 focus:border-[color:var(--sh-accent)]" />
              <button type="submit" disabled={!tempel.trim()} className="h-10 rounded-full bg-white/10 px-4 text-[13px] font-semibold hover:bg-white/15 disabled:opacity-30">
                Ketuk
              </button>
            </form>
          </Kartu>
          </div>
        </div>

        <Kartu i={3}>
          <JudulKartu>Cara kerjanya</JudulKartu>
          <ol className="mt-4 space-y-4">
            {LANGKAH.map((l, n) => (
              <motion.li key={l.t} className="flex gap-3.5" initial={{ opacity: 0, x: 10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + n * 0.12 }}>
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[color:var(--sh-accent)]/15 sh-aksen">
                  <l.icon className="h-4 w-4" />
                </span>
                <span>
                  <span className="block text-[14px] font-semibold">
                    <span className="tabular mr-1.5 text-white/35">{n + 1}.</span>
                    {l.t}
                  </span>
                  <span className="block text-[13px] text-white/55">{l.d}</span>
                </span>
              </motion.li>
            ))}
          </ol>
          <p className="mt-5 rounded-lg bg-black/20 px-3 py-2.5 text-[12px] text-white/45">Tempat umum tetap ada untuk belajar bareng orang asing, tanpa obrolan. Rumah untuk teman.</p>
        </Kartu>
      </div>
    </div>
  );
}
