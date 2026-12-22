import type { TrendVibe } from "@/lib/core/types";
import { CARD_SELECTOR } from "@/lib/theme/world-transition";

/**
 * Cuaca di atas halaman. Berbeda dari TrendFx (hiasan di dalam panggung
 * Trend), partikel di sini tahu letak kartu: hujan memercik di tepi atasnya,
 * salju menumpuk, daun dan konfeti mendarat lalu terbang lagi. Kursor
 * mendorong angin dan menjadi payung saat hujan; klik memicu letupan kecil.
 *
 * Satu kanvas 2D, DPR 1, berhenti saat tab tersembunyi, dan mengurangi
 * dirinya sendiri bila perangkat kewalahan.
 */

export interface SetelanMesin {
  vibe: TrendVibe;
  skin: string;
  warna: string[];
  aksen: string;
  gelap: boolean;
  /** 1 tenang · 2 sedang · 3 meriah */
  kuat: 1 | 2 | 3;
  /** letupan sambutan dari titik ini (baru saja mengikuti Trend) */
  sambut?: { x: number; y: number } | null;
}

interface Atap {
  el: Element;
  x: number;
  y: number;
  w: number;
}

interface Dunia {
  W: number;
  H: number;
  t: number;
  dt: number;
  angin: number;
  gulir: number;
  mx: number;
  my: number;
  /** kecepatan kursor mendatar, untuk mendorong partikel ringan */
  mvx: number;
  atap: Atap[];
}

interface Cuaca {
  langkah: (c: CanvasRenderingContext2D, d: Dunia) => void;
  letup: (x: number, y: number, besar: boolean) => void;
  /** perangkat kewalahan: kurangi partikel */
  hemat: () => void;
}

const TAU = Math.PI * 2;
const acak = (a: number, b: number) => a + Math.random() * (b - a);
const pilih = <T,>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];

function pendar(warna: string, r: number) {
  const c = document.createElement("canvas");
  c.width = c.height = r * 2;
  const g = c.getContext("2d");
  if (g) {
    const x = g.createRadialGradient(r, r, 0, r, r, r);
    x.addColorStop(0, warna);
    x.addColorStop(0.25, `${warna}88`);
    x.addColorStop(1, `${warna}00`);
    g.fillStyle = x;
    g.fillRect(0, 0, r * 2, r * 2);
  }
  return c;
}

/** Atap yang dilewati garis jatuh dari y0 ke y1. */
function kenaAtap(d: Dunia, x: number, y0: number, y1: number): Atap | null {
  for (const a of d.atap) if (x > a.x + 6 && x < a.x + a.w - 6 && y0 <= a.y && y1 >= a.y) return a;
  return null;
}

// ── hujan ───────────────────────────────────────────────────────────

