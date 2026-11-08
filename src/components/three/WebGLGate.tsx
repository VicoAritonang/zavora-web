"use client";

import { useEffect, useState, type ReactNode } from "react";
import { hasWebGL } from "@/lib/utils";

/**
 * Pasang konten 3D hanya bila WebGL tersedia; selain itu tampilkan padanan 2D.
 * Sebelum hidrasi selesai yang tampil adalah `pending` (atau fallback), jadi SSR &
 * klien selalu cocok dan perangkat ber-WebGL tidak melihat kedipan versi 2D.
 */
export function WebGLGate({ children, fallback, pending }: { children: ReactNode; fallback: ReactNode; pending?: ReactNode }) {
  const [ok, setOk] = useState<boolean | null>(null);
  useEffect(() => setOk(hasWebGL()), []);
  if (ok === null) return <>{pending ?? fallback}</>;
  return <>{ok ? children : fallback}</>;
}
