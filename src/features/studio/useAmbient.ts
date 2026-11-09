"use client";

import { useEffect, useState } from "react";

export type AmbientKind = "hujan" | "kipas" | "kafe";

/** Suasana prosedural: derau yang dibentuk, bukan rekaman atau musik AI. */
function buildBuffer(ctx: AudioContext, kind: AmbientKind) {
  const len = ctx.sampleRate * 4;
  const buf = ctx.createBuffer(2, len, ctx.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      last = (last + 0.02 * w) / 1.02;
      if (kind === "hujan") d[i] = last * 3.2 + (Math.random() < 0.0006 ? (Math.random() - 0.5) * 0.6 : 0);
      else if (kind === "kipas") d[i] = last * 5.5;
      else d[i] = last * 2.4 + (Math.random() < 0.00018 ? (Math.random() - 0.5) * 0.9 : 0);
    }
  }
  return buf;
}

const SHAPE: Record<AmbientKind, { type: BiquadFilterType; freq: number; gain: number }> = {
  hujan: { type: "lowpass", freq: 1800, gain: 0.35 },
  kipas: { type: "lowpass", freq: 420, gain: 0.5 },
  kafe: { type: "bandpass", freq: 900, gain: 0.32 },
};

/** Suara hanya berbunyi di jendela tempat tombolnya ditekan. */
export function useAmbient() {
  const [kind, setKind] = useState<AmbientKind | null>(null);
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
  return { kind, toggle: (k: AmbientKind) => setKind((c) => (c === k ? null : k)) };
}