function hujan(s: SetelanMesin, n: number): Cuaca {
  type Tetes = { x: number; y: number; z: number; v: number; c: string };
  type Percik = { x: number; y: number; vx: number; vy: number; hidup: number };
  type Riak = { x: number; y: number; r: number; a: number };
  type Embun = { x: number; y: number; r: number; v: number; diam: number };
  let tetes: Tetes[] = Array.from({ length: Math.round(120 * n) }, () => ({ x: Math.random(), y: Math.random(), z: Math.random(), v: 0, c: pilih(s.warna) }));
  const percik: Percik[] = [];
  const riak: Riak[] = [];
  const embun: Embun[] = Array.from({ length: Math.round(5 * n) }, () => ({ x: Math.random(), y: Math.random(), r: acak(1.6, 3.8), v: 0, diam: acak(1, 8) }));
  let siap = false;
  let kilat = 0;
  let berikut = acak(9, 16);
  const PAYUNG = 54;
  const pecah = (x: number, y: number, k: number) => {
    if (percik.length > 160) return;
    for (let i = 0; i < k; i++) percik.push({ x, y, vx: acak(-60, 60), vy: acak(-110, -40), hidup: 0.32 });
  };
  return {
    langkah(c, d) {
      if (!siap) {
        for (const t of tetes) { t.x *= d.W; t.y *= d.H; }
        for (const e of embun) { e.x *= d.W; e.y *= d.H; }
        siap = true;
      }
      const miring = 0.1 + d.angin * 0.0022;
      c.lineCap = "round";
      for (const t of tetes) {
        const y0 = t.y;
        t.v = 520 + t.z * 760;
        t.y += t.v * d.dt - d.gulir * t.z * 0.6;
        t.x += t.v * miring * d.dt;
        const dekat = t.z > 0.55;
        const a = dekat ? kenaAtap(d, t.x, y0, t.y) : null;
        // kursor adalah payung: tetes pecah di lengkungnya, bagian bawahnya kering
        const dx = t.x - d.mx;
        const dy = t.y - d.my;
        const payung = dekat && d.mx > 0 && Math.abs(dx) < PAYUNG && dy < 0 && dx * dx + dy * dy < PAYUNG * PAYUNG;
        if (a || payung) {
          pecah(t.x, a ? a.y : t.y, payung ? 1 : 2);
          if (a && Math.random() < 0.3) riak.push({ x: t.x, y: a.y, r: 1, a: 0.5 });
          t.y = acak(-160, -10);
          t.x = acak(-80, d.W + 40);
          continue;
        }
        if (t.y > d.H) {
          if (dekat && Math.random() < 0.5) riak.push({ x: t.x, y: d.H - acak(2, 26), r: 1, a: 0.45 });
          t.y = acak(-160, -10);
          t.x = acak(-80, d.W + 40);
        } else if (t.y < -240) t.y = d.H;
        const p = 7 + t.z * 20;
        c.globalAlpha = (s.gelap ? 0.14 : 0.2) + t.z * 0.34;
        c.strokeStyle = t.c;
        c.lineWidth = 0.6 + t.z * 0.9;
        c.beginPath();
        c.moveTo(t.x, t.y);
        c.lineTo(t.x - p * miring, t.y - p);
        c.stroke();
      }
      c.strokeStyle = s.warna[0];
      for (let i = riak.length - 1; i >= 0; i--) {
        const r = riak[i];
        r.r += 34 * d.dt;
        r.a -= 1.1 * d.dt;
        if (r.a <= 0) { riak.splice(i, 1); continue; }
        c.globalAlpha = r.a * 0.7;
        c.lineWidth = 1;
        c.beginPath();
        c.ellipse(r.x, r.y, r.r, r.r * 0.3, 0, 0, TAU);
        c.stroke();
      }
      c.fillStyle = s.warna[1] ?? s.warna[0];
      for (let i = percik.length - 1; i >= 0; i--) {
        const p = percik[i];
        p.hidup -= d.dt;
        if (p.hidup <= 0) { percik.splice(i, 1); continue; }
        p.vy += 520 * d.dt;
        p.x += p.vx * d.dt;
        p.y += p.vy * d.dt;
        c.globalAlpha = Math.min(0.75, p.hidup * 2.4);
        c.beginPath();
        c.arc(p.x, p.y, 1.1, 0, TAU);
        c.fill();
      }
      // embun di kaca: diam, lalu tiba-tiba meluncur
      for (const e of embun) {
        e.diam -= d.dt;
        e.v = e.diam < 0 ? Math.min(110, e.v + 70 * d.dt) : 0;
        e.y += e.v * d.dt;
        if (e.y > d.H + 10) Object.assign(e, { x: acak(0, d.W), y: acak(-10, d.H * 0.5), r: acak(1.6, 3.8), v: 0, diam: acak(2, 12) });
        c.globalAlpha = s.gelap ? 0.4 : 0.5;
        c.fillStyle = s.warna[0];
        c.beginPath();
        c.arc(e.x, e.y, e.r, 0, TAU);
        c.fill();
        if (e.v > 4) {
          c.globalAlpha = 0.13;
          c.fillRect(e.x - e.r * 0.4, e.y - e.v * 0.5, e.r * 0.8, e.v * 0.5);
        }
        c.globalAlpha = 0.85;
        c.fillStyle = "#ffffff";
        c.beginPath();
        c.arc(e.x - e.r * 0.3, e.y - e.r * 0.35, e.r * 0.28, 0, TAU);
        c.fill();
      }
      // kilat sangat redup dan jarang: suasana, bukan kejutan
      if (s.gelap && s.skin === "badai-malam") {
        berikut -= d.dt;
        if (berikut < 0) { kilat = 1; berikut = acak(14, 28); }
        if (kilat > 0) {
          c.globalAlpha = kilat * 0.07;
          c.fillStyle = "#dfeaff";
          c.fillRect(0, 0, d.W, d.H);
          kilat -= d.dt * 1.3;
        }
      }
    },
    letup(x, y, besar) {
      for (let i = 0; i < (besar ? 5 : 2); i++) riak.push({ x, y, r: 1 + i * 7, a: 0.9 });
      pecah(x, y, besar ? 40 : 9);
    },
    hemat() { tetes = tetes.slice(0, tetes.length >> 1); },
  };
}

// ── malam seram ─────────────────────────────────────────────────────

