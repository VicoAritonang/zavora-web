"use client";

import { AnimatePresence, motion } from "motion/react";
import { memo, type CSSProperties } from "react";
import type { Suasana, SuasanaId } from "./tema";

/**
 * Bingkai halaman: elemen poligon di sekeliling layar yang berganti mengikuti
 * tempat. Rak buku di kiri-kanan perpustakaan, kanopi dan lampu gantung kafe,
 * ranting dan rumput taman, kusen jendela kereta, spiral buku catatan dan
 * lampu meja belajar, bezel monitor dan papan ketik meja kerja.
 * Semuanya dekoratif (aria-hidden), tidak menangkap klik, dan geraknya
 * hanya transform/opacity supaya tetap ringan di tab yang terbuka seharian.
 */

/** Acak tetap (mulberry32): bentuk rak sama di setiap kunjungan. */
function acak(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const i = (n: number) => ({ "--i": n }) as CSSProperties;
const masuk = { initial: { opacity: 0 }, animate: { opacity: 1 }, exit: { opacity: 0, transition: { duration: 0.35 } } };

// ── Perpustakaan ───────────────────────────────────────────────────────

const SPINE = ["#6b2e2a", "#2f4a3a", "#7a5a2e", "#2a3550", "#5a2f4f", "#8a6a3a", "#3d5c4a", "#4a2a22", "#6f7a52", "#9a5b3a", "#26303f"];

/** Satu kolom rak: papan tiap 160 unit, punggung buku beragam tinggi, sesekali buku miring. */
function rakKolom(seed: number, w: number) {
  const r = acak(seed);
  const books: { x: number; y: number; w: number; h: number; c: string; tilt: number; band: number }[] = [];
  const shelves: number[] = [];
  for (let y = 160; y <= 1600; y += 160) {
    shelves.push(y);
    let x = 4;
    while (x < w - 6) {
      const bw = 5 + Math.floor(r() * 6);
      const bh = 70 + Math.floor(r() * 62);
      const tilt = r() < 0.08 && x > 10 ? -(8 + r() * 8) : 0;
      books.push({ x, y: y - bh, w: bw, h: bh, c: SPINE[Math.floor(r() * SPINE.length)], tilt, band: 0.18 + r() * 0.5 });
      x += bw + (tilt ? 4 : 0.6);
    }
  }
  return { books, shelves };
}
const RAK_KIRI = rakKolom(11, 64);
const RAK_KANAN = rakKolom(29, 64);

const Rak = memo(function Rak({ data, side, accent }: { data: ReturnType<typeof rakKolom>; side: "kiri" | "kanan"; accent: string }) {
  return (
    <motion.div
      {...masuk}
      initial={{ opacity: 0, x: side === "kiri" ? -40 : 40 }}
      animate={{ opacity: 1, x: 0, transition: { duration: 0.7, ease: [0.2, 0, 0, 1] } }}
      className={`absolute inset-y-0 ${side === "kiri" ? "left-0" : "right-0"} w-[clamp(16px,4.4vw,66px)] overflow-hidden`}
    >
      <svg viewBox="0 0 64 1600" preserveAspectRatio="xMidYMin slice" className="h-full w-full" style={side === "kanan" ? { transform: "scaleX(-1)" } : undefined}>
        <rect width="64" height="1600" fill="#140d08" />
        <rect x="60" width="4" height="1600" fill="#2a1a10" />
        {data.books.map((b, n) => (
          <g key={n} className="sh-buku" style={i(n % 40)}>
            <g transform={b.tilt ? `rotate(${b.tilt} ${b.x} ${b.y + b.h})` : undefined}>
              <rect x={b.x} y={b.y} width={b.w} height={b.h} rx="0.8" fill={b.c} />
              <rect x={b.x} y={b.y + b.h * b.band} width={b.w} height="3" fill={accent} opacity="0.55" />
              <rect x={b.x} y={b.y + b.h * b.band + 6} width={b.w} height="1" fill={accent} opacity="0.35" />
            </g>
          </g>
        ))}
        {data.shelves.map((y) => (
          <g key={y}>
            <rect x="0" y={y} width="64" height="7" fill="#3b2617" />
            <rect x="0" y={y} width="64" height="1.5" fill="#6b4a2f" />
          </g>
        ))}
      </svg>
      <span className="absolute inset-0" style={{ background: side === "kiri" ? "linear-gradient(90deg, transparent 55%, rgb(0 0 0 / 0.45))" : "linear-gradient(270deg, transparent 55%, rgb(0 0 0 / 0.45))" }} />
    </motion.div>
  );
});

function LampuBaca({ left, accent, warna, delay }: { left: string; accent: string; warna: string; delay: number }) {
  return (
    <motion.div className="absolute top-0 hidden md:block" style={{ left }} initial={{ y: -140 }} animate={{ y: 0, transition: { delay, type: "spring", stiffness: 90, damping: 11 } }} exit={{ y: -140, transition: { duration: 0.3 } }}>
      <div className="sh-ayun origin-top" style={i(delay * 10)}>
        <span className="mx-auto block h-14 w-px bg-white/25" />
        <svg width="70" height="34" viewBox="0 0 70 34" className="-mt-px">
          <polygon points="22,2 48,2 66,28 4,28" fill={warna} />
          <polygon points="22,2 48,2 50,6 20,6" fill="#fff" opacity="0.18" />
          <rect x="31" y="0" width="8" height="4" rx="1" fill={accent} />
          <ellipse cx="35" cy="29" rx="22" ry="4" fill={accent} opacity="0.9" />
        </svg>
        <span className="pointer-events-none absolute left-1/2 top-[86px] h-[260px] w-[340px] -translate-x-1/2" style={{ background: `radial-gradient(ellipse 50% 70% at 50% 0%, ${accent}2e, transparent 70%)` }} />
      </div>
    </motion.div>
  );
}

function BingkaiPerpus({ s }: { s: Suasana }) {
  return (
    <>
      <Rak data={RAK_KIRI} side="kiri" accent={s.accent} />
      <Rak data={RAK_KANAN} side="kanan" accent={s.accent} />
      {/* lis atas berukir */}
      <motion.div className="absolute inset-x-0 top-0 h-3" initial={{ scaleX: 0 }} animate={{ scaleX: 1, transition: { duration: 0.8, ease: [0.2, 0, 0, 1] } }} exit={{ opacity: 0 }} style={{ background: `repeating-linear-gradient(90deg, #2b1c11 0 10px, #3b2617 10px 14px)`, boxShadow: `0 1px 0 ${s.accent}40` }} />
      <LampuBaca left="24%" accent={s.accent} warna="#2f6a49" delay={0.35} />
      <LampuBaca left="70%" accent={s.accent} warna="#2f6a49" delay={0.5} />
    </>
  );
}

// ── Kafe ───────────────────────────────────────────────────────────────

function Kanopi({ s }: { s: Suasana }) {
  return (
    <motion.div className="absolute inset-x-0 top-0 h-[46px] origin-top" initial={{ scaleY: 0 }} animate={{ scaleY: 1, transition: { duration: 0.6, ease: [0.3, 0, 0, 1.2] } }} exit={{ scaleY: 0, transition: { duration: 0.3 } }}>
      <svg width="100%" height="46" className="block drop-shadow-[0_8px_10px_rgba(0,0,0,0.45)]">
        <defs>
          <pattern id="sh-kanopi" width="56" height="46" patternUnits="userSpaceOnUse">
            <rect width="28" height="30" fill={s.accent} />
            <rect x="28" width="28" height="30" fill={s.accent2} />
            <circle cx="14" cy="30" r="14" fill={s.accent} />
            <circle cx="42" cy="30" r="14" fill={s.accent2} />
            <rect width="56" height="4" fill="#000" opacity="0.25" />
          </pattern>
        </defs>
        <rect width="100%" height="46" fill="url(#sh-kanopi)" />
      </svg>
    </motion.div>
  );
}

function LampuGantung({ left, s, h, delay }: { left: string; s: Suasana; h: number; delay: number }) {
  return (
    <motion.div className="absolute top-[40px] hidden sm:block" style={{ left }} initial={{ y: -160, opacity: 0 }} animate={{ y: 0, opacity: 1, transition: { delay, type: "spring", stiffness: 80, damping: 10 } }} exit={{ y: -160, opacity: 0 }}>
      <div className="sh-ayun origin-top" style={i(delay * 7)}>
        <span className="mx-auto block w-px bg-black/60" style={{ height: h }} />
        <svg width="46" height="30" viewBox="0 0 46 30" className="-mt-px">
          <path d="M23 2 C8 2 3 18 2 26 L44 26 C43 18 38 2 23 2 Z" fill="#1d1410" />
          <path d="M23 2 C14 2 9 12 8 18" stroke="#fff" strokeOpacity="0.15" strokeWidth="2" fill="none" />
          <ellipse cx="23" cy="27" rx="9" ry="4" fill={s.accent2} />
        </svg>
        <span className="pointer-events-none absolute left-1/2 h-[220px] w-[260px] -translate-x-1/2" style={{ top: h + 24, background: `radial-gradient(ellipse 50% 60% at 50% 0%, ${s.accent}38, transparent 70%)` }} />
      </div>
    </motion.div>
  );
}

function Cangkir({ x, s, n }: { x: string; s: Suasana; n: number }) {
  return (
    <svg width="34" height="30" viewBox="0 0 34 30" className="sh-muncul absolute bottom-[18px]" style={{ left: x, ...i(n) }}>
      <path d="M4 6 H24 V18 C24 24 20 27 14 27 C8 27 4 24 4 18 Z" fill={n % 2 ? s.accent2 : "#efe7dc"} />
      <path d="M24 9 C31 9 31 18 24 18" stroke={n % 2 ? s.accent2 : "#efe7dc"} strokeWidth="3" fill="none" />
      <ellipse cx="14" cy="7" rx="10" ry="2.4" fill="#4a2a18" />
      <ellipse cx="14" cy="28.5" rx="13" ry="1.6" fill="#000" opacity="0.3" />
    </svg>
  );
}

function BingkaiKafe({ s }: { s: Suasana }) {
  return (
    <>
      <Kanopi s={s} />
      <LampuGantung left="18%" s={s} h={50} delay={0.3} />
      <LampuGantung left="50%" s={s} h={30} delay={0.42} />
      <LampuGantung left="80%" s={s} h={56} delay={0.54} />
      <motion.div className="absolute inset-x-0 bottom-0 h-[22px]" initial={{ y: 30 }} animate={{ y: 0, transition: { delay: 0.2, duration: 0.5 } }} exit={{ y: 30 }} style={{ background: "linear-gradient(180deg, #6b4126, #3a2213)", boxShadow: `0 -1px 0 ${s.accent}55` }} />
      <motion.div {...masuk} className="absolute inset-x-0 bottom-0 hidden h-12 sm:block">
        {["3%", "9%", "88%", "94%"].map((x, n) => (
          <Cangkir key={x} x={x} s={s} n={n} />
        ))}
      </motion.div>
    </>
  );
}

// ── Taman ──────────────────────────────────────────────────────────────

/** Ranting dengan daun-daun poligon yang berayun dari pangkalnya. */
const Ranting = memo(function Ranting({ seed, flip, warna }: { seed: number; flip?: boolean; warna: string[] }) {
  const r = acak(seed);
  const leaves = Array.from({ length: 26 }, (_, n) => {
    const t = n / 26;
    const x = 10 + t * 250 + (r() - 0.5) * 24;
    const y = 18 + Math.sin(t * 2.4) * 46 + (r() - 0.5) * 34;
    return { x, y, rot: -70 + r() * 140, s: 0.7 + r() * 0.7, c: warna[Math.floor(r() * warna.length)] };
  });
  return (
    <svg viewBox="0 0 280 150" className="h-auto w-[clamp(150px,26vw,330px)]" style={flip ? { transform: "scaleX(-1)" } : undefined}>
      <path d="M-6 10 C60 20 120 40 170 52 C210 62 240 80 276 84" stroke="#3a2a1a" strokeWidth="7" fill="none" strokeLinecap="round" />
      <path d="M90 34 C110 70 120 90 150 110" stroke="#3a2a1a" strokeWidth="4" fill="none" strokeLinecap="round" />
      {leaves.map((l, n) => (
        <g key={n} transform={`translate(${l.x} ${l.y}) rotate(${l.rot}) scale(${l.s})`}>
          <g className="sh-daun" style={i(n)}>
            <path d="M0 0 C6 -10 18 -12 26 -2 C18 6 6 8 0 0 Z" fill={l.c} />
            <path d="M0 0 L24 -2" stroke="#000" strokeOpacity="0.18" strokeWidth="0.8" />
          </g>
        </g>
      ))}
    </svg>
  );
});

function Rumput({ s }: { s: Suasana }) {
  const r = acak(7);
  const blades = Array.from({ length: 150 }, (_, n) => ({ x: n * 6.7 + r() * 4, h: 14 + r() * 30, lean: (r() - 0.5) * 12, g: n % 3, c: r() < 0.5 ? "#2f5a2e" : r() < 0.5 ? "#3f7336" : "#25462a" }));
  return (
    <svg viewBox="0 0 1000 50" preserveAspectRatio="none" className="h-[46px] w-full">
      {[0, 1, 2].map((g) => (
        <g key={g} className="sh-rumput" style={i(g * 3)}>
          {blades
            .filter((b) => b.g === g)
            .map((b, n) => (
              <polygon key={n} points={`${b.x - 2.4},50 ${b.x + 2.4},50 ${b.x + b.lean},${50 - b.h}`} fill={b.c} />
            ))}
        </g>
      ))}
      <rect y="46" width="1000" height="4" fill={s.accent} opacity="0.12" />
    </svg>
  );
}

function BingkaiTaman({ s, malam }: { s: Suasana; malam: boolean }) {
  const warna = malam ? ["#24402a", "#2f5233", "#1c3322"] : [s.accent, "#8cc063", "#6f9f4d", "#a7cf6a"];
  return (
    <>
      <motion.div className="absolute -left-3 -top-2 origin-top-left" initial={{ scale: 0.4, rotate: -12, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1, transition: { duration: 0.9, ease: [0.2, 0, 0, 1] } }} exit={{ scale: 0.6, opacity: 0 }}>
        <Ranting seed={3} warna={warna} />
      </motion.div>
      <motion.div className="absolute -right-3 -top-2 origin-top-right" initial={{ scale: 0.4, rotate: 12, opacity: 0 }} animate={{ scale: 1, rotate: 0, opacity: 1, transition: { delay: 0.12, duration: 0.9, ease: [0.2, 0, 0, 1] } }} exit={{ scale: 0.6, opacity: 0 }}>
        <Ranting seed={9} flip warna={warna} />
      </motion.div>
      <motion.div className="absolute inset-x-0 bottom-0" initial={{ y: 50 }} animate={{ y: 0, transition: { delay: 0.25, duration: 0.6, ease: [0.2, 0, 0, 1] } }} exit={{ y: 50 }}>
        <Rumput s={s} />
      </motion.div>
      {malam && <motion.span {...masuk} className="absolute right-[6%] top-[14%] h-14 w-14 rounded-full" style={{ background: "radial-gradient(circle at 35% 35%, #fff7d6, #f3dc94 60%, transparent 62%)", boxShadow: "0 0 60px 10px rgb(255 240 190 / 0.18)" }} />}
    </>
  );
}

// ── Kereta malam ───────────────────────────────────────────────────────

function BingkaiKereta({ s }: { s: Suasana }) {
  const kusen = "#1b1e33";
  return (
    <>
      {/* kusen jendela: tepi tebal dengan sudut dalam membulat */}
      <motion.div className="absolute inset-0" initial={{ opacity: 0, scale: 1.06 }} animate={{ opacity: 1, scale: 1, transition: { duration: 0.7, ease: [0.2, 0, 0, 1] } }} exit={{ opacity: 0, scale: 1.04 }}>
        <div className="absolute inset-[6px] rounded-[22px] sm:inset-[12px] sm:rounded-[34px]" style={{ boxShadow: `0 0 0 60px ${kusen}, inset 0 0 0 2px rgb(255 255 255 / 0.06), inset 0 0 40px rgb(0 0 0 / 0.6)` }} />
        <div className="absolute inset-x-0 top-0 hidden h-[12px] sm:block" style={{ background: `radial-gradient(circle at 50% 50%, ${s.accent}66 1.4px, transparent 2px) 0 0 / 28px 12px` }} />
        <div className="absolute inset-x-0 bottom-0 hidden h-[12px] sm:block" style={{ background: `radial-gradient(circle at 50% 50%, ${s.accent}44 1.4px, transparent 2px) 0 0 / 28px 12px` }} />
      </motion.div>
      {/* rak bagasi di atas jendela */}
      <motion.div className="absolute inset-x-[8%] top-[18px] hidden h-3 md:block" initial={{ scaleX: 0 }} animate={{ scaleX: 1, transition: { delay: 0.3, duration: 0.6 } }} exit={{ opacity: 0 }} style={{ background: `repeating-linear-gradient(90deg, ${s.accent}55 0 2px, transparent 2px 22px)`, borderTop: `2px solid ${s.accent}66`, borderBottom: `2px solid ${s.accent}40` }} />
      {/* tirai di dua sisi */}
      {(["kiri", "kanan"] as const).map((side) => (
        <motion.svg
          key={side}
          viewBox="0 0 80 300"
          className={`absolute top-[12px] hidden h-[38vh] w-[clamp(40px,6vw,86px)] md:block ${side === "kiri" ? "left-[12px]" : "right-[12px]"}`}
          style={side === "kanan" ? { transform: "scaleX(-1)" } : undefined}
          initial={{ scaleY: 0 }}
          animate={{ scaleY: 1, transition: { delay: 0.4, duration: 0.7, ease: [0.2, 0, 0, 1] } }}
          exit={{ scaleY: 0 }}
          preserveAspectRatio="none"
        >
          <path d="M0 0 H80 C60 60 52 120 38 190 C30 230 26 262 30 300 H0 Z" fill="#5a2232" />
          <path d="M14 0 C18 80 16 180 10 300" stroke="#000" strokeOpacity="0.25" strokeWidth="5" fill="none" />
          <path d="M40 0 C38 70 30 140 22 220" stroke="#fff" strokeOpacity="0.08" strokeWidth="4" fill="none" />
          <rect x="0" y="196" width="46" height="9" rx="4" fill={s.accent} opacity="0.85" />
        </motion.svg>
      ))}
      {/* kilau kaca yang sesekali menyapu */}
      <span className="sh-kilau absolute inset-0" />
    </>
  );
}

// ── Rumah: meja belajar ────────────────────────────────────────────────

function BingkaiBelajar({ s }: { s: Suasana }) {
  return (
    <>
      {/* spiral buku catatan di tepi kiri */}
      <motion.div className="absolute inset-y-0 left-0 w-[clamp(14px,2.4vw,30px)]" initial={{ x: -30 }} animate={{ x: 0, transition: { duration: 0.6 } }} exit={{ x: -30 }} style={{ background: `radial-gradient(ellipse 34% 7px at 60% 50%, transparent 70%, transparent 71%), radial-gradient(circle at 70% 50%, #0b0906 4px, transparent 4.5px) 0 0 / 100% 34px`, backgroundColor: "#f4efe2" }}>
        <div className="absolute inset-0" style={{ background: `repeating-linear-gradient(180deg, transparent 0 9px, #9aa3b0 9px 13px, transparent 13px 34px)`, maskImage: "linear-gradient(90deg, transparent 0 25%, #000 25% 100%)", opacity: 0.85 }} />
      </motion.div>
      {/* garis margin merah */}
      <motion.span className="absolute inset-y-0 left-[clamp(30px,4.6vw,64px)] w-px origin-top" initial={{ scaleY: 0 }} animate={{ scaleY: 1, transition: { delay: 0.2, duration: 0.9 } }} exit={{ opacity: 0 }} style={{ background: "#e0605a", opacity: 0.35 }} />
      {/* lampu meja dari kanan atas */}
      <motion.div className="absolute right-0 top-0 hidden md:block" initial={{ x: 120, y: -80 }} animate={{ x: 0, y: 0, transition: { delay: 0.15, duration: 0.8, ease: [0.2, 0, 0, 1] } }} exit={{ x: 120, y: -80 }}>
        <svg width="210" height="150" viewBox="0 0 210 150">
          <polygon points="210,10 120,22 116,30 210,18" fill="#3a3530" />
          <polygon points="122,24 80,70 88,74 128,30" fill="#3a3530" />
          <circle cx="124" cy="26" r="6" fill={s.accent} opacity="0.8" />
          <polygon points="60,58 96,66 92,88 50,84" fill="#2b2622" />
          <ellipse cx="70" cy="86" rx="22" ry="5" fill={s.accent} />
        </svg>
        <span className="sh-nyala pointer-events-none absolute right-[110px] top-[80px] h-[420px] w-[480px]" style={{ background: `radial-gradient(ellipse 42% 60% at 70% 0%, ${s.accent}30, transparent 72%)` }} />
      </motion.div>
      {/* pensil, penggaris, penghapus di tepi bawah */}
      <motion.div className="absolute inset-x-0 bottom-0 hidden h-[34px] sm:block" initial={{ y: 40 }} animate={{ y: 0, transition: { delay: 0.3, duration: 0.6 } }} exit={{ y: 40 }}>
        <svg viewBox="0 0 400 34" className="absolute bottom-1 left-[10%] h-[26px] w-auto">
          <polygon points="0,17 26,8 26,26" fill="#f2d3a6" />
          <polygon points="0,17 8,14 8,20" fill="#2b2622" />
          <rect x="26" y="8" width="300" height="18" fill={s.accent} />
          <rect x="26" y="8" width="300" height="6" fill="#fff" opacity="0.18" />
          <rect x="326" y="8" width="20" height="18" fill="#c9c4bb" />
          <rect x="346" y="8" width="34" height="18" rx="5" fill="#ef8a9a" />
        </svg>
        <div className="absolute bottom-1 right-[12%] h-[22px] w-[260px] rounded-sm" style={{ background: `repeating-linear-gradient(90deg, rgb(0 0 0 / 0.35) 0 1px, transparent 1px 10px) top / 100% 7px no-repeat, linear-gradient(180deg, ${s.accent2}cc, ${s.accent2}88)` }} />
      </motion.div>
      {/* catatan tempel di tepi kanan */}
      {[
        { top: "30%", c: "#ffe08a", r: 6, t: "rumus bab 3" },
        { top: "52%", c: "#a8e6cf", r: -5, t: "kuis jumat!" },
      ].map((n, k) => (
        <motion.div key={n.top} className="absolute right-2 hidden w-[92px] p-2 text-[11px] font-semibold leading-tight text-[#2a2216] shadow-lg xl:block" style={{ top: n.top, background: n.c, rotate: `${n.r}deg` }} initial={{ x: 120, rotate: 20 }} animate={{ x: 0, rotate: n.r, transition: { delay: 0.45 + k * 0.12, type: "spring", stiffness: 120, damping: 12 } }} exit={{ x: 120 }}>
          {n.t}
          <span className="mt-1 block h-px w-3/4 bg-black/20" />
          <span className="mt-1 block h-px w-1/2 bg-black/20" />
        </motion.div>
      ))}
    </>
  );
}

// ── Rumah: meja kerja ──────────────────────────────────────────────────

function BingkaiKerja({ s }: { s: Suasana }) {
  return (
    <>
      {/* bezel monitor */}
      <motion.div className="absolute inset-0" initial={{ opacity: 0, scale: 1.03 }} animate={{ opacity: 1, scale: 1, transition: { duration: 0.6 } }} exit={{ opacity: 0 }}>
        <div className="absolute inset-[4px] rounded-[14px] sm:inset-[8px] sm:rounded-[20px]" style={{ boxShadow: `0 0 0 40px #07090e, inset 0 0 0 1px ${s.accent}30` }} />
        <span className="absolute left-1/2 top-[2px] hidden h-1.5 w-1.5 -translate-x-1/2 rounded-full sm:block" style={{ background: "#2a3242", boxShadow: `0 0 0 2px #0b0e15` }} />
      </motion.div>
      {/* papan ketik yang menyala bergelombang */}
      <motion.div className="absolute inset-x-[6%] bottom-0 hidden h-[30px] overflow-hidden rounded-t-xl sm:block" initial={{ y: 40 }} animate={{ y: 0, transition: { delay: 0.25, duration: 0.6 } }} exit={{ y: 40 }} style={{ background: "#0d1119", boxShadow: "0 -1px 0 rgb(255 255 255 / 0.06)" }}>
        <div className="absolute inset-x-2 top-2 flex gap-[5px]">
          {Array.from({ length: 34 }, (_, n) => (
            <span key={n} className="sh-tuts h-[18px] flex-1 rounded-[4px]" style={{ ...i(n), background: "#161c28", boxShadow: `inset 0 -2px 0 #0a0d14` }} />
          ))}
        </div>
      </motion.div>
      {/* mug dan tanaman di pojok bawah */}
      <motion.svg viewBox="0 0 60 60" className="absolute bottom-2 right-3 hidden h-14 w-14 md:block" initial={{ y: 60 }} animate={{ y: 0, transition: { delay: 0.4, type: "spring", stiffness: 120, damping: 12 } }} exit={{ y: 60 }}>
        <path d="M12 22 H42 V46 C42 52 38 56 30 56 H24 C16 56 12 52 12 46 Z" fill={s.accent2} />
        <path d="M42 28 C52 28 52 42 42 42" stroke={s.accent2} strokeWidth="4" fill="none" />
        <text x="27" y="42" textAnchor="middle" fontSize="9" fontWeight="700" fill="#0b0e15">
          {"</>"}
        </text>
        <g className="studio-steam" stroke="#fff" strokeOpacity="0.5" strokeWidth="2" fill="none" strokeLinecap="round">
          <path d="M22 16 c-4 -5 4 -7 0 -12" />
          <path d="M32 16 c-4 -5 4 -7 0 -12" style={{ animationDelay: "0.9s" }} />
        </g>
      </motion.svg>
      <motion.svg viewBox="0 0 70 80" className="absolute bottom-1 left-2 hidden h-[76px] w-[66px] md:block" initial={{ y: 80 }} animate={{ y: 0, transition: { delay: 0.5, type: "spring", stiffness: 110, damping: 12 } }} exit={{ y: 80 }}>
        {[-40, -18, 4, 26, 46].map((r, n) => (
          <g key={r} transform={`translate(35 52) rotate(${r})`}>
            <g className="sh-daun" style={i(n)}>
              <path d="M0 0 C-8 -16 -6 -34 0 -44 C6 -34 8 -16 0 0 Z" fill={n % 2 ? "#3f8a5a" : "#2f6e48"} />
            </g>
          </g>
        ))}
        <polygon points="18,52 52,52 48,78 22,78" fill="#c97b52" />
        <rect x="16" y="50" width="38" height="5" rx="2" fill="#a86240" />
      </motion.svg>
    </>
  );
}

/** Bingkai sesuai suasana. Ganti `s.id` untuk memutar animasi keluar-masuk. */
export function Bingkai({ s, malam }: { s: Suasana; malam: boolean }) {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-[1] overflow-hidden">
      <AnimatePresence mode="wait">
        <motion.div key={s.id} className="absolute inset-0" initial={{ opacity: 1 }} exit={{ opacity: 0, transition: { duration: 0.3 } }}>
          {render(s.id, s, malam)}
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

function render(id: SuasanaId, s: Suasana, malam: boolean) {
  switch (id) {
    case "perpustakaan":
      return <BingkaiPerpus s={s} />;
    case "kafe":
      return <BingkaiKafe s={s} />;
    case "taman":
      return <BingkaiTaman s={s} malam={malam} />;
    case "kereta":
      return <BingkaiKereta s={s} />;
    case "belajar":
      return <BingkaiBelajar s={s} />;
    case "kerja":
      return <BingkaiKerja s={s} />;
  }
}
