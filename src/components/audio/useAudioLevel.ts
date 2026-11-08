"use client";

import { useEffect, type RefObject } from "react";
import { getSynth } from "@/lib/audio/synth";
import { prefersReducedMotion } from "@/lib/utils";

/**
 * Menulis level audio langsung ke CSS variable (--amp, --bass) pada elemen,
 * 60×/detik tanpa re-render React. Dipakai nuansa musik & bar hidup.
 */
export function useAudioLevel(ref: RefObject<HTMLElement | null>, active: boolean) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reset = () => {
      el.style.setProperty("--amp", "0");
      el.style.setProperty("--bass", "0");
    };
    const an = getSynth().analyser;
    if (!active || !an || prefersReducedMotion()) return reset();
    const buf = new Uint8Array(an.frequencyBinCount);
    let raf = 0;
    let amp = 0;
    let bass = 0;
    const tick = () => {
      an.getByteFrequencyData(buf);
      let lo = 0;
      let all = 0;
      for (let i = 0; i < buf.length; i++) {
        all += buf[i];
        if (i < 6) lo += buf[i];
      }
      amp = amp * 0.82 + (all / buf.length / 255) * 0.18 * 2.2;
      bass = bass * 0.7 + (lo / 6 / 255) * 0.3;
      el.style.setProperty("--amp", Math.min(1, amp).toFixed(3));
      el.style.setProperty("--bass", Math.min(1, bass).toFixed(3));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      reset();
    };
  }, [ref, active]);
}

/** Bucket frekuensi untuk bar hidup; ditulis langsung ke style tiap bar. */
export function useLiveBars(refs: RefObject<(HTMLElement | null)[]>, active: boolean) {
  useEffect(() => {
    const bars = refs.current;
    const an = getSynth().analyser;
    if (!bars) return;
    const rest = () => bars.forEach((b, i) => b && (b.style.transform = `scaleY(${0.12 + ((i * 7) % 5) * 0.03})`));
    if (!active || !an || prefersReducedMotion()) return rest();
    const buf = new Uint8Array(an.frequencyBinCount);
    let raf = 0;
    const tick = () => {
      an.getByteFrequencyData(buf);
      const n = bars.length;
      // skala log sederhana: bar kiri = bass, kanan = treble
      for (let i = 0; i < n; i++) {
        const a = Math.floor(Math.pow(i / n, 1.6) * (buf.length * 0.7));
        const b = Math.max(a + 1, Math.floor(Math.pow((i + 1) / n, 1.6) * (buf.length * 0.7)));
        let v = 0;
        for (let j = a; j < b; j++) v += buf[j];
        const el = bars[i];
        if (el) el.style.transform = `scaleY(${Math.max(0.08, Math.min(1, v / (b - a) / 255 * 1.25)).toFixed(3)})`;
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      rest();
    };
  }, [refs, active]);
}
