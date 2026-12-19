"use client";

import { useEffect } from "react";
import { Bell, BellOff, BookOpen, CloudRain, Coffee, Expand, Leaf, MonitorUp, Pause, PictureInPicture2, Play, RotateCcw, TrainFront, Wind } from "lucide-react";
import { isTempatId, jadwalTempat, tempatOf, type TempatId } from "@/lib/studio/protocol";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";
import { DURASI, timer, useBolehAtur } from "./kendali";
import { formatLeft, pad, phaseLabel, TimerRing, useSlowNow } from "./parts";
import { useStudio } from "./store";
import { JudulKartu, Kartu, useSuasana } from "./suasana/Panggung";
import { useNotifyPref } from "./TabKit";
import { useAmbient, type AmbientKind } from "./useAmbient";

/**
 * Kartu waktu: cincin timer, tugas, dan kendali. Di tempat umum tidak ada
 * tombol mulai/jeda: jadwal milik tempat dan sama untuk semua orang. Di rumah,
 * tuan rumah (atau semua penghuni bila dibebaskan) mengatur timer bersama.
 */

const SOUNDS: { id: AmbientKind; label: string; icon: typeof CloudRain }[] = [
  { id: "halaman", label: "Halaman", icon: BookOpen },
  { id: "kafe", label: "Kafe", icon: Coffee },
  { id: "angin", label: "Angin", icon: Leaf },
  { id: "rel", label: "Rel", icon: TrainFront },
  { id: "hujan", label: "Hujan", icon: CloudRain },
  { id: "kipas", label: "Kipas", icon: Wind },
];

export interface Tools {
  onLayar: () => void;
  onPip: () => void;
  pipSupported: boolean;
  pipOpen: boolean;
}

interface ScreenDetails {
  screens: { isPrimary: boolean; availLeft: number; availTop: number; availWidth: number; availHeight: number }[];
  currentScreen: unknown;
}

/** Buka di layar lain bila browser mengizinkan; bila tidak, jendela biasa yang bisa diseret. */
async function openSecondMonitor(onBlocked: () => void) {
  let features = "popup,width=1280,height=760";
  try {
    const w = window as unknown as { getScreenDetails?: () => Promise<ScreenDetails> };
    if (w.getScreenDetails) {
      const d = await w.getScreenDetails();
      const other = d.screens.find((s) => s !== d.currentScreen && !s.isPrimary) ?? d.screens.find((s) => s !== d.currentScreen);
      if (other) features = `popup,left=${other.availLeft},top=${other.availTop},width=${other.availWidth},height=${other.availHeight}`;
    }
  } catch {}
  if (!window.open("/studio-hours/monitor", "zavora-monitor", features)) onBlocked();
}

function Jam() {
  const left = useStudio((s) => s.left);
  const total = useStudio((s) => s.total);
  const phase = useStudio((s) => s.phase);
  const status = useStudio((s) => s.status);
  const mode = useStudio((s) => s.mode);
  const time = formatLeft(left);
  useEffect(() => {
    const title = document.title;
    return () => {
      document.title = title;
    };
  }, []);
  useEffect(() => {
    if (status === "jalan") document.title = `${time} · ${phase === "fokus" ? "Fokus" : "Istirahat"} · Zavora`;
  }, [time, status, phase]);
  return (
    <div className="relative mt-3">
      <TimerRing progress={status === "siap" ? 0 : 1 - left / total} tone={phase} className="h-[210px] w-[210px] xl:h-[230px] xl:w-[230px]" />
      <div className="absolute inset-0 flex flex-col items-center justify-center" role="timer" aria-live="off" aria-label={`Sisa ${Math.floor(left / 60)} menit ${left % 60} detik`}>
        <span className="tabular text-[3.4rem] font-light leading-none tracking-[-0.04em] xl:text-[3.8rem]">{time}</span>
        <span className="mt-2 text-[13px] text-white/55">{phaseLabel(status, phase, mode)}</span>
      </div>
    </div>
  );
}

