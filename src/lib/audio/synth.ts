"use client";

import type { AudioMeta } from "@/lib/core/types";
import { rng } from "@/lib/utils";

/**
 * Mesin musik: karya dengan `audio.src` diputar dari rekaman aslinya, sisanya
 * "dimainkan" prosedural dari metadata (BPM, kunci, progresi, timbre). Kalau
 * rekaman gagal dimuat, lagu lanjut di mesin prosedural supaya tidak hening.
 */

export type Stem = "Drum" | "Bass" | "Keys" | "Vokal";

const PROGRESSIONS: number[][][] = [
  // 0: A minor, Am7 Fmaj7 Cmaj7 G6
  [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62, 64]],
  // 1: D major, D Bm7 Gmaj7 A
  [[50, 54, 57, 62], [47, 50, 54, 57], [43, 47, 50, 54], [45, 49, 52, 57]],
  // 2: F minor, Fm Db Ab Eb
  [[53, 56, 60, 65], [49, 53, 56, 61], [44, 48, 51, 56], [51, 55, 58, 63]],
  // 3: G major, G Em C D
  [[55, 59, 62, 67], [52, 55, 59, 64], [48, 52, 55, 60], [50, 54, 57, 62]],
];

const PENTA: number[][] = [
  [69, 72, 74, 76, 79, 81],
  [74, 76, 78, 81, 83, 86],
  [65, 68, 70, 72, 75, 77],
  [67, 69, 71, 74, 76, 79],
];

const mtof = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

export class Synth {
  ctx: AudioContext | null = null;
  master!: GainNode;
  analyser!: AnalyserNode;
  private filter!: BiquadFilterNode;
  private stems = new Map<Stem, GainNode>();
  private noiseBuf!: AudioBuffer;
  private crackle: AudioBufferSourceNode | null = null;
  private timer: number | null = null;
  private meta: AudioMeta | null = null;
  private seed = 1;
  private startedAt = 0;
  private offset = 0;
  private nextTime = 0;
  private step = 0;
  private audioEl: HTMLAudioElement | null = null;
  private streamGain!: GainNode;
  private streaming = false;
  playing = false;

  private ensure() {
    if (this.ctx) return this.ctx;
    const Ctx = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new Ctx();
    this.ctx = ctx;
    this.master = ctx.createGain();
    this.master.gain.value = 0.55;
    this.filter = ctx.createBiquadFilter();
    this.filter.type = "lowpass";
    this.filter.frequency.value = 2400;
    this.filter.Q.value = 0.4;
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 3;
    this.analyser = ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.master.connect(this.filter).connect(comp).connect(this.analyser).connect(ctx.destination);
    this.streamGain = ctx.createGain();
    this.streamGain.gain.value = 0.9;
    this.streamGain.connect(this.analyser);
    for (const s of ["Drum", "Bass", "Keys", "Vokal"] as Stem[]) {
      const g = ctx.createGain();
      g.connect(this.master);
      this.stems.set(s, g);
    }
    const len = ctx.sampleRate * 2;
    this.noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return ctx;
  }

  get position() {
    if (this.streaming && this.audioEl) return this.audioEl.currentTime;
    if (!this.ctx || !this.playing) return this.offset;
    return this.offset + (this.ctx.currentTime - this.startedAt);
  }

  private element(ctx: AudioContext) {
    if (this.audioEl) return this.audioEl;
    const a = new Audio();
    a.crossOrigin = "anonymous";
    a.preload = "auto";
    ctx.createMediaElementSource(a).connect(this.streamGain);
    a.addEventListener("ended", () => {
      this.playing = false;
      this.streaming = false;
      this.offset = this.meta?.durationSec ?? 0;
      this.onEnd?.();
    });
    a.addEventListener("error", () => {
      if (!this.streaming || !this.meta) return;
      this.streaming = false;
      this.play({ ...this.meta, src: undefined }, this.seed, this.offset);
    });
    this.audioEl = a;
    return a;
  }

  private playStream(meta: AudioMeta, ctx: AudioContext, from: number) {
    const a = this.element(ctx);
    this.crackle?.stop();
    this.crackle = null;
    this.master.gain.cancelScheduledValues(ctx.currentTime);
    this.master.gain.setValueAtTime(0.0001, ctx.currentTime);
    if (a.src !== meta.src) a.src = meta.src!;
    this.streaming = true;
    this.playing = true;
    this.offset = from;
    const start = () => {
      a.currentTime = from;
      void a.play().catch(() => {});
    };
    if (a.readyState >= 1) start();
    else a.addEventListener("loadedmetadata", start, { once: true });
  }