function seram(s: SetelanMesin, n: number): Cuaca {
  type Kelelawar = { x: number; y: number; vx: number; vy: number; f: number; u: number; arah: number };
  type Bara = { x: number; y: number; f: number; u: number; v: number };
  let kawanan: Kelelawar[] = Array.from({ length: Math.round(3 * n) }, () => ({ x: Math.random(), y: Math.random() * 0.6, vx: 0, vy: 0, f: acak(0, TAU), u: acak(7, 15), arah: acak(0, TAU) }));
  let bara: Bara[] = Array.from({ length: Math.round(9 * n) }, () => ({ x: Math.random(), y: Math.random(), f: acak(0, TAU), u: acak(10, 26), v: acak(8, 26) }));
  const cahaya = s.warna.map((w) => pendar(w, 24));
  const sayap = s.gelap ? "#000000" : "#3b2a3f";
  const laba = { x: 0.86, y: 0, turun: 0, target: 0.3, jeda: 3 };
  let siap = false;
  const gambarKelelawar = (c: CanvasRenderingContext2D, k: Kelelawar, t: number) => {
    const kepak = Math.sin(t * 11 + k.f);
    const u = k.u;
    c.save();
    c.translate(k.x, k.y);
    c.scale(k.vx < 0 ? -1 : 1, 1);
    c.beginPath();
    c.moveTo(0, -u * 0.18);
    for (const a of [1, -1]) {
      c.quadraticCurveTo(a * u * 0.5, -u * (0.5 + kepak * 0.55), a * u * 1.25, -u * kepak * 0.55);
      c.quadraticCurveTo(a * u * 0.9, u * (0.16 - kepak * 0.12), a * u * 0.62, u * (0.1 - kepak * 0.1));
      c.quadraticCurveTo(a * u * 0.4, u * 0.34, 0, u * 0.3);
      c.lineTo(0, -u * 0.18);
    }
    c.fill();
    c.beginPath();
    c.ellipse(0, 0, u * 0.17, u * 0.32, 0, 0, TAU);
    c.moveTo(-u * 0.15, -u * 0.2); c.lineTo(-u * 0.11, -u * 0.48); c.lineTo(0, -u * 0.26);
    c.lineTo(u * 0.11, -u * 0.48); c.lineTo(u * 0.15, -u * 0.2);
    c.fill();
    c.restore();
  };
  return {
    langkah(c, d) {
      if (!siap) {
        for (const k of [...kawanan, ...bara]) { k.x *= d.W; k.y *= d.H; }
        siap = true;
      }
      c.globalCompositeOperation = s.gelap ? "lighter" : "source-over";
      for (const b of bara) {
        b.y -= b.v * d.dt + d.gulir * 0.3;
        b.x += (Math.sin(d.t * 0.7 + b.f) * 14 + d.angin * 0.3) * d.dt;
        if (b.y < -30) { b.y = d.H + 20; b.x = acak(0, d.W); }
        if (b.y > d.H + 40) b.y = -20;
        c.globalAlpha = (0.16 + 0.34 * Math.pow(0.5 + 0.5 * Math.sin(d.t * 1.7 + b.f), 2)) * (s.gelap ? 1 : 0.7);
        const g = cahaya[Math.floor(b.f * 10) % cahaya.length];
        c.drawImage(g, b.x - b.u / 2, b.y - b.u / 2, b.u, b.u);
      }
      c.globalCompositeOperation = "source-over";
      c.fillStyle = sayap;
      for (const k of kawanan) {
        k.arah += Math.sin(d.t * 0.8 + k.f) * d.dt * 1.8;
        k.vx += (Math.cos(k.arah) * 95 - k.vx) * d.dt * 1.3;
        k.vy += (Math.sin(k.arah) * 38 + (d.H * 0.28 - k.y) * 0.12 - k.vy) * d.dt * 1.3;
        const dx = k.x - d.mx, dy = k.y - d.my, j = Math.hypot(dx, dy);
        if (j < 150 && j > 1) { k.vx += (dx / j) * 640 * d.dt; k.vy += (dy / j) * 640 * d.dt; }
        k.x += k.vx * d.dt;
        k.y += k.vy * d.dt - d.gulir * 0.2;
        if (k.x < -50) k.x = d.W + 50; else if (k.x > d.W + 50) k.x = -50;
        if (k.y < -60 || k.y > d.H + 60) k.y = acak(20, d.H * 0.4);
        // tepi beraksen supaya kelelawar hitam tetap terlihat di latar malam
        if (s.gelap) {
          c.shadowColor = s.aksen;
          c.shadowBlur = 7;
        }
        c.globalAlpha = s.gelap ? 0.92 : 0.5;
        gambarKelelawar(c, k, d.t);
        c.shadowBlur = 0;
      }
      // laba-laba turun dari bilah atas, naik lagi bila didekati
      const lx = laba.x * d.W;
      laba.jeda -= d.dt;
      if (laba.jeda < 0) { laba.target = laba.target > 0 ? 0 : acak(0.18, 0.42); laba.jeda = acak(6, 13); if (laba.turun < 0.01) laba.x = acak(0.55, 0.97); }
      const ly = 64 + laba.turun * d.H;
      if (Math.hypot(lx - d.mx, ly - d.my) < 110) { laba.target = 0; laba.jeda = 6; }
      laba.turun += (laba.target - laba.turun) * Math.min(1, d.dt * (laba.target === 0 ? 3 : 0.8));
      if (laba.turun > 0.012) {
        const ayun = Math.sin(d.t * 1.1) * 7 * laba.turun * 2;
        c.globalAlpha = 0.55;
        c.strokeStyle = s.gelap ? "#d8d0e6" : "#6b5a70";
        c.lineWidth = 0.8;
        c.beginPath(); c.moveTo(lx, 64); c.quadraticCurveTo(lx, ly * 0.6, lx + ayun, ly); c.stroke();
        c.globalAlpha = 0.95;
        c.fillStyle = s.gelap ? "#1a1420" : "#3b2a3f";
        c.strokeStyle = s.gelap ? s.aksen : "#3b2a3f";
        c.lineWidth = 1.1;
        for (const a of [-1, 1]) for (let i = 0; i < 4; i++) {
          const gy = Math.sin(d.t * 4 + i) * 1.2;
          c.beginPath(); c.moveTo(lx + ayun, ly + 5); c.quadraticCurveTo(lx + ayun + a * 9, ly - 4 + i * 4 + gy, lx + ayun + a * 12, ly + 3 + i * 5 + gy); c.stroke();
        }
        c.beginPath(); c.ellipse(lx + ayun, ly + 8, 5, 6.4, 0, 0, TAU); c.fill(); c.stroke();
      }
    },
    letup(x, y, besar) {
      for (let i = 0; i < (besar ? 9 : 2); i++) {
        const a = acak(-Math.PI, 0);
        kawanan.push({ x, y, vx: Math.cos(a) * acak(200, 420), vy: Math.sin(a) * acak(160, 340), f: acak(0, TAU), u: acak(6, 13), arah: a });
      }
      const maks = Math.round(3 * n) + 10;
      if (kawanan.length > maks) kawanan = kawanan.slice(-maks);
    },
    hemat() { bara = bara.slice(0, bara.length >> 1); kawanan = kawanan.slice(0, 3); },
  };
}