/** Kendali timer rumah: mulai/jeda/ulang dan durasi. Tampil hanya bagi yang boleh. */
function KendaliRumah() {
  const boleh = useBolehAtur();
  const status = useStudio((s) => s.status);
  const t = useStudio((s) => s.timer);
  const oleh = useStudio((s) => s.timer.oleh);
  const tuan = useStudio((s) => s.sesiRumah?.pemilik.name);
  if (!boleh)
    return (
      <p className="mt-4 max-w-[30ch] text-[12px] text-white/50">
        Timer rumah diatur {tuan ? tuan.split(" ")[0] : "tuan rumah"}
        {oleh ? ` · terakhir oleh ${oleh.split(" ")[0]}` : ""}. Kamu ikut iramanya.
      </p>
    );
  const running = status === "jalan";
  return (
    <>
      <div className="mt-4 flex items-center justify-center gap-2">
        <button type="button" onClick={running ? timer.jeda : timer.mulai} className="inline-flex h-11 items-center gap-2 rounded-full px-6 text-[15px] font-semibold sh-tombol">
          {running ? <Pause className="h-4 w-4 fill-current" /> : <Play className="h-4 w-4 fill-current" />} {running ? "Jeda" : status === "jeda" ? "Lanjut" : "Mulai"}
        </button>
        <button type="button" onClick={timer.ulang} disabled={status === "siap"} aria-label="Ulangi" className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-white/15 hover:bg-white/10 disabled:opacity-30">
          <RotateCcw className="h-4 w-4" />
        </button>
      </div>
      <div className="mt-3 flex items-center gap-1" role="group" aria-label="Durasi fokus dan istirahat">
        {DURASI.map((d) => (
          <button key={d.label} type="button" disabled={running} onClick={() => timer.atur(d.fokus, d.istirahat)} aria-pressed={t.fokus === d.fokus && t.istirahat === d.istirahat} className="sh-pil tabular h-8 rounded-full border border-transparent px-3 text-[12px] font-semibold text-white/55 transition-colors hover:text-white disabled:opacity-40">
            {d.label}
          </button>
        ))}
      </div>
    </>
  );
}

/** Jadwal tempat: blok fokus/istirahat tiga jam ke depan, dengan penanda "sekarang". */
export function JadwalTempat({ tempat }: { tempat: TempatId }) {
  const now = useSlowNow(15_000);
  const offset = useStudio((s) => s.serverOffset);
  const t = tempatOf(tempat);
  if (now == null) return <div className="h-[74px]" />;
  const nowS = now + offset;
  const span = 3 * 3_600_000;
  const cycle = (t.fokus + t.istirahat) * 60_000;
  const start = nowS - (nowS % cycle);
  const blocks: { at: number; len: number; fokus: boolean }[] = [];
  for (let at = start; at < nowS + span; at += cycle) {
    blocks.push({ at, len: t.fokus * 60_000, fokus: true });
    blocks.push({ at: at + t.fokus * 60_000, len: t.istirahat * 60_000, fokus: false });
  }
  const from = start;
  const to = start + span;
  const x = (ms: number) => `${Math.max(0, Math.min(100, ((ms - from) / (to - from)) * 100))}%`;
  const j = jadwalTempat(tempat, nowS);
  const next = new Date(nowS + j.left * 1000);
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-2 text-[12px]">
        <span className="font-semibold text-white/75">
          Jadwal {t.name}: fokus {t.fokus} · istirahat {t.istirahat} menit
        </span>
        <span className="tabular text-white/45">
          {j.phase === "fokus" ? "Istirahat" : "Fokus"} berikutnya pukul {pad(next.getHours())}.{pad(next.getMinutes())}
        </span>
      </div>
      <div className="relative mt-2 h-7 overflow-hidden rounded-full bg-black/25" aria-hidden>
        {blocks.map((b) => (
          <span key={b.at} className="absolute inset-y-1 rounded-full" style={{ left: x(b.at), width: `calc(${x(b.at + b.len)} - ${x(b.at)} - 2px)`, background: b.fokus ? "color-mix(in srgb, var(--sh-accent) 55%, transparent)" : "rgb(95 211 162 / 0.45)" }} />
        ))}
        <span className="absolute inset-y-0 w-[2px] bg-white shadow-[0_0_10px_#fff]" style={{ left: x(nowS) }} />
      </div>
      <p className="mt-1.5 text-[11px] text-white/40">Jadwal ini milik tempat, bukan milik siapa pun. Semua orang di {t.name.toLowerCase()} fokus dan istirahat bersamaan.</p>
    </div>
  );
}