  play(meta: AudioMeta, seed: number, from = 0) {
    const ctx = this.ensure();
    void ctx.resume();
    this.stopScheduler();
    this.seed = seed;
    if (meta.src) {
      this.meta = meta;
      return this.playStream(meta, ctx, from);
    }
    if (this.streaming) this.audioEl?.pause();
    this.streaming = false;
    this.meta = meta;
    this.seed = seed;
    this.offset = from;
    this.startedAt = ctx.currentTime;
    this.nextTime = ctx.currentTime + 0.05;
    const spb = 60 / meta.bpm / 2; // langkah 1/8
    this.step = Math.floor(from / spb);
    this.filter.frequency.setTargetAtTime(meta.timbre === "lofi" ? 1900 : meta.timbre === "synth" ? 5200 : 3800, ctx.currentTime, 0.1);
    this.master.gain.cancelScheduledValues(ctx.currentTime);
    this.master.gain.setValueAtTime(0.0001, ctx.currentTime);
    this.master.gain.exponentialRampToValueAtTime(0.55, ctx.currentTime + 0.4);
    this.startCrackle(meta.timbre === "lofi");
    this.playing = true;
    this.timer = window.setInterval(() => this.schedule(), 25);
  }

  pause() {
    if (!this.ctx) return;
    this.offset = this.position;
    this.playing = false;
    if (this.streaming) {
      this.audioEl?.pause();
      this.streaming = false;
      return;
    }
    this.stopScheduler();
    const t = this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(t);
    this.master.gain.setTargetAtTime(0.0001, t, 0.08);
    this.crackle?.stop(t + 0.3);
    this.crackle = null;
  }

  seek(sec: number) {
    if (!this.meta) return;
    if (this.streaming && this.audioEl) {
      this.audioEl.currentTime = sec;
      this.offset = sec;
    } else if (this.playing) this.play(this.meta, this.seed, sec);
    else this.offset = sec;
  }