// ── daun gugur & konfeti: jatuh, mendarat di kartu, terbang lagi ────

interface Lembar { x: number; y: number; vx: number; vy: number; rot: number; putar: number; f: number; u: number; c: string; diam: number; di: Atap | null; ox: number; sekali: boolean }

function lembaran(s: SetelanMesin, jumlah: number, gambar: (c: CanvasRenderingContext2D, l: Lembar, balik: number) => void, sifat: { jatuh: number; ayun: number; ukuran: [number, number] }): Cuaca {
  const baru = (awal: boolean): Lembar => ({ x: awal ? Math.random() : 0, y: awal ? Math.random() : -30, vx: 0, vy: 0, rot: acak(0, TAU), putar: acak(-1.6, 1.6), f: acak(0, TAU), u: acak(...sifat.ukuran), c: pilih(s.warna), diam: 0, di: null, ox: 0, sekali: false });
  let isi = Array.from({ length: jumlah }, () => baru(true));
  let siap = false;
  return {
    langkah(c, d) {
      if (!siap) {
        for (const l of isi) { l.x *= d.W; l.y *= d.H; }
        siap = true;
      }
      for (let i = isi.length - 1; i >= 0; i--) {
        const l = isi[i];
        if (l.di) {
          // menempel di tepi kartu sampai tertiup angin, kursor, atau halaman digulir cepat
          l.x = l.di.x + l.ox;
          l.y = l.di.y - 1;
          l.diam -= d.dt;
          const usik = Math.abs(l.x - d.mx) < 60 && Math.abs(l.y - d.my) < 40;
          if (l.diam < 0 || usik || Math.abs(d.angin) > 70 || Math.abs(d.gulir) > 34 || !d.atap.includes(l.di)) {
            l.di = null;
            l.vy = -acak(40, 130);
            l.vx = usik ? d.mvx * 0.4 + acak(-60, 60) : d.angin;
          }
        } else {
          const ayun = Math.sin(d.t * 1.3 + l.f);
          l.vx += (d.angin * 0.9 + ayun * sifat.ayun - l.vx) * d.dt * 1.7;
          l.vy += (sifat.jatuh * (0.7 + l.u / 22) + Math.cos(d.t * 1.7 + l.f) * 16 - l.vy) * d.dt * 1.9;
          const dx = l.x - d.mx, dy = l.y - d.my, j = Math.hypot(dx, dy);
          if (j < 110 && j > 1) { l.vx += ((dx / j) * 460 + d.mvx * 0.9) * d.dt; l.vy += (dy / j) * 460 * d.dt; }
          const y0 = l.y;
          l.x += l.vx * d.dt;
          l.y += l.vy * d.dt - d.gulir * 0.35;
          l.rot += (l.putar + ayun) * d.dt;
          const a = l.vy > 0 && l.u < 16 ? kenaAtap(d, l.x, y0, l.y) : null;
          if (a && Math.random() < 0.3) { l.di = a; l.ox = l.x - a.x; l.diam = acak(3, 11); }
          if (l.y > d.H + 40 || l.x < -90 || l.x > d.W + 90) {
            if (l.sekali) { isi.splice(i, 1); continue; }
            Object.assign(l, baru(false), { x: acak(-60, d.W + 60) });
          } else if (l.y < -120) l.y = d.H + 20;
        }
        const balik = l.di ? 0.55 : Math.cos(d.t * 2 + l.f);
        c.save();
        c.translate(l.x, l.y);
        c.rotate(l.di ? 0.2 + Math.sin(l.f) * 0.4 : l.rot);
        c.globalAlpha = 0.86;
        gambar(c, l, balik);
        c.restore();
      }
    },
    letup(x, y, besar) {
      for (let i = 0; i < (besar ? 70 : 9); i++) {
        const a = acak(0, TAU);
        const v = acak(80, besar ? 620 : 260);
        isi.push({ ...baru(false), x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, sekali: true });
      }
      if (isi.length > 220) isi = isi.slice(-220);
    },
    hemat() { isi = isi.slice(0, Math.ceil(isi.length / 2)); },
  };
}

