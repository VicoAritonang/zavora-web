"use client";

import { useStudio } from "./store";
import { kirim } from "./useStudioRoom";

/**
 * Siapa yang boleh menyentuh timer. Tempat umum: tidak ada (jadwal milik
 * tempat). Rumah: tuan rumah, atau semua penghuni bila tuan rumah
 * membebaskannya. Perintah dikirim ke Durable Object, yang memutuskan lagi.
 */
export function bolehAtur(s: Pick<ReturnType<typeof useStudio.getState>, "mode" | "rumah">) {
  if (s.mode !== "rumah" || !s.rumah) return false;
  return s.rumah.peran === "tuan" || (s.rumah.peran === "anggota" && s.rumah.bebasTimer);
}

export function useBolehAtur() {
  return useStudio((s) => bolehAtur(s));
}

export const timer = {
  mulai: () => kirim({ timer: { aksi: "mulai" } }),
  jeda: () => kirim({ timer: { aksi: "jeda" } }),
  ulang: () => kirim({ timer: { aksi: "ulang" } }),
  atur: (fokus: number, istirahat: number) => kirim({ timer: { aksi: "atur", fokus, istirahat } }),
  /** Spasi: mulai/jeda bila boleh. */
  alih: () => {
    const s = useStudio.getState();
    if (!bolehAtur(s)) return false;
    if (s.status === "jalan") timer.jeda();
    else timer.mulai();
    return true;
  },
};

export const DURASI = [
  { fokus: 25, istirahat: 5, label: "25 / 5" },
  { fokus: 50, istirahat: 10, label: "50 / 10" },
  { fokus: 90, istirahat: 20, label: "90 / 20" },
] as const;