  setStem(stem: Stem, on: boolean) {
    const g = this.stems.get(stem);
    if (g && this.ctx) g.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, 0.05);
  }

  /** Cuplikan pendek untuk Mood Pad / Galaksi (fade in, berhenti sendiri). */
  preview(meta: AudioMeta, seed: number, seconds = 6) {
    this.play(meta, seed, 8);
    window.setTimeout(() => this.playing && this.offset === 8 && this.pause(), seconds * 1000);
  }

  private stopScheduler() {
    if (this.timer) window.clearInterval(this.timer);
    this.timer = null;
  }

  private startCrackle(on: boolean) {
    if (!this.ctx) return;
    this.crackle?.stop();
    this.crackle = null;
    if (!on) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;
    const hp = this.ctx.createBiquadFilter();
    hp.type = "highpass";
    hp.frequency.value = 3000;
    const g = this.ctx.createGain();
    g.gain.value = 0.012;
    src.connect(hp).connect(g).connect(this.master);
    src.start();
    this.crackle = src;
  }

  private schedule() {
    const ctx = this.ctx;
    const meta = this.meta;
    if (!ctx || !meta) return;
    const spb = 60 / meta.bpm / 2;
    while (this.nextTime < ctx.currentTime + 0.12) {
      const pos = this.offset + (this.nextTime - this.startedAt);
      if (pos >= meta.durationSec) {
        this.pause();
        this.offset = meta.durationSec;
        this.onEnd?.();
        return;
      }
      this.playStep(this.step, this.nextTime, meta, spb);
      // swing ringan untuk lo-fi
      const swing = meta.timbre === "lofi" && this.step % 2 === 0 ? spb * 0.12 : meta.timbre === "lofi" ? -spb * 0.12 : 0;
      this.nextTime += spb + swing;
      this.step++;
    }
  }

  onEnd?: () => void;

  private playStep(step: number, t: number, meta: AudioMeta, spb: number) {
    const prog = PROGRESSIONS[meta.progression % PROGRESSIONS.length];
    const bar = Math.floor(step / 8);
    const inBar = step % 8;
    const chord = prog[bar % prog.length];
    const section = Math.floor(bar / 8) % 3; // intro/verse/chorus terasa berbeda
    const r = rng(this.seed * 977 + bar * 31 + inBar);

    // Keys / pad
    if (meta.timbre === "acoustic") {
      const arp = [0, 1, 2, 3, 2, 1, 2, 3];
      this.pluck(mtof(chord[arp[inBar]] + 12), t, 1.4, 0.16, "Keys");
      if (inBar === 0) this.pluck(mtof(chord[0] - 12), t, 2.2, 0.2, "Bass");
    } else if (meta.timbre === "keroncong") {
      if (inBar % 2 === 1) chord.forEach((n) => this.pluck(mtof(n + 12), t, 0.25, 0.06, "Keys"));
      if (inBar === 0 || inBar === 4) this.pluck(mtof(chord[0] - 12), t, 0.8, 0.22, "Bass");
      if (inBar === 2 || inBar === 6) this.pluck(mtof(chord[2] - 12), t, 0.6, 0.14, "Bass");
    } else {
      if (inBar === 0) chord.forEach((n, i) => this.pad(mtof(n), t, spb * 8, meta.timbre === "synth" ? "sawtooth" : "triangle", i === 0 ? 0.06 : 0.045));
      if (inBar === 0 || inBar === 3 || inBar === 6) this.pad(mtof(chord[0] - 24), t, spb * 2.6, "sine", 0.22, "Bass");
      if (meta.timbre === "synth" && inBar % 1 === 0) this.pluck(mtof(chord[inBar % 4] + 12), t, 0.2, 0.05, "Keys");
    }

    // Drum
    if (meta.timbre !== "acoustic") {
      const four = meta.timbre === "synth";
      if (inBar === 0 || (four && inBar === 4) || (!four && inBar === 5 && section > 0)) this.kick(t);
      if (inBar === 4 && section > 0 && meta.timbre !== "keroncong") this.snare(t);
      if (section > 0 || meta.timbre === "keroncong") this.hat(t, inBar % 2 === 0 ? 0.05 : 0.025);
    }

    // "Vokal": lead sederhana dari pentatonik, hanya di bagian tengah
    if (section === 1 || section === 2) {
      const scale = PENTA[meta.progression % PENTA.length];
      if (r() > (section === 2 ? 0.45 : 0.62)) {
        const note = scale[Math.floor(r() * scale.length)];
        this.voice(mtof(note), t, spb * (r() > 0.5 ? 2 : 1), meta.timbre);
      }
    }
  }

  private out(stem: Stem) {
    return this.stems.get(stem)!;
  }

  private pad(freq: number, t: number, dur: number, type: OscillatorType, vol: number, stem: Stem = "Keys") {
    const ctx = this.ctx!;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.08);
    g.gain.setTargetAtTime(0.0001, t + dur * 0.8, dur * 0.2);
    g.connect(this.out(stem));
    for (const det of [-6, 6]) {
      const o = ctx.createOscillator();
      o.type = type;
      o.frequency.value = freq;
      o.detune.value = det;
      o.connect(g);
      o.start(t);
      o.stop(t + dur + 0.5);
    }
  }

  private pluck(freq: number, t: number, dur: number, vol: number, stem: Stem) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = "triangle";
    o.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.out(stem));
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  private voice(freq: number, t: number, dur: number, timbre: AudioMeta["timbre"]) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.type = timbre === "synth" ? "square" : "sine";
    o.frequency.setValueAtTime(freq * 0.985, t);
    o.frequency.exponentialRampToValueAtTime(freq, t + 0.06);
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.2;
    const lg = ctx.createGain();
    lg.gain.value = 4;
    lfo.connect(lg).connect(o.frequency);
    const g = ctx.createGain();
    const v = timbre === "synth" ? 0.03 : 0.07;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(v, t + 0.05);
    g.gain.setTargetAtTime(0.0001, t + dur * 0.7, dur * 0.25);
    o.connect(g).connect(this.out("Vokal"));
    o.start(t);
    lfo.start(t);
    o.stop(t + dur + 0.4);
    lfo.stop(t + dur + 0.4);
  }

  private kick(t: number) {
    const ctx = this.ctx!;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(130, t);
    o.frequency.exponentialRampToValueAtTime(42, t + 0.14);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.5, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
    o.connect(g).connect(this.out("Drum"));
    o.start(t);
    o.stop(t + 0.35);
  }

  private noise(t: number, dur: number, vol: number, type: BiquadFilterType, freq: number) {
    const ctx = this.ctx!;
    const s = ctx.createBufferSource();
    s.buffer = this.noiseBuf;
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.out("Drum"));
    s.start(t, Math.random());
    s.stop(t + dur + 0.02);
  }

  private snare(t: number) {
    this.noise(t, 0.18, 0.16, "bandpass", 1800);
  }

  private hat(t: number, vol: number) {
    this.noise(t, 0.05, vol, "highpass", 7000);
  }
}

let instance: Synth | null = null;
export function getSynth() {
  if (!instance) instance = new Synth();
  return instance;
}

/** Puncak waveform deterministik (pengganti audiowaveform peaks). */
export function waveformPeaks(seed: number, n: number): number[] {
  const r = rng(seed * 13 + 7);
  const peaks: number[] = [];
  let v = 0.4;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const section = t < 0.12 ? 0.35 : t < 0.45 ? 0.7 : t < 0.55 ? 0.45 : t < 0.88 ? 0.95 : 0.4;
    v += (r() - 0.5) * 0.35;
    v = Math.max(0.15, Math.min(1, v * 0.7 + section * 0.3 + Math.sin(i * 0.9) * 0.05));
    peaks.push(Math.round(Math.max(0.08, Math.min(1, v * section * 1.15 + r() * 0.12)) * 1000) / 1000);
  }
  return peaks;
}