/** Daun ketapang: lonjong melebar di ujung, bertulang tengah. */
function gambarDaun(c: CanvasRenderingContext2D, l: Lembar, balik: number) {
  const u = l.u;
  c.scale(1, 0.35 + Math.abs(balik) * 0.65);
  c.fillStyle = l.c;
  c.beginPath();
  c.moveTo(-u, 0);
  c.bezierCurveTo(-u * 0.5, -u * 0.62, u * 0.55, -u * 0.72, u, 0);
  c.bezierCurveTo(u * 0.55, u * 0.72, -u * 0.5, u * 0.62, -u, 0);
  c.fill();
  c.strokeStyle = "rgba(60,20,0,.32)";
  c.lineWidth = 0.9;
  c.beginPath();
  c.moveTo(-u * 1.35, 0); c.lineTo(u * 0.85, 0);
  for (const k of [-0.45, 0, 0.42]) { c.moveTo(u * k, 0); c.lineTo(u * (k + 0.26), -u * 0.36); c.moveTo(u * k, 0); c.lineTo(u * (k + 0.26), u * 0.36); }
  c.stroke();
}

function gambarKonfeti(c: CanvasRenderingContext2D, l: Lembar, balik: number) {
  const u = l.u;
  const jenis = Math.floor(l.f * 10) % 3;
  if (jenis === 2) {
    // bendera kecil bertangkai: merah di atas, putih di bawah
    c.fillStyle = "#e8283c";
    c.fillRect(0, -u * 0.6, u * 1.3, u * 0.42);
    c.fillStyle = "#ffffff";
    c.fillRect(0, -u * 0.18, u * 1.3, u * 0.42);
    c.strokeStyle = "rgba(120,80,40,.7)";
    c.lineWidth = 1.1;
    c.beginPath(); c.moveTo(0, -u * 0.7); c.lineTo(0, u * 1.1); c.stroke();
    return;
  }
  c.scale(1, 0.2 + Math.abs(balik) * 0.8);
  c.fillStyle = l.c;
  if (jenis === 1) { c.beginPath(); c.arc(0, 0, u * 0.42, 0, TAU); c.fill(); }
  else c.fillRect(-u * 0.55, -u * 0.32, u * 1.1, u * 0.64);
}

// ── salju: menumpuk di atas kartu ───────────────────────────────────

