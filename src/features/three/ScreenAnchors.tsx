"use client";

import { useFrame, useThree } from "@react-three/fiber";
import { useCallback, useRef } from "react";
import * as THREE from "three";

/**
 * Label DOM yang menempel pada titik 3D, tanpa `<Html>` dari drei.
 *
 * `<Html>` membuat satu React root per label dan meng-unmount-nya secara
 * sinkron saat scene dirender ulang. Itu memicu "Attempted to synchronously
 * unmount a root" dan crash `removeChild` saat keluar halaman. Di sini semua
 * label hidup di satu pohon React biasa (overlay di atas kanvas); posisi,
 * skala, dan opasitasnya ditulis langsung ke style tiap frame, tanpa re-render.
 */

export interface Anchor {
  id: string;
  position: [number, number, number];
  /** opasitas berdasarkan jarak kamera (default: selalu 1) */
  fade?: (distance: number) => number;
  /** skala ≈ distanceFactor / jarak, dibatasi agar tetap terbaca */
  distanceFactor?: number;
}

export function useAnchorRefs() {
  const map = useRef(new Map<string, HTMLElement>());
  const ref = useCallback(
    (id: string) => (el: HTMLElement | null) => {
      if (el) map.current.set(id, el);
      else map.current.delete(id);
    },
    [],
  );
  return { map, ref };
}

/** Dipasang di dalam `<Canvas>`; memproyeksikan setiap anchor ke koordinat layar. */
export function AnchorProjector({ anchors, map }: { anchors: Anchor[]; map: React.RefObject<Map<string, HTMLElement>> }) {
  const { camera, size } = useThree();
  const v = useRef(new THREE.Vector3());
  const w = useRef(new THREE.Vector3());
  useFrame(() => {
    for (const a of anchors) {
      const el = map.current.get(a.id);
      if (!el) continue;
      w.current.set(a.position[0], a.position[1], a.position[2]);
      const d = camera.position.distanceTo(w.current);
      v.current.copy(w.current).project(camera);
      const behind = v.current.z > 1 || v.current.z < -1;
      const opacity = behind ? 0 : (a.fade?.(d) ?? 1);
      const x = (v.current.x * 0.5 + 0.5) * size.width;
      const y = (-v.current.y * 0.5 + 0.5) * size.height;
      const s = a.distanceFactor ? Math.min(1.8, Math.max(0.35, a.distanceFactor / d)) : 1;
      el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%) scale(${s.toFixed(3)})`;
      el.style.opacity = opacity.toFixed(3);
      el.style.visibility = opacity < 0.02 ? "hidden" : "visible";
      el.style.pointerEvents = opacity > 0.3 ? "auto" : "none";
      el.style.zIndex = String(Math.round((1 - v.current.z) * 1000));
    }
  });
  return null;
}

/** Wadah overlay: diletakkan di elemen yang sama dengan kanvas. */
export function AnchorLayer({ children }: { children: React.ReactNode }) {
  // `isolate`: z-index antar-label tidak bocor ke panel/header di atas kanvas.
  return <div className="pointer-events-none absolute inset-0 isolate overflow-hidden">{children}</div>;
}

/** Satu label; mulai tersembunyi sampai proyektor menempatkannya. */
export function AnchorLabel({ id, refFor, children }: { id: string; refFor: (id: string) => (el: HTMLElement | null) => void; children: React.ReactNode }) {
  return (
    <div ref={refFor(id)} className="absolute left-0 top-0 will-change-transform" style={{ visibility: "hidden", opacity: 0 }}>
      {children}
    </div>
  );
}
