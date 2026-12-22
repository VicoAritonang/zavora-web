"use client";

import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { ease, lerpPoly, ngon, pathOf, resample, type Pt } from "@/components/poligon/geometry";
import { prefersReducedMotion } from "@/lib/utils";
import { TUR, type TurId } from "./daftar";

/**
 * Tur langsung di halaman: lapisan gelap dengan lubang poligon yang menyorot
 * fitur aslinya, lalu berubah wujud ke fitur berikutnya (bentuk di-resample
 * ke N titik, sama seperti peralihan Studio Hours). Fitur yang disorot tetap
 * bisa diklik lewat lubangnya. Langkah yang targetnya tidak ada di layar
 * (mis. hanya muncul setelah login) dilewati otomatis.
 */

const MORPH_MS = 520;
/** Lebih banyak titik daripada penjelas (48) supaya sisi panjang tetap lurus saat berubah wujud. */
const TITIK = 160;
const PAD = 8;
const GAP = 14;

const lihat = (sel: string | null) => (sel ? document.querySelector<HTMLElement>(sel) : null);
const tampak = (el: HTMLElement | null) => {
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
};

/** Langkah yang fiturnya ada di halaman ini: hanya itu yang ditampilkan dan dihitung. */
const ada = (l: { target: string | null }) => !l.target || tampak(lihat(l.target));

/** Lubang sorot: segi delapan di sekitar target, atau segi enam kecil di tengah (langkah pembuka). */
function bentukLubang(r: DOMRect | null): Pt[] {
  if (!r) return resample(ngon(6, innerWidth / 2, innerHeight / 2, 34), TITIK);
  // dipotong ke layar: target yang lebih tinggi dari layar tetap tersorot rapi
  const x1 = Math.max(4, r.left - PAD);
  const y1 = Math.max(4, r.top - PAD);
  const x2 = Math.min(innerWidth - 4, r.right + PAD);
  const y2 = Math.min(innerHeight - 4, r.bottom + PAD);
  const w = Math.max(8, x2 - x1);
  const h = Math.max(8, y2 - y1);
  // Bingkai poligon: persegi dengan sudut terpotong tetap (segi delapan), gaya yang sama di semua ukuran.
  const c = Math.min(12, w / 3, h / 3);
  const pts: Pt[] = [
    [x1 + c, y1], [x2 - c, y1], [x2, y1 + c], [x2, y2 - c],
    [x2 - c, y2], [x1 + c, y2], [x1, y2 - c], [x1, y1 + c],
  ];
  return resample(pts, TITIK);
}