const KOLOM = 9;
function salju(s: SetelanMesin, n: number): Cuaca {
  type Serpih = { x: number; y: number; z: number; f: number; v: number };
  let serpih: Serpih[] = Array.from({ length: Math.round(60 * n) }, () => ({ x: Math.random(), y: Math.random(), z: Math.random(), f: acak(0, TAU), v: 0 }));
  const serbuk: { x: number; y: number; vx: number; vy: number; hidup: number }[] = [];
  const tumpuk = new Map<Element, Float32Array>();
  const putih = s.gelap ? "#ffffff" : "#fdfeff";
  const tepi = s.gelap ? `${s.warna[1] ?? "#d8eeff"}` : s.warna[0];
  const bola = pendar(s.gelap ? "#ffffff" : s.warna[0], 16);
  const MAKS = 9;
  let siap = false;
  return {
    langkah(c, d) {
      if (!siap) {
        for (const p of serpih) { p.x *= d.W; p.y *= d.H; }
        siap = true;
      }
      for (const p of serpih) {
        const y0 = p.y;
        p.v = 24 + p.z * 62;
        p.x += (Math.sin(d.t * 0.8 + p.f) * 16 + d.angin * (0.3 + p.z * 0.6)) * d.dt;
        p.y += p.v * d.dt - d.gulir * (0.15 + p.z * 0.4);
        const dx = p.x - d.mx, dy = p.y - d.my, j = Math.hypot(dx, dy);
        if (j < 90 && j > 1) { p.x += (dx / j) * 90 * d.dt; p.y += (dy / j) * 90 * d.dt; }
        const a = p.z > 0.4 ? kenaAtap(d, p.x, y0, p.y) : null;
        if (a) {
          let k = tumpuk.get(a.el);
          const m = Math.max(4, Math.ceil(a.w / KOLOM) + 1);
          if (!k || k.length !== m) { k = new Float32Array(m); tumpuk.set(a.el, k); }
          const i = Math.min(m - 1, Math.max(0, Math.round((p.x - a.x) / KOLOM)));
          for (let q = -4; q <= 4; q++) if (i + q >= 0 && i + q < m) k[i + q] = Math.min(MAKS, k[i + q] + 1.5 * Math.exp(-(q * q) / 6));
          p.y = -10; p.x = acak(0, d.W);
          continue;
        }
        if (p.y > d.H + 12) { p.y = -10; p.x = acak(0, d.W); }
        else if (p.y < -30) p.y = d.H + 8;
        if (p.x < -20) p.x = d.W + 20; else if (p.x > d.W + 20) p.x = -20;
        const r = 2.4 + p.z * 6.4;
        c.globalAlpha = 0.28 + p.z * 0.6;
        c.drawImage(bola, p.x - r, p.y - r, r * 2, r * 2);
      }
      // gundukan
      for (const a of d.atap) {
        const k = tumpuk.get(a.el);
        if (!k) continue;
        const usik = Math.abs(a.y - d.my) < 34 && d.mx > a.x && d.mx < a.x + a.w;
        for (let i = 0; i < k.length; i++) {
          if (usik && Math.abs(a.x + i * KOLOM - d.mx) < 30 && k[i] > 1.5) {
            if (serbuk.length < 90) serbuk.push({ x: a.x + i * KOLOM, y: a.y - k[i], vx: d.mvx * 0.25 + acak(-40, 40), vy: acak(-90, -20), hidup: 0.9 });
            k[i] *= 0.35;
          }
          k[i] = Math.max(0, k[i] - 0.05 * d.dt);
        }
        c.beginPath();
        const kiri = a.x + 10;
        const kanan = a.x + a.w - 10;
        c.moveTo(kiri, a.y + 1);
        for (let i = 0; i < k.length; i++) {
          const x = Math.min(kanan, Math.max(kiri, a.x + i * KOLOM));
          const pinggir = Math.min(1, (x - kiri) / 22, (kanan - x) / 22);
          c.lineTo(x, a.y + 1 - k[i] * Math.max(0, pinggir));
        }
        c.lineTo(kanan, a.y + 1);
        c.closePath();
        c.globalAlpha = 0.95;
        c.fillStyle = putih;
        c.fill();
        c.globalAlpha = s.gelap ? 0.5 : 0.7;
        c.strokeStyle = tepi;
        c.lineWidth = 0.8;
        c.stroke();
      }
      c.fillStyle = putih;
      for (let i = serbuk.length - 1; i >= 0; i--) {
        const p = serbuk[i];
        p.hidup -= d.dt;
        if (p.hidup <= 0) { serbuk.splice(i, 1); continue; }
        p.vy += 190 * d.dt;
        p.x += p.vx * d.dt;
        p.y += p.vy * d.dt;
        c.globalAlpha = p.hidup;
        c.drawImage(bola, p.x - 4, p.y - 4, 8, 8);
      }
      if (tumpuk.size > 120) for (const el of tumpuk.keys()) if (!el.isConnected) tumpuk.delete(el);
    },
    letup(x, y, besar) {
      for (let i = 0; i < (besar ? 90 : 12); i++) {
        const a = acak(0, TAU);
        const v = acak(30, besar ? 420 : 150);
        serbuk.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 60, hidup: acak(0.5, besar ? 1.6 : 0.9) });
      }
    },
    hemat() { serpih = serpih.slice(0, serpih.length >> 1); },
  };
}

// ── kembang api ─────────────────────────────────────────────────────

