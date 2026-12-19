"use client";

import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useState } from "react";
import { ArrowLeft, BookOpen, KeyRound, Laptop } from "lucide-react";
import { TurTombol } from "@/components/tur/TurTombol";
import { Avatar } from "@/components/ui/primitives";
import { useAuthAction } from "@/lib/stores/intent";
import { useSession } from "@/lib/stores/session";
import { cn } from "@/lib/utils";
import { Adegan } from "../adegan/Adegan";
import { Kopi, PapanTempel, Peregangan, TargetHariIni } from "../alat";
import { DaftarSesi } from "../DaftarSesi";
import { useStudio } from "../store";
import { JudulKartu, Kartu, Panggung, useSuasana } from "../suasana/Panggung";
import { useStudioShell } from "../StudioHours";
import { TIKET_MS } from "@/lib/studio/tiket";
import { KartuWaktu } from "../Waktu";
import { rumahApi } from "./api";
import { Obrolan } from "./Obrolan";
import { Pengaturan, Penghuni, useAnggota } from "./Penghuni";

/**
 * Di dalam rumah: meja belajar dan meja kerja, penghuni dan pintu, obrolan,
 * timer bersama. Masuk dengan tiket dari API (peran: tuan/anggota/ketuk);
 * yang mengetuk menunggu di depan pintu sampai tuan rumah membukakan.
 */

type Muat = { tahap: "muat" } | { tahap: "masuk" } | { tahap: "galat"; status: number; pesan: string };

function useMasuk(kode: string) {
  const user = useSession((s) => s.user);
  const mode = useSession((s) => s.mode);
  const [st, setSt] = useState<Muat>({ tahap: "muat" });
  const ambil = useCallback(async () => {
    try {
      const t = await rumahApi.tiket(kode);
      useStudio.getState().masukRumah({ kode: t.rumah.kode, nama: t.rumah.nama, pemilik: t.rumah.pemilik, kunci: t.rumah.kunci, tiket: t.tiket, aku: t.aku });
      setSt({ tahap: "masuk" });
    } catch (e) {
      setSt({ tahap: "galat", status: (e as { status?: number }).status ?? 500, pesan: (e as Error).message });
    }
  }, [kode]);
  useEffect(() => {
    if (!user || mode === "unknown") return;
    const t = window.setTimeout(() => void ambil(), 0);
    // Tiket berlaku 6 jam; tab Studio Hours bisa terbuka seharian.
    const iv = window.setInterval(() => void ambil(), TIKET_MS - 15 * 60_000);
    return () => {
      window.clearTimeout(t);
      window.clearInterval(iv);
    };
  }, [user, mode, ambil]);
  // Keluar dari halaman rumah: kembali ke tempat umum terakhir (lepas kursi rumah).
  useEffect(() => () => useStudio.getState().keluarRumah(), []);
  return { st, ulang: ambil, user };
}

function MejaSwitch() {
  const zone = useStudio((s) => s.zone);
  const setZone = useStudio((s) => s.setZone);
  return (
    <div data-tur="meja" className="flex items-center gap-1 rounded-full bg-black/30 p-1 backdrop-blur" role="group" aria-label="Pilih meja">
      {([
        ["belajar", "Meja belajar", BookOpen],
        ["kerja", "Meja kerja", Laptop],
      ] as const).map(([id, label, Icon]) => (
        <button key={id} type="button" aria-pressed={zone === id} onClick={() => setZone(id)} className={cn("relative inline-flex h-9 items-center gap-1.5 rounded-full px-4 text-[13px] font-semibold transition-colors", zone === id ? "text-[#0b0a10]" : "text-white/65 hover:text-white")}>
          {zone === id && <motion.span layoutId="meja" className="absolute inset-0 rounded-full sh-tombol" transition={{ type: "spring", stiffness: 380, damping: 32 }} />}
          <Icon className="relative h-4 w-4" />
          <span className="relative">{label}</span>
        </button>
      ))}
    </div>
  );
}

