"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
type OrbitImpl = React.ComponentRef<typeof OrbitControls>;
import { ArrowLeft, Headphones, X } from "lucide-react";
import { Artwork } from "@/components/art/Artwork";
import { Avatar } from "@/components/ui/primitives";
import { useJev } from "@/features/jev/store";
import { AnchorLabel, AnchorLayer, AnchorProjector, useAnchorRefs, type Anchor } from "@/features/three/ScreenAnchors";
import { findCreator } from "@/lib/data/creators";
import { karya } from "@/lib/data/karya";
import { CRAFT_LABEL } from "@/lib/core/labels";
import { cosine, moodPoint, rasaLabel, sharedReasons, topDims } from "@/lib/core/rasa";
import type { Karya } from "@/lib/core/types";
import { usePlayer } from "@/lib/stores/player";
import { cn, rng } from "@/lib/utils";

/**
 * Galaksi Karya (plan/13 §2.2). Posisi dari Spektrum Rasa (di produksi:
 * UMAP 3D offline + penempatan kNN untuk karya baru). Ukuran bintang =
 * Signal (kritik berguna, Rak), bukan like. Jembatan = Titik Silang.
 */

const RASI = [
  { id: "melankolis", label: "Rasi Melankolis–Hangat", pos: [-6, -2, 2], color: "#c9b8ff" },
  { id: "riuh", label: "Rasi Riuh–Urban", pos: [7, 6, -3], color: "#ff9ab0" },
  { id: "tenang", label: "Rasi Tenang–Organik", pos: [8, -5, 4], color: "#9fe0c0" },
  { id: "ceria", label: "Rasi Ceria–Nostalgia", pos: [2, 5, 7], color: "#ffd59a" },
  { id: "sunyi", label: "Rasi Sunyi–Dingin", pos: [-9, 3, -6], color: "#9fc8ff" },
] as const;

function positionOf(k: Karya): THREE.Vector3 {
  const m = moodPoint(k.rasa);
  const r = rng(k.art.seed + 17);
  const depth = (k.rasa.organik - k.rasa.urban) * 6 + (k.rasa.nostalgia - k.rasa.futuristik) * 4;
  return new THREE.Vector3(m.x * 11 + (r() - 0.5) * 2.2, m.y * 8 + (r() - 0.5) * 2.2, depth + (r() - 0.5) * 3);
}