function kembangApi(s: SetelanMesin, n: number): Cuaca {
  type Roket = { x: number; y: number; vx: number; vy: number; c: string; tuju: number };
  type Bunga = { x: number; y: number; vx: number; vy: number; hidup: number; umur: number; c: string; kelip: boolean };
  const roket: Roket[] = [];
  const bunga: Bunga[] = [];
  let berikut = 0.6;
  let batas = Math.round(150 * n);
  const cahaya = new Map(s.warna.map((w) => [w, pendar(w, 10)]));
  const kilap = pendar(s.warna[0], 60);
  const pecah = (x: number, y: number, besar: number, c = pilih(s.warna)) => {
    if (bunga.length > batas) return;
    const jenis = Math.floor(acak(0, 4));
    const jumlah = Math.round(26 * besar);
    const c2 = pilih(s.warna);
    for (let i = 0; i < jumlah; i++) {
      const a = (i / jumlah) * TAU + acak(-0.05, 0.05);
      // cincin, bola, bunga berkelopak, dan pohon palem
      const v = (jenis === 0 ? 190 : jenis === 1 ? acak(40, 210) : jenis === 2 ? 120 + 90 * Math.abs(Math.sin(a * 2.5)) : acak(150, 200)) * (0.7 + besar * 0.3);
      bunga.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, hidup: 0, umur: acak(0.9, 1.7) * (jenis === 3 ? 1.4 : 1), c: i % 3 ? c : c2, kelip: jenis === 1 });
    }
  };
  return {
    langkah(c, d) {
      berikut -= d.dt;
      if (berikut < 0) {
        berikut = acak(1.5, 3.4) / (0.5 + n * 0.5);
        // lebih sering dari tepi kiri dan kanan supaya bacaan di tengah tidak terganggu
        const x = Math.random() < 0.72 ? (Math.random() < 0.5 ? acak(0.02, 0.24) : acak(0.76, 0.98)) : acak(0.25, 0.75);
        roket.push({ x: x * d.W, y: d.H + 10, vx: acak(-26, 26), vy: -acak(430, 620), c: pilih(s.warna), tuju: acak(0.12, 0.45) * d.H });
      }
      c.globalCompositeOperation = s.gelap ? "lighter" : "source-over";
      for (let i = roket.length - 1; i >= 0; i--) {
        const r = roket[i];
        r.x += r.vx * d.dt;
        r.y += r.vy * d.dt;
        r.vy += 90 * d.dt;
        const g = c.createLinearGradient(r.x, r.y, r.x - r.vx * 0.09, r.y - r.vy * 0.09);
        g.addColorStop(0, r.c);
        g.addColorStop(1, `${r.c}00`);
        c.globalAlpha = 0.8;
        c.strokeStyle = g;
        c.lineWidth = 1.8;
        c.beginPath(); c.moveTo(r.x, r.y); c.lineTo(r.x - r.vx * 0.09, r.y - r.vy * 0.09); c.stroke();
        if (r.y < r.tuju || r.vy > -40) { pecah(r.x, r.y, acak(0.8, 1.5), r.c); roket.splice(i, 1); }
      }
      for (let i = bunga.length - 1; i >= 0; i--) {
        const b = bunga[i];
        b.hidup += d.dt;
        if (b.hidup > b.umur) { bunga.splice(i, 1); continue; }
        b.vx *= 1 - d.dt * 1.5;
        b.vy = b.vy * (1 - d.dt * 1.5) + 46 * d.dt;
        b.x += b.vx * d.dt;
        b.y += b.vy * d.dt - d.gulir * 0.2;
        const sisa = 1 - b.hidup / b.umur;
        c.globalAlpha = sisa * (b.kelip ? 0.35 + 0.65 * Math.abs(Math.sin(d.t * 22 + i)) : 0.95) * (s.gelap ? 1 : 0.85);
        c.strokeStyle = b.c;
        c.lineWidth = 1.5 * sisa + 0.4;
        c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x - b.vx * 0.05, b.y - b.vy * 0.05); c.stroke();
        const g = cahaya.get(b.c);
        if (g) c.drawImage(g, b.x - 5, b.y - 5, 10, 10);
      }
      // kembang api kecil di ujung kursor
      if (d.mx > 0 && Math.abs(d.mvx) > 260 && bunga.length < batas) bunga.push({ x: d.mx, y: d.my, vx: acak(-40, 40), vy: acak(-30, 50), hidup: 0, umur: 0.55, c: pilih(s.warna), kelip: true });
      if (d.mx > 0 && s.gelap) { c.globalAlpha = 0.1; c.drawImage(kilap, d.mx - 60, d.my - 60); }
    },
    letup(x, y, besar) {
      batas += besar ? 260 : 0;
      pecah(x, y, besar ? 2.6 : 0.7);
      if (besar) { pecah(x - 90, y - 60, 1.4); pecah(x + 110, y - 40, 1.4); }
      if (besar) batas -= 260;
    },
    hemat() { batas = Math.round(batas / 2); },
  };
}

function buat(s: SetelanMesin, n: number): Cuaca {
  switch (s.vibe) {
    case "hujan": return hujan(s, n);
    case "seram": return seram(s, n);
    case "gugur": return lembaran(s, Math.round(13 * n), gambarDaun, { jatuh: 44, ayun: 42, ukuran: [7, 17] });
    case "merdeka": return lembaran(s, Math.round(15 * n), gambarKonfeti, { jatuh: 50, ayun: 26, ukuran: [6, 13] });
    case "salju": return salju(s, n);
    case "kembang-api": return kembangApi(s, n);
  }
}

