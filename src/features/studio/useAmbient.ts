"use client";

import { useEffect } from "react";
import { create } from "zustand";

export type AmbientKind = "hujan" | "kipas" | "kafe" | "halaman";

/** Suasana prosedural: derau yang dibentuk, bukan rekaman atau musik AI. */
function buildBuffer(ctx: AudioContext, kind: AmbientKind) {
  const len = ctx.sampleRate * 4;
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let last = 0;
    let rustle = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      if (kind === "hujan") d[i] = last * 3.2 + (Math.random() < 0.0006 ? (Math.random() - 0.5) * 0.6 : 0);
      else if (kind === "kipas") d[i] = last * 5.5;
      else if (kind === "halaman") {
        // Ruang baca: dengung sangat pelan, sesekali kertas dibalik (desis pendek yang meluruh).
        if (Math.random() < 0.000035) rustle = 1;
        rustle *= 0.99965;
        d[i] = last * 1.1 + w * rustle * 0.22;
      } else d[i] = last * 2.4 + (Math.random() < 0.00018 ? (Math.random() - 0.5) * 0.9 : 0);
    }
  }
  return buf;
}

const SHAPE: Record<AmbientKind, { type: BiquadFilterType; freq: number; gain: number }> = {
  hujan: { type: "lowpass", freq: 1800, gain: 0.35 },
  kipas: { type: "lowpass", freq: 420, gain: 0.5 },
  kafe: { type: "bandpass", freq: 900, gain: 0.32 },
  halaman: { type: "bandpass", freq: 2600, gain: 0.4 },
};

/** Pilihan suara dibagi ke seluruh halaman (denah ikut hujan bila suara hujan menyala). */
const useAmbientStore = create<{ kind: AmbientKind | null; set: (k: AmbientKind | null) => void }>()((set) => ({
  kind: null,
  set: (kind) => set({ kind }),
}));

export function useAmbient() {
  const kind = useAmbientStore((s) => s.kind);
  const set = useAmbientStore((s) => s.set);
  return { kind, toggle: (k: AmbientKind) => set(kind === k ? null : k), set };
}

/**
 * Mesin suara. Dipasang sekali per jendela: suara hanya berbunyi di jendela
 * tempat tombolnya ditekan (pilihan suara tidak ikut BroadcastChannel).
 */
export function useAmbientEngine() {
  const kind = useAmbientStore((s) => s.kind);
  useEffect(() => {
    if (!kind) return;
    const ctx = new AudioContext();
    const src = ctx.createBufferSource();
    src.buffer = buildBuffer(ctx, kind);
    src.loop = true;
    const f = ctx.createBiquadFilter();
    f.type = SHAPE[kind].type;
    f.frequency.value = SHAPE[kind].freq;
    const g = ctx.createGain();
    g.gain.value = 0;
    g.gain.linearRampToValueAtTime(SHAPE[kind].gain, ctx.currentTime + 0.6);
    src.connect(f).connect(g).connect(ctx.destination);
    src.start();
    return () => {
      src.stop();
      void ctx.close();
    };
  }, [kind]);
  // Keluar dari halaman: matikan suara supaya tidak menyala lagi saat kembali.
  useEffect(() => () => useAmbientStore.getState().set(null), []);
}