export default function TurLayar({ id, onClose }: { id: TurId; onClose: () => void }) {
  const tur = TUR[id];
  const langkah = tur.langkah;
  const [i, setI] = useState(() => langkah.findIndex(ada));
  const [box, setBox] = useState<DOMRect | null>(null);
  const [kartuH, setKartuH] = useState(180);
  const [aksen, setAksen] = useState("#c9b8ff");
  const lubang = useRef<SVGPathElement>(null);
  const garis = useRef<SVGPathElement>(null);
  const kartu = useRef<HTMLDivElement>(null);
  const kini = useRef<Pt[] | null>(null);
  const morph = useRef<{ dari: Pt[]; t0: number } | null>(null);
  const [arah, setArah] = useState<1 | -1>(1);
  const step = langkah[Math.max(0, i)];

  /** Cari langkah berikutnya yang targetnya terlihat, ke arah `d`. */
  const pindah = useCallback(
    (d: 1 | -1) => {
      let n = i + d;
      while (n >= 0 && n < langkah.length && !ada(langkah[n])) n += d;
      if (n >= langkah.length) return onClose();
      if (n < 0) return;
      setArah(d);
      setI(n);
    },
    [i, langkah, onClose],
  );

  // Tidak ada langkah yang bisa ditampilkan (semua target tersembunyi): tutup.
  useEffect(() => {
    if (i < 0) onClose();
  }, [i, onClose]);

  // Ganti langkah: gulir target ke tengah bila perlu, ambil warna aksen dari tempatnya, mulai morf.
  useLayoutEffect(() => {
    if (i < 0) return;
    const el = lihat(step.target);
    if (el) {
      const r = el.getBoundingClientRect();
      const muat = r.top >= 72 && r.bottom <= innerHeight - 200;
      if (!muat) el.scrollIntoView({ block: r.height > innerHeight * 0.6 ? "start" : "center", behavior: prefersReducedMotion() ? "auto" : "smooth" });
    }
    if (kini.current && !prefersReducedMotion()) morph.current = { dari: kini.current, t0: performance.now() };
    kartu.current?.querySelector<HTMLButtonElement>("[data-utama]")?.focus({ preventScroll: true });
  }, [i, step]);

  // Satu putaran animasi: lacak posisi target (gulir/ubah ukuran) dan gambar lubangnya.
  useEffect(() => {
    if (i < 0) return;
    let raf = 0;
    let lastKey = "";
    const frame = (now: number) => {
      const el = lihat(step.target);
      const r = el ? el.getBoundingClientRect() : null;
      const key = r ? `${Math.round(r.left)}|${Math.round(r.top)}|${Math.round(r.width)}|${Math.round(r.height)}|${innerWidth}|${innerHeight}` : `pusat|${innerWidth}|${innerHeight}`;
      if (key !== lastKey) {
        lastKey = key;
        setBox(r);
        // warna sorot mengikuti tempatnya (suasana Studio, aksen situs, atau tema profil)
        if (el) {
          const cs = getComputedStyle(el);
          const a = cs.getPropertyValue("--sh-accent").trim() || cs.getPropertyValue("--accent").trim();
          if (a) setAksen(a);
        }
      }
      const tujuan = bentukLubang(r);
      let poly = tujuan;
      const m = morph.current;
      if (m) {
        const t = Math.min(1, (now - m.t0) / MORPH_MS);
        poly = lerpPoly(m.dari, tujuan, ease.inOut(t));
        if (t >= 1) morph.current = null;
      }
      kini.current = poly;
      const d = pathOf(poly);
      lubang.current?.setAttribute("d", `M0 0H${innerWidth}V${innerHeight}H0Z${d}`);
      garis.current?.setAttribute("d", d);
      raf = requestAnimationFrame(frame);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [i, step]);

  useEffect(() => {
    // Fase capture: tombol tur tidak ikut menggerakkan halaman di belakangnya (mis. ruangan Rumah, timer Studio).
    const on = (e: KeyboardEvent) => {
      const k = e.key === "Escape" ? onClose : e.key === "ArrowRight" ? () => pindah(1) : e.key === "ArrowLeft" ? () => pindah(-1) : null;
      if (!k) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      k();
    };
    window.addEventListener("keydown", on, true);
    return () => window.removeEventListener("keydown", on, true);
  }, [pindah, onClose]);

  useLayoutEffect(() => {
    if (kartu.current) setKartuH(kartu.current.offsetHeight);
  }, [i, box]);

  if (i < 0) return null;

  // Letak kartu: di bawah target bila muat, di atasnya bila tidak, di bawah layar bila target sangat tinggi.
  const vw = typeof window === "undefined" ? 1200 : innerWidth;
  const vh = typeof window === "undefined" ? 800 : innerHeight;
  const lebar = Math.min(360, vw - 24);
  let left = vw / 2 - lebar / 2;
  let top = vh / 2 + 52;
  if (box) {
    left = Math.max(12, Math.min(vw - lebar - 12, box.left + box.width / 2 - lebar / 2));
    if (box.bottom + PAD + GAP + kartuH < vh - 8) top = box.bottom + PAD + GAP;
    else if (box.top - PAD - GAP - kartuH > 8) top = box.top - PAD - GAP - kartuH;
    else top = vh - kartuH - 16;
  }
  // Langkah yang targetnya tersembunyi akan dilewati, jadi "terakhir" = tidak ada lagi yang bisa ditampilkan.
  const terakhir = !langkah.slice(i + 1).some((l) => !l.target || tampak(lihat(l.target)));

  return createPortal(
    <div className="fixed inset-0 z-[95]" data-tur-aktif={id}>
      <svg aria-hidden className="absolute inset-0 h-full w-full">
        <path ref={lubang} fillRule="evenodd" fill="rgb(6 5 14 / 0.64)" style={{ pointerEvents: "visiblePainted" }} />
        <path ref={garis} fill="none" stroke={aksen} strokeWidth="2" strokeLinejoin="round" style={{ filter: `drop-shadow(0 0 10px ${aksen})` }} className="pointer-events-none" />
      </svg>
      <AnimatePresence mode="wait">
        <motion.div
          key={i}
          ref={kartu}
          role="dialog"
          aria-modal="true"
          aria-labelledby="tur-judul"
          aria-describedby="tur-isi"
          initial={{ opacity: 0, y: arah * 10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -arah * 6 }}
          transition={{ duration: 0.22, ease: [0.2, 0, 0, 1] }}
          data-theme="dark"
          className="absolute rounded-2xl border border-white/12 bg-[#14111f]/95 p-4 text-white shadow-[0_24px_60px_-20px_rgba(0,0,0,0.8)] backdrop-blur"
          style={{ left, top, width: lebar }}
        >
          <div className="flex items-center justify-between gap-3">
            <p className="text-[11px] font-semibold uppercase tracking-[0.14em]" style={{ color: aksen }}>
              {tur.judul} · <span className="tabular">{langkah.slice(0, i).filter(ada).length + 1}/{langkah.filter(ada).length}</span>
            </p>
            <button type="button" onClick={onClose} aria-label="Tutup tur" className="-mr-1 inline-flex h-7 w-7 items-center justify-center rounded-full text-white/50 hover:bg-white/10 hover:text-white">
              <X className="h-4 w-4" />
            </button>
          </div>
          <p id="tur-judul" className="mt-1.5 text-[16px] font-semibold leading-snug">
            {step.judul}
          </p>
          <p id="tur-isi" className="mt-1 text-[13.5px] leading-relaxed text-white/70">
            {step.isi}
          </p>
          <div className="mt-3 flex items-center gap-1" aria-hidden>
            {langkah.map((_, k) => (
              <span key={k} className="h-1 flex-1 rounded-full transition-colors duration-300" style={{ background: k <= i ? aksen : "rgb(255 255 255 / 0.12)" }} />
            ))}
          </div>
          <div className="mt-3 flex items-center gap-2">
            <button type="button" onClick={onClose} className="mr-auto text-[12px] font-semibold text-white/50 hover:text-white">
              Lewati
            </button>
            {i > 0 && (
              <button type="button" onClick={() => pindah(-1)} className="inline-flex h-9 items-center gap-1 rounded-full border border-white/15 px-3 text-[13px] font-semibold hover:bg-white/10">
                <ArrowLeft className="h-4 w-4" /> Kembali
              </button>
            )}
            <button type="button" data-utama onClick={() => pindah(1)} className="inline-flex h-9 items-center gap-1 rounded-full px-4 text-[13px] font-semibold text-[#0b0a10]" style={{ background: aksen }}>
              {terakhir ? "Selesai" : "Lanjut"} {!terakhir && <ArrowRight className="h-4 w-4" />}
            </button>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>,
    document.body,
  );
}