export function mulaiMesin(kanvas: HTMLCanvasElement, s: SetelanMesin): () => void {
  const c = kanvas.getContext("2d");
  if (!c) return () => {};
  const d: Dunia = { W: 0, H: 0, t: 0, dt: 0, angin: 0, gulir: 0, mx: -9999, my: -9999, mvx: 0, atap: [] };
  const ukur = () => {
    d.W = window.innerWidth;
    d.H = window.innerHeight;
    kanvas.width = d.W;
    kanvas.height = d.H;
  };
  ukur();
  const kecil = d.W < 768;
  const n = [0.55, 1, 1.7][s.kuat - 1] * (kecil ? 0.55 : 1);
  const cuaca = buat(s, n);

  // Atap = tepi atas kartu yang terlihat. Objeknya dipertahankan antar pembacaan
  // supaya daun yang sedang hinggap tidak kehilangan pijakan.
  const kenal = new Map<Element, Atap>();
  const bacaAtap = () => {
    if (kecil) return;
    const kini: Atap[] = [];
    for (const el of document.querySelectorAll(CARD_SELECTOR)) {
      if (kini.length >= 40) break;
      const r = el.getBoundingClientRect();
      if (r.width < 90 || r.height < 40 || r.top < 70 || r.top > d.H - 10) continue;
      const a = kenal.get(el) ?? { el, x: 0, y: 0, w: 0 };
      a.x = r.left; a.y = r.top; a.w = r.width;
      kini.push(a);
    }
    kenal.clear();
    for (const a of kini) kenal.set(a.el, a);
    d.atap = kini;
  };
  bacaAtap();

  let hembus = 0;
  let hembusBerikut = 4;
  let gulirLama = window.scrollY;
  let mxLama = 0;
  let sejakAtap = 0;
  const gerak = (e: PointerEvent) => { if (e.pointerType === "mouse") { d.mx = e.clientX; d.my = e.clientY; } };
  const pergi = () => { d.mx = d.my = -9999; };
  const tekan = (e: PointerEvent) => cuaca.letup(e.clientX, e.clientY, false);
  window.addEventListener("resize", ukur);
  window.addEventListener("pointermove", gerak, { passive: true });
  window.addEventListener("pointerdown", tekan, { passive: true });
  document.documentElement.addEventListener("pointerleave", pergi);
  if (s.sambut) cuaca.letup(s.sambut.x, s.sambut.y, true);

  let raf = 0;
  let lalu = performance.now();
  let lambat = 0;
  let hemat = false;
  let lewati = false;
  const bingkai = (kini: number) => {
    raf = requestAnimationFrame(bingkai);
    if (hemat && (lewati = !lewati)) return;
    const mentah = kini - lalu;
    lalu = kini;
    if (!hemat) {
      lambat = mentah > 30 && mentah < 400 ? lambat + 1 : Math.max(0, lambat - 1);
      if (lambat > 70) { hemat = true; cuaca.hemat(); }
    }
    d.dt = Math.min(0.05, mentah / 1000);
    d.t = kini / 1000;
    d.gulir = window.scrollY - gulirLama;
    gulirLama = window.scrollY;
    const mv = d.mx > 0 && mxLama > 0 ? (d.mx - mxLama) / Math.max(d.dt, 0.008) : 0;
    d.mvx += (Math.max(-900, Math.min(900, mv)) - d.mvx) * 0.3;
    mxLama = d.mx;
    hembusBerikut -= d.dt;
    if (hembusBerikut < 0) { hembus = acak(-110, 60); hembusBerikut = acak(5, 12); }
    hembus *= 1 - d.dt * 0.6;
    d.angin += (hembus + Math.sin(d.t * 0.35) * 16 - d.angin) * Math.min(1, d.dt * 1.4);
    // digulir: atap ikut bergeser saat itu juga, letak persisnya dibaca ulang berkala
    if (d.gulir) for (const a of d.atap) a.y -= d.gulir;
    sejakAtap += d.dt;
    if (sejakAtap > (d.gulir ? 0.12 : 0.45)) { sejakAtap = 0; bacaAtap(); }
    c.globalCompositeOperation = "source-over";
    c.globalAlpha = 1;
    c.clearRect(0, 0, d.W, d.H);
    cuaca.langkah(c, d);
    c.globalAlpha = 1;
  };
  raf = requestAnimationFrame(bingkai);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener("resize", ukur);
    window.removeEventListener("pointermove", gerak);
    window.removeEventListener("pointerdown", tekan);
    document.documentElement.removeEventListener("pointerleave", pergi);
    c.clearRect(0, 0, kanvas.width, kanvas.height);
  };
}