const dustVert = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aPhase;
  uniform float uTime;
  varying vec3 vColor;
  varying float vTw;
  void main() {
    vColor = aColor;
    vTw = 0.65 + 0.35 * sin(uTime * 1.3 + aPhase);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (260.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;
const dustFrag = /* glsl */ `
  varying vec3 vColor;
  varying float vTw;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(vColor, a * a * vTw);
  }
`;

/** 3.000 titik uji skala (bukan karya nyata) — menunjukkan galaksi tetap ringan. */
function Dust() {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const geo = useMemo(() => {
    const n = 3000;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const size = new Float32Array(n);
    const phase = new Float32Array(n);
    const r = rng(2026);
    const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const cl = RASI[i % RASI.length];
      const spread = 3.5 + r() * 3;
      const th = r() * Math.PI * 2;
      const ph = Math.acos(2 * r() - 1);
      const rad = Math.pow(r(), 0.6) * spread;
      pos[i * 3] = cl.pos[0] + Math.sin(ph) * Math.cos(th) * rad;
      pos[i * 3 + 1] = cl.pos[1] + Math.cos(ph) * rad * 0.7;
      pos[i * 3 + 2] = cl.pos[2] + Math.sin(ph) * Math.sin(th) * rad;
      c.set(cl.color).lerp(new THREE.Color("#ffffff"), r() * 0.5);
      col.set([c.r, c.g, c.b], i * 3);
      size[i] = 0.4 + Math.pow(r(), 3) * 2.2;
      phase[i] = r() * 10;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    g.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
    return g;
  }, []);
  useFrame((s) => mat.current && (mat.current.uniforms.uTime.value = s.clock.elapsedTime));
  return (
    <points geometry={geo}>
      <shaderMaterial ref={mat} vertexShader={dustVert} fragmentShader={dustFrag} transparent depthWrite={false} blending={THREE.AdditiveBlending} uniforms={{ uTime: { value: 0 } }} />
    </points>
  );
}

function Bridges({ pairs }: { pairs: [THREE.Vector3, THREE.Vector3][] }) {
  const geo = useMemo(() => {
    const pts: number[] = [];
    for (const [a, b] of pairs) {
      const mid = a.clone().lerp(b, 0.5).add(new THREE.Vector3(0, 1.2, 0));
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const s = curve.getPoints(24);
      for (let i = 0; i < s.length - 1; i++) pts.push(s[i].x, s[i].y, s[i].z, s[i + 1].x, s[i + 1].y, s[i + 1].z);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, [pairs]);
  const mat = useRef<THREE.LineBasicMaterial>(null);
  useFrame((s) => mat.current && (mat.current.opacity = 0.35 + Math.sin(s.clock.elapsedTime * 1.4) * 0.15));
  return (
    <lineSegments geometry={geo}>
      <lineBasicMaterial ref={mat} color="#c9b8ff" transparent opacity={0.4} blending={THREE.AdditiveBlending} depthWrite={false} />
    </lineSegments>
  );
}

/** Ukuran bintang = Signal (kritik, obrolan, Rak), bukan like. */
const signalOf = (k: Karya) => 0.22 + Math.min(0.4, (k.critiques.length * 3 + k.comments.length + k.appreciations / 120) * 0.04);

function Star({ k, pos, selected, onSelect }: { k: Karya; pos: THREE.Vector3; selected: boolean; onSelect: (k: Karya) => void }) {
  const mesh = useRef<THREE.Mesh>(null);
  const signal = signalOf(k);
  const color = useMemo(() => new THREE.Color(k.palette[2] ?? "#c9b8ff").lerp(new THREE.Color("#ffffff"), 0.25), [k.palette]);
  useFrame((s) => {
    if (mesh.current) {
      const pulse = k.format === "gelombang" ? 1 + Math.sin(s.clock.elapsedTime * ((k.audio?.bpm ?? 80) / 60) * Math.PI) * 0.12 : k.isFirst ? 1 + Math.sin(s.clock.elapsedTime * 3) * 0.25 : 1;
      mesh.current.scale.setScalar(signal * pulse * (selected ? 1.6 : 1));
    }
  });
  return (
    <group position={pos}>
      <mesh ref={mesh} onClick={(e) => { e.stopPropagation(); onSelect(k); }} onPointerOver={() => (document.body.style.cursor = "pointer")} onPointerOut={() => (document.body.style.cursor = "")}>
        {k.format === "repo" || k.format === "cartridge" ? <octahedronGeometry args={[1, 0]} /> : <sphereGeometry args={[1, 20, 20]} />}
        <meshBasicMaterial color={color} />
      </mesh>
      <mesh scale={signal * 3.2}>
        <sphereGeometry args={[1, 16, 16]} />
        <meshBasicMaterial color={color} transparent opacity={0.12} blending={THREE.AdditiveBlending} depthWrite={false} />
      </mesh>
      {(k.format === "layar" || k.format === "panggung") && (
        <mesh rotation={[Math.PI / 2.4, 0, 0]} scale={signal * 2.2}>
          <torusGeometry args={[1, 0.04, 8, 48]} />
          <meshBasicMaterial color={color} transparent opacity={0.7} />
        </mesh>
      )}
    </group>
  );
}

function FlyTo({ target, controls }: { target: THREE.Vector3 | null; controls: React.RefObject<OrbitImpl | null> }) {
  const { camera } = useThree();
  const t = useRef(0);
  const from = useRef({ pos: new THREE.Vector3(), tgt: new THREE.Vector3() });
  const key = target ? `${target.x},${target.y},${target.z}` : "";
  useEffect(() => {
    if (!target) return;
    t.current = 0;
    from.current.pos.copy(camera.position);
    from.current.tgt.copy(controls.current?.target ?? new THREE.Vector3());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  useFrame((_, dt) => {
    if (!target || t.current >= 1 || !controls.current) return;
    t.current = Math.min(1, t.current + dt / 2.2);
    const e = t.current < 0.5 ? 4 * t.current ** 3 : 1 - Math.pow(-2 * t.current + 2, 3) / 2;
    const dir = from.current.pos.clone().sub(from.current.tgt).normalize();
    const endPos = target.clone().add(dir.multiplyScalar(7.5)).add(new THREE.Vector3(0, 1.2, 0));
    camera.position.lerpVectors(from.current.pos, endPos, e);
    // lengkung: naik sedikit di tengah perjalanan
    camera.position.y += Math.sin(e * Math.PI) * 3;
    controls.current.target.lerpVectors(from.current.tgt, target, e);
    controls.current.update();
  });
  return null;
}

export function Galaksi() {
  const sp = useSearchParams();
  const [selected, setSelected] = useState<Karya | null>(null);
  const [fly, setFly] = useState<THREE.Vector3 | null>(null);
  const [rasi, setRasi] = useState<string | null>(null);
  const controls = useRef<OrbitImpl>(null);
  const play = usePlayer((s) => s.play);
  const jevTarget = useJev((s) => s.galaxyTarget);

  const placed = useMemo(() => karya.map((k) => ({ k, pos: positionOf(k) })), []);
  const pairs = useMemo(() => {
    const out: [THREE.Vector3, THREE.Vector3][] = [];
    for (const a of placed)
      for (const b of placed) {
        if (a.k.id >= b.k.id || a.k.craft === b.k.craft) continue;
        if (cosine(a.k.rasa, b.k.rasa) > 0.93) out.push([a.pos, b.pos]);
      }
    return out;
  }, [placed]);

  const flyToMood = (mood: string) => {
    const best = [...placed].sort((a, b) => (b.k.rasa[mood as keyof Karya["rasa"]] ?? 0) - (a.k.rasa[mood as keyof Karya["rasa"]] ?? 0))[0];
    if (best) {
      setFly(best.pos.clone());
      setSelected(best.k);
      setRasi(mood);
    }
  };

  useEffect(() => {
    const m = sp.get("mood");
    if (m) setTimeout(() => flyToMood(m), 900);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!jevTarget) return;
    if (jevTarget.karyaId) {
      const p = placed.find((x) => x.k.id === jevTarget.karyaId);
      if (p) {
        setFly(p.pos.clone());
        setSelected(p.k);
      }
    } else if (jevTarget.mood) flyToMood(jevTarget.mood);
    else {
      setFly(new THREE.Vector3(0, 0, 0));
      setSelected(null);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jevTarget?.n]);

  const select = (k: Karya) => {
    const p = placed.find((x) => x.k.id === k.id)!;
    setSelected(k);
    setFly(p.pos.clone());
    if (k.format === "gelombang") play(k, 20);
  };

  // Label layar: thumbnail karya muncul saat bintang didekati (zoom semantik) + nama rasi.
  const anchors = useAnchorRefs();
  const anchorList = useMemo<Anchor[]>(
    () => [
      ...placed.map(({ k, pos }) => ({
        id: `s-${k.id}`,
        position: [pos.x, pos.y + signalOf(k) + 1.1, pos.z] as [number, number, number],
        distanceFactor: 7,
        fade: (d: number) => (selected?.id === k.id ? 1 : Math.max(0, Math.min(1, (16 - d) / 7))),
      })),
      ...RASI.map((r) => ({ id: `r-${r.id}`, position: [r.pos[0], r.pos[1] + 5.5, r.pos[2]] as [number, number, number], distanceFactor: 26, fade: () => 1 })),
    ],
    [placed, selected],
  );

  const neighbours = selected
    ? placed
        .filter((x) => x.k.id !== selected.id && x.k.craft !== selected.craft)
        .map((x) => ({ k: x.k, s: cosine(selected.rasa, x.k.rasa) }))
        .sort((a, b) => b.s - a.s)
        .slice(0, 3)
    : [];

  return (
    <div className="fixed inset-0 z-[55] bg-[#05030b] text-paper" data-theme="dark">
      <Canvas dpr={[1, 2]} camera={{ position: [0, 6, 34], fov: 55 }} onPointerMissed={() => setSelected(null)}>
        <color attach="background" args={["#05030b"]} />
        <fog attach="fog" args={["#05030b", 30, 80]} />
        <Dust />
        <Bridges pairs={pairs} />
        {placed.map(({ k, pos }) => (
          <Star key={k.id} k={k} pos={pos} selected={selected?.id === k.id} onSelect={select} />
        ))}
        <AnchorProjector anchors={anchorList} map={anchors.map} />
        <OrbitControls ref={controls} enableDamping dampingFactor={0.06} autoRotate={!selected} autoRotateSpeed={0.25} minDistance={3} maxDistance={60} />
        <FlyTo target={fly} controls={controls} />
      </Canvas>

      <AnchorLayer>
        {placed.map(({ k }) => (
          <AnchorLabel key={k.id} id={`s-${k.id}`} refFor={anchors.ref}>
            <button type="button" onClick={() => select(k)} aria-label={`Pilih ${k.title}`} className="block w-28 transition-transform hover:scale-105">
              <span className="block overflow-hidden rounded-md border border-white/20 shadow-[0_8px_30px_rgba(0,0,0,0.6)]">
                <Artwork scene={k.art.scene} seed={k.art.seed} palette={k.palette} ratio={1} fit="cover" className="block aspect-square w-full" grain={false} />
              </span>
              <span className="mt-1 block truncate text-center text-[10px] font-semibold text-white">{k.title}</span>
            </button>
          </AnchorLabel>
        ))}
        {RASI.map((r) => (
          <AnchorLabel key={r.id} id={`r-${r.id}`} refFor={anchors.ref}>
            <button type="button" onClick={() => flyToMood(r.id)} className="whitespace-nowrap text-[13px] font-semibold uppercase tracking-[0.18em] text-white/50 hover:text-white">
              {r.label}
            </button>
          </AnchorLabel>
        ))}
      </AnchorLayer>

      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start gap-3 p-4 sm:p-6">
        <Link href="/jelajah" className="pointer-events-auto inline-flex h-10 items-center gap-2 rounded-full bg-white/10 px-3.5 text-sm font-semibold backdrop-blur hover:bg-white/20">
          <ArrowLeft className="h-4 w-4" /> Jelajah
        </Link>
        <div>
          <p className="font-display text-2xl">Galaksi Karya</p>
          <p className="text-[12.5px] text-white/55">Disusun oleh rasa, bukan popularitas. Ukuran bintang = Signal.</p>
        </div>
      </header>

      <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-2">
          {RASI.map((r) => (
            <button key={r.id} type="button" onClick={() => flyToMood(r.id)} className={cn("inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-[12.5px] font-semibold backdrop-blur transition-colors", rasi === r.id ? "border-white/60 bg-white/15" : "border-white/15 bg-white/5 hover:bg-white/10")}>
              <span className="h-2 w-2 rounded-full" style={{ background: r.color }} /> {rasaLabel(r.id as never)}
            </button>
          ))}
          <button type="button" onClick={() => { setFly(new THREE.Vector3(0, 0, 0)); setSelected(null); setRasi(null); }} className="h-9 rounded-full px-3.5 text-[12.5px] font-semibold text-white/60 hover:text-white">
            Semua
          </button>
        </div>
        <p className="mt-3 text-center text-[11.5px] text-white/40">
          {karya.length} karya showcase + 3.000 titik uji skala · garis lavender = titik silang lintas disiplin · seret untuk memutar, scroll untuk mendekat
        </p>
      </div>

      <AnimatePresence>
        {selected && (
          <motion.aside
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 40 }}
            transition={{ type: "spring", stiffness: 300, damping: 32 }}
            className="absolute right-3 top-20 w-[min(92vw,340px)] overflow-hidden rounded-[var(--radius-lg)] border border-white/10 bg-[#0f0b1e]/85 backdrop-blur-xl sm:right-6"
          >
            <button type="button" onClick={() => setSelected(null)} aria-label="Tutup" className="absolute right-2 top-2 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/40"><X className="h-4 w-4" /></button>
            <Link href={`/k/${selected.id}`} className="block">
              <Artwork scene={selected.art.scene} seed={selected.art.seed} palette={selected.palette} ratio={16 / 10} fit="cover" className="block aspect-[16/10] w-full" />
            </Link>
            <div className="p-4">
              <p className="eyebrow text-lavender">{CRAFT_LABEL[selected.craft]} · {selected.sub}</p>
              <p className="mt-1.5 text-lg font-semibold">{selected.title}</p>
              <p className="mt-1 flex items-center gap-2 text-[13px] text-white/60"><Avatar handle={selected.owner} size={20} /> {findCreator(selected.owner)?.name} · {findCreator(selected.owner)?.city}</p>
              <p className="mt-3 text-[12.5px] text-white/60">Rasa: {topDims(selected.rasa).map(rasaLabel).join(" · ")}</p>
              {neighbours.length > 0 && (
                <div className="mt-4 border-t border-white/10 pt-3">
                  <p className="eyebrow text-white/40">Bersilangan dengan</p>
                  <ul className="mt-2 space-y-2">
                    {neighbours.map((n) => (
                      <li key={n.k.id}>
                        <button type="button" onClick={() => select(n.k)} className="flex w-full items-center gap-2.5 text-left">
                          <span className="h-9 w-9 shrink-0 overflow-hidden rounded-md"><Artwork scene={n.k.art.scene} seed={n.k.art.seed} palette={n.k.palette} ratio={1} fit="cover" className="h-full w-full" grain={false} /></span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-semibold">{n.k.title}</span>
                            <span className="block truncate text-[11px] text-white/50">{sharedReasons(selected, n.k, 2).join(" · ")}</span>
                          </span>
                          <span className="tabular text-[11px] text-white/40">{Math.round(n.s * 100)}%</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="mt-4 flex gap-2">
                <Link href={`/k/${selected.id}`} className="inline-flex h-9 flex-1 items-center justify-center rounded-full bg-lavender text-[13px] font-semibold text-night">Buka karya</Link>
                {selected.format === "gelombang" && (
                  <button type="button" onClick={() => play(selected)} className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-3 text-[13px] font-semibold"><Headphones className="h-4 w-4" /> Dengar</button>
                )}
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </div>
  );
}