function Alat({ tools }: { tools: Tools }) {
  const notify = useNotifyPref();
  const sound = useAmbient();
  const toast = useUI((s) => s.toast);
  const s = useSuasana();
  return (
    <div data-tur="alat-tab">
      <div className="mt-4 flex flex-wrap items-center justify-center gap-1.5" role="group" aria-label="Suara latar">
        {SOUNDS.map(({ id, label, icon: Icon }) => (
          <button key={id} type="button" onClick={() => sound.toggle(id)} aria-pressed={sound.kind === id} className={cn("sh-pil inline-flex h-8 items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-semibold transition-colors", sound.kind === id ? "" : "border-white/12 text-white/70 hover:bg-white/10", s.suara === id && sound.kind !== id && "border-[color:var(--sh-accent)]/40")}>
            <Icon className="h-3.5 w-3.5" /> {label}
          </button>
        ))}
      </div>
      <div className="mt-2 flex flex-wrap items-center justify-center gap-1.5">
        <button type="button" onClick={tools.onLayar} title="Mode Layar (L)" className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/10 px-2.5 text-[12px] font-semibold transition-colors hover:bg-white/15">
          <Expand className="h-3.5 w-3.5" /> Mode Layar
        </button>
        {tools.pipSupported && (
          <button type="button" onClick={tools.onPip} aria-pressed={tools.pipOpen} title="Timer mengambang di atas aplikasi lain (M)" className="sh-pil inline-flex h-8 items-center gap-1.5 rounded-full border border-transparent bg-white/10 px-2.5 text-[12px] font-semibold transition-colors hover:bg-white/15">
            <PictureInPicture2 className="h-3.5 w-3.5" /> Mengambang
          </button>
        )}
        <button
          type="button"
          onClick={() => void openSecondMonitor(() => toast({ title: "Jendela diblokir browser", body: "Izinkan pop-up untuk situs ini, lalu coba lagi." }))}
          className="inline-flex h-8 items-center gap-1.5 rounded-full bg-white/10 px-2.5 text-[12px] font-semibold transition-colors hover:bg-white/15"
        >
          <MonitorUp className="h-3.5 w-3.5" /> Monitor kedua
        </button>
        <button
          type="button"
          aria-pressed={notify.on}
          title="Kabari saat fase berganti meski tab ini tidak dibuka"
          onClick={async () => {
            const r = await notify.toggle();
            if (r === "denied") toast({ title: "Notifikasi diblokir", body: "Izinkan notifikasi untuk situs ini di pengaturan browser." });
            else if (r === "unsupported") toast({ title: "Browser ini belum mendukung notifikasi" });
            else if (r === "on") toast({ title: "Kamu akan dikabari saat fase berganti", tone: "success" });
          }}
          className="sh-pil inline-flex h-8 items-center gap-1.5 rounded-full border border-transparent bg-white/10 px-2.5 text-[12px] font-semibold transition-colors hover:bg-white/15"
        >
          {notify.on ? <Bell className="h-3.5 w-3.5" /> : <BellOff className="h-3.5 w-3.5" />} Kabari aku
        </button>
      </div>
    </div>
  );
}

export function KartuWaktu({ tools, i = 0 }: { tools: Tools; i?: number }) {
  const task = useStudio((s) => s.task);
  const sesi = useStudio((s) => s.sesi);
  const mode = useStudio((s) => s.mode);
  const room = useStudio((s) => s.room);
  const setTask = useStudio((s) => s.setTask);
  const finish = useStudio((s) => s.finish);
  const boleh = useBolehAtur();
  const s = useSuasana();
  return (
    <Kartu i={i} className="flex flex-col items-center text-center">
      <JudulKartu>
        <span className="sh-aksen">{s.nama}</span> · {sesi > 0 ? `${sesi} sesi hari ini` : "sesi pertama"}
      </JudulKartu>
      <Jam />
      <input
        value={task}
        onChange={(e) => setTask(e.target.value)}
        maxLength={80}
        placeholder={mode === "tempat" ? "Sedang mengerjakan apa?" : "Belajar/kerja apa hari ini?"}
        aria-label="Sedang mengerjakan"
        className="mt-5 h-11 w-full rounded-full border border-white/15 bg-black/20 px-5 text-center text-[14px] outline-none placeholder:text-white/35 focus:border-[color:var(--sh-accent)]"
      />
      {mode === "rumah" ? <KendaliRumah /> : <p className="mt-3 max-w-[32ch] text-[12px] text-white/50">{isTempatId(room) ? s.aturan : ""}. Kamu cukup duduk; jadwalnya jalan sendiri.</p>}
      <Alat tools={tools} />
      <button type="button" onClick={finish} className="mt-3 h-8 rounded-full px-3 text-[12px] font-semibold text-white/50 hover:text-white">
        Selesai untuk hari ini
      </button>
      <p className="mt-1 text-[11px] text-white/35">
        {boleh && (
          <>
            <kbd className="rounded bg-white/10 px-1">Spasi</kbd> mulai/jeda · <kbd className="rounded bg-white/10 px-1">R</kbd> ulangi ·{" "}
          </>
        )}
        <kbd className="rounded bg-white/10 px-1">L</kbd> layar
        {tools.pipSupported && (
          <>
            {" "}
            · <kbd className="rounded bg-white/10 px-1">M</kbd> mengambang
          </>
        )}
      </p>
    </Kartu>
  );
}
