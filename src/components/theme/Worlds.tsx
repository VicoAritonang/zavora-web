"use client";

import { useEffect, useRef } from "react";
import { startAtmosphere } from "./atmosphere";

// Bayangan daun memakai elips, kosakata yang sama dengan simbol. Di-seed supaya SSR dan klien sama.
function leafShadows(seed: number, count: number) {
  let s = seed;
  const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  return Array.from({ length: count }, () => {
    const cx = Math.round(760 + r() * 460);
    const cy = Math.round(-30 + r() * 340);
    const rx = Math.round(24 + r() * 46);
    return { cx, cy, rx, ry: Math.round(rx * 0.47), a: Math.round(-27 + (r() - 0.5) * 46) };
  });
}

const FAR = leafShadows(7, 14);
const NEAR = leafShadows(31, 12);

/** Dua dunia di balik konten: Studio Pagi dan Galeri Malam. Dipilih CSS dari data-theme. */
export function Worlds() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const beam = useRef<HTMLDivElement>(null);
  const spot = useRef<HTMLDivElement>(null);
  const dim = useRef<HTMLDivElement>(null);
  const goboFar = useRef<HTMLDivElement>(null);
  const goboNear = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (!canvas.current || !beam.current || !spot.current || !dim.current || !goboFar.current || !goboNear.current) return;
    return startAtmosphere({
      canvas: canvas.current,
      beam: beam.current,
      spot: spot.current,
      dim: dim.current,
      goboFar: goboFar.current,
      goboNear: goboNear.current,
    });
  }, []);

  const svgProps = { viewBox: "0 0 1200 800", preserveAspectRatio: "xMaxYMin slice" as const, className: "h-full w-full" };
  return (
    <>
      <div aria-hidden="true" className="world world-day">
        <div className="world-sun" />
        <div className="world-grain" />
        <div className="world-mist world-mist-a" />
        <div className="world-mist world-mist-b" />
        <div className="world-gobo">
          <div ref={goboFar} className="world-gobo-layer">
            <svg {...svgProps}>
              <g fill="#4a2fb8" transform="translate(690 -120) skewX(-20) rotate(7)">
                <rect x="0" y="0" width="26" height="1100" />
                <rect x="214" y="0" width="16" height="1100" />
                <rect x="428" y="0" width="26" height="1100" />
                <rect x="642" y="0" width="16" height="1100" />
                <rect x="-60" y="240" width="820" height="16" />
                <rect x="-60" y="520" width="820" height="26" />
                <rect x="-60" y="800" width="820" height="16" />
              </g>
              <g fill="#4a2fb8">
                {FAR.map((l) => <ellipse key={`${l.cx}-${l.cy}`} cx={l.cx} cy={l.cy} rx={l.rx} ry={l.ry} transform={`rotate(${l.a} ${l.cx} ${l.cy})`} />)}
              </g>
            </svg>
          </div>
          <div ref={goboNear} className="world-gobo-layer world-gobo-near">
            <svg {...svgProps}>
              <g fill="#4a2fb8">
                {NEAR.map((l) => <ellipse key={`${l.cx}-${l.cy}`} cx={l.cx} cy={l.cy} rx={l.rx} ry={l.ry} transform={`rotate(${l.a} ${l.cx} ${l.cy})`} />)}
              </g>
            </svg>
          </div>
        </div>
        <div className="world-cloud" />
      </div>

      <div aria-hidden="true" className="world world-night">
        <div className="world-aurora world-aurora-a" />
        <div className="world-aurora world-aurora-b" />
        <div ref={beam} className="world-beam" />
        <div ref={spot} className="world-spot" />
      </div>

      <div ref={dim} aria-hidden="true" className="world-dim" />
      <canvas ref={canvas} aria-hidden="true" className="world-canvas" />
    </>
  );
}
