"use client";

import dynamic from "next/dynamic";

/**
 * Studio Hours hanya dirender di peramban: halamannya alat yang hidup
 * (timer, kehadiran, kanvas), tanpa isi yang perlu diindeks. Dengan begitu
 * seluruh kode Studio tidak ikut bundel server Worker (batas 3 MB gzip).
 */

function Memuat() {
  return (
    <div data-theme="dark" className="flex min-h-dvh items-center justify-center bg-[#0c120e] text-paper" role="status" aria-label="Membuka Studio Hours">
      <svg viewBox="0 0 100 100" className="h-14 w-14 motion-safe:animate-[rotate-slow_6s_linear_infinite]" aria-hidden>
        <polygon points="50,6 90,28 90,72 50,94 10,72 10,28" fill="none" stroke="#e8c27a" strokeWidth="3" strokeLinejoin="round" />
        <polygon points="50,26 70,38 70,62 50,74 30,62 30,38" fill="#e8c27a" opacity="0.35" />
      </svg>
    </div>
  );
}

const StudioHours = dynamic(() => import("./StudioHours").then((m) => m.StudioHours), { ssr: false, loading: Memuat });
const RumahView = dynamic(() => import("./rumah/RumahView").then((m) => m.RumahView), { ssr: false, loading: Memuat });
const MonitorView = dynamic(() => import("./MonitorView").then((m) => m.MonitorView), { ssr: false, loading: Memuat });

export const StudioHoursMuat = () => <StudioHours />;
export const RumahMuat = ({ kode }: { kode: string }) => <RumahView kode={kode} />;
export const MonitorMuat = () => <MonitorView />;