/** Depan pintu: pintu poligon yang diketuk, menunggu tuan rumah. */
function Pintu({ ditolak }: { ditolak?: boolean }) {
  const sesi = useStudio((s) => s.sesiRumah);
  const s = useSuasana();
  return (
    <div className="mx-auto flex max-w-lg flex-col items-center pt-10 text-center">
      <div className={cn("relative", !ditolak && "sh-ketuk")}>
        <svg viewBox="0 0 160 220" className="h-56 w-auto" aria-hidden>
          <polygon points="10,214 10,30 80,4 150,30 150,214" fill="#3a2717" />
          <rect x="34" y="44" width="92" height="170" rx="4" fill="#7a4e2a" />
          <rect x="44" y="58" width="72" height="62" rx="3" fill="#6a4224" />
          <rect x="44" y="132" width="72" height="70" rx="3" fill="#6a4224" />
          <circle cx="112" cy="130" r="5" fill={s.accent} />
          <rect x="60" y="20" width="40" height="14" rx="3" fill={s.accent} opacity="0.8" />
        </svg>
        {!ditolak && (
          <motion.span aria-hidden className="absolute -right-6 top-24 text-[28px]" animate={{ rotate: [0, -24, 0, -24, 0] }} transition={{ duration: 1, repeat: Infinity, repeatDelay: 1.2 }}>
            ✊
          </motion.span>
        )}
      </div>
      {ditolak ? (
        <>
          <p className="mt-6 font-display text-[2rem] italic">Pintunya belum dibukakan.</p>
          <p className="mt-2 text-[14px] text-white/60">Tuan rumah {sesi?.pemilik.name ?? ""} tidak membukakan pintu kali ini. Masih banyak tempat umum untuk belajar.</p>
        </>
      ) : (
        <>
          <p className="mt-6 font-display text-[2rem] italic" role="status">
            Tok, tok. Mengetuk pintu {sesi?.nama}…
          </p>
          <p className="mt-2 text-[14px] text-white/60">
            <span className="inline-flex items-center gap-1.5 align-middle">
              <Avatar handle={sesi?.pemilik.handle ?? ""} size={20} /> {sesi?.pemilik.name}
            </span>{" "}
            akan melihat ketukanmu. Kalau sedang tidak di rumah, ketukanmu tercatat dan kamu bisa kembali nanti.
          </p>
        </>
      )}
      <Link href="/studio-hours" className="mt-8 inline-flex h-10 items-center gap-2 rounded-full border border-white/15 px-4 text-[13px] font-semibold hover:bg-white/10">
        Ke tempat umum dulu
      </Link>
    </div>
  );
}

function Galat({ status, pesan, onUlang }: { status: number; pesan: string; onUlang: () => void }) {
  return (
    <Kartu className="mx-auto mt-10 max-w-lg text-center">
      <p className="font-display text-[1.8rem] italic">{status === 404 ? "Rumah ini tidak ditemukan." : status === 403 ? "Pintunya belum dibukakan." : "Rumahnya belum bisa dibuka."}</p>
      <p className="mt-2 text-[14px] text-white/60">{pesan}</p>
      <div className="mt-6 flex justify-center gap-2">
        {status >= 500 && (
          <button type="button" onClick={onUlang} className="h-10 rounded-full px-4 text-[13px] font-semibold sh-tombol">
            Coba lagi
          </button>
        )}
        <Link href="/studio-hours?segmen=rumah" className="inline-flex h-10 items-center rounded-full border border-white/15 px-4 text-[13px] font-semibold hover:bg-white/10">
          Kembali
        </Link>
      </div>
    </Kartu>
  );
}

function PerluMasuk({ kode }: { kode: string }) {
  const run = useAuthAction();
  return (
    <Kartu className="mx-auto mt-10 max-w-lg text-center">
      <p className="font-display text-[1.8rem] italic">Siapa yang mengetuk?</p>
      <p className="mt-2 text-[14px] text-white/60">Masuk dulu supaya tuan rumah tahu siapa yang berdiri di depan pintunya.</p>
      <button type="button" onClick={() => run({ type: "buka-rumah", kode, to: "rumah ini" })} className="mt-6 inline-flex h-11 items-center gap-2 rounded-full px-5 text-[14px] font-semibold sh-tombol">
        <KeyRound className="h-4 w-4" /> Masuk & ketuk pintu
      </button>
    </Kartu>
  );
}

function DiDalam({ tools }: { tools: ReturnType<typeof useStudioShell>["tools"] }) {
  const sesi = useStudio((s) => s.sesiRumah)!;
  const zone = useStudio((s) => s.zone);
  const room = useStudio((s) => s.room);
  const tuan = useStudio((s) => s.rumah?.peran === "tuan");
  const anggota = useAnggota(sesi.kode, tuan);
  const s = useSuasana();
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="max-w-3xl">
          <p className="eyebrow text-white/50">
            Rumah {sesi.pemilik.handle === sesi.aku.handle ? "kamu" : sesi.pemilik.name}
          </p>
          <h1 className="mt-1 font-display text-[clamp(2.4rem,6vw,4.4rem)] italic leading-[0.95] tracking-[-0.03em]">
            {Array.from(sesi.nama).map((ch, n) => (
              <motion.span key={`${sesi.nama}-${n}`} className="inline-block" style={{ color: n === 0 ? s.accent : undefined }} initial={{ opacity: 0, y: 26, rotate: -6 }} animate={{ opacity: 1, y: 0, rotate: 0 }} transition={{ delay: 0.2 + n * 0.035, type: "spring", stiffness: 170, damping: 15 }}>
                {ch === " " ? "\u00a0" : ch}
              </motion.span>
            ))}
          </h1>
          <AnimatePresence mode="wait">
            <motion.p key={s.id} className="mt-3 max-w-xl text-[15px] text-white/70" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              {s.salam}
            </motion.p>
          </AnimatePresence>
        </div>
        <MejaSwitch />
      </div>
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[auto_1fr] xl:grid-cols-[minmax(0,1fr)_360px]">
        {/* HP: timer → denah, obrolan, penghuni → daftar sesi. Desktop: dua kolom. */}
        <div data-tur="waktu" className="lg:col-start-2 lg:row-start-1">
          <KartuWaktu tools={tools} i={1} />
        </div>
        <div className="min-w-0 space-y-4 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <div data-tur="adegan">
            <Adegan room={room} />
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
            <div data-tur="obrolan">
              <Obrolan i={2} />
            </div>
            <div className="space-y-4">
              <div data-tur="penghuni">
                <Penghuni i={3} anggota={anggota} />
              </div>
              <div data-tur="setelan">
              <Pengaturan i={4} onRumah={(p) => useStudio.setState((st) => (st.sesiRumah ? { sesiRumah: { ...st.sesiRumah, ...p } } : {}))} />
              </div>
            </div>
          </div>
          {zone === "kerja" ? (
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
              <PapanTempel kode={sesi.kode} i={5} />
              <Kopi i={6} />
            </div>
          ) : (
            <div className="grid grid-cols-[minmax(0,1fr)] gap-4 md:grid-cols-2">
              <TargetHariIni i={5} />
              <Peregangan i={6} />
            </div>
          )}
        </div>
        <div className="space-y-4 lg:col-start-2 lg:row-start-2">
          <DaftarSesi />
          <Kartu i={7}>
            <JudulKartu>Meja {zone === "kerja" ? "kerja" : "belajar"}</JudulKartu>
            <p className="mt-2 text-[13px] text-white/55">{zone === "kerja" ? "Untuk proyek dan tenggat: papan tempel dan kopi ada di sini." : "Untuk tugas dan bacaan: target hari ini dan peregangan ada di sini."} Pindah meja kapan saja; temanmu melihatmu pindah.</p>
          </Kartu>
        </div>
      </div>
    </>
  );
}

export function RumahView({ kode }: { kode: string }) {
  const { st, ulang, user } = useMasuk(kode);
  const { tools, overlays } = useStudioShell();
  const zone = useStudio((s) => s.zone);
  const rumah = useStudio((s) => s.rumah);
  const room = useStudio((s) => s.room);
  const hadir = useStudio((s) => new Set(s.peers.map((p) => p.handle ?? p.id)).size);
  const masuk = st.tahap === "masuk" && room === `rumah-${kode}`;
  return (
    <Panggung id={zone === "kerja" ? "kerja" : "belajar"}>
      <header className="relative mx-auto flex max-w-[1320px] flex-wrap items-center justify-between gap-3 px-[clamp(22px,6vw,88px)] pb-4 pt-[clamp(54px,7vw,72px)]">
        <Link href="/studio-hours?segmen=rumah" className="inline-flex h-10 items-center gap-2 rounded-full bg-black/30 px-3.5 text-sm font-semibold backdrop-blur hover:bg-black/45">
          <ArrowLeft className="h-4 w-4" /> Studio Hours
        </Link>
        {masuk && rumah && !rumah.menunggu && !rumah.ditolak && (
          <span className="flex items-center gap-3">
            <p className="flex items-center gap-2 text-[13px] text-white/60">
              <span className="h-2 w-2 rounded-full bg-[#5fd3a2] motion-safe:animate-[pulse-dot_2s_infinite]" />
              <span className="tabular">{hadir}</span> di rumah
            </p>
            <TurTombol id="rumah" className="bg-black/30 text-white backdrop-blur" />
          </span>
        )}
      </header>
      <main id="konten" className="relative mx-auto max-w-[1320px] px-[clamp(22px,6vw,88px)] pb-24">
        {!user ? (
          <PerluMasuk kode={kode} />
        ) : st.tahap === "galat" ? (
          <Galat status={st.status} pesan={st.pesan} onUlang={() => void ulang()} />
        ) : !masuk || !rumah ? (
          <div className="mx-auto mt-24 h-10 w-10 animate-spin rounded-full border-2 border-white/15 border-t-[color:var(--sh-accent)]" role="status" aria-label="Membuka pintu" />
        ) : rumah.ditolak ? (
          <Pintu ditolak />
        ) : rumah.menunggu ? (
          <Pintu />
        ) : (
          <DiDalam tools={tools} />
        )}
      </main>
      {overlays}
    </Panggung>
  );
}
