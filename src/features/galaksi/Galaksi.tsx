"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
type OrbitImpl = React.ComponentRef<typeof OrbitControls>;
import { ArrowLeft, Headphones, X } from "lucide-react";
import { KaryaArt } from "@/components/art/KaryaArt";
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

/** 3.000 titik uji skala (bukan karya nyata), menunjukkan galaksi tetap ringan. */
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

interface Placed {
  k: Karya;
  pos: THREE.Vector3;
}

const dummy = new THREE.Object3D();
const tint = new THREE.Color();
const WHITE = new THREE.Color("#ffffff");
const pulseOf = (k: Karya, t: number) => (k.format === "gelombang" ? 1 + Math.sin(t * ((k.audio?.bpm ?? 80) / 60) * Math.PI) * 0.12 : k.isFirst ? 1 + Math.sin(t * 3) * 0.25 : 1);

/** Semua bintang satu bentuk digambar dalam satu draw call; yang berdenyut saja diperbarui tiap frame. */
function StarGroup({ items, selected, onSelect, children }: { items: Placed[]; selected: string | null; onSelect: (k: Karya) => void; children: React.ReactNode }) {
  const core = useRef<THREE.InstancedMesh>(null);
  const halo = useRef<THREE.InstancedMesh>(null);
  const animated = useMemo(() => items.flatMap((p, i) => (p.k.format === "gelombang" || p.k.isFirst ? [i] : [])), [items]);
  const place = (mesh: THREE.InstancedMesh, i: number, scale: number) => {
    dummy.position.copy(items[i].pos);
    dummy.scale.setScalar(scale);
    dummy.updateMatrix();
    mesh.setMatrixAt(i, dummy.matrix);
  };
  const lastSelected = useRef(-1);

  useLayoutEffect(() => {
    if (!core.current || !halo.current) return;
    items.forEach((p, i) => {
      const s = signalOf(p.k);
      place(core.current!, i, s);
      place(halo.current!, i, s * 3.2);
      tint.set(p.k.palette[2] ?? "#c9b8ff").lerp(WHITE, 0.25);
      core.current!.setColorAt(i, tint);
      halo.current!.setColorAt(i, tint);
    });
    core.current.instanceMatrix.needsUpdate = true;
    halo.current.instanceMatrix.needsUpdate = true;
    if (core.current.instanceColor) core.current.instanceColor.needsUpdate = true;
    if (halo.current.instanceColor) halo.current.instanceColor.needsUpdate = true;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items]);

  useFrame((s) => {
    const mesh = core.current;
    if (!mesh) return;
    const t = s.clock.elapsedTime;
    const sel = selected ? items.findIndex((p) => p.k.id === selected) : -1;
    for (const i of animated) place(mesh, i, signalOf(items[i].k) * pulseOf(items[i].k, t) * (i === sel ? 1.6 : 1));
    if (lastSelected.current >= 0 && lastSelected.current !== sel) place(mesh, lastSelected.current, signalOf(items[lastSelected.current].k));
    if (sel >= 0) place(mesh, sel, signalOf(items[sel].k) * pulseOf(items[sel].k, t) * 1.6);
    lastSelected.current = sel;
    if (animated.length || sel >= 0) mesh.instanceMatrix.needsUpdate = true;
  });

  if (!items.length) return null;
  return (
    <>
      <instancedMesh
        ref={core}
        args={[undefined, undefined, items.length]}
        onClick={(e) => {
          e.stopPropagation();
          if (e.instanceId != null) onSelect(items[e.instanceId].k);
        }}
        onPointerOver={() => (document.body.style.cursor = "pointer")}
        onPointerOut={() => (document.body.style.cursor = "")}
      >
        {children}
        <meshBasicMaterial />
      </instancedMesh>
      <instancedMesh ref={halo} args={[undefined, undefined, items.length]} raycast={() => null}>
        <sphereGeometry args={[1, 12, 12]} />
        <meshBasicMaterial transparent opacity={0.12} blending={THREE.AdditiveBlending} depthWrite={false} />
      </instancedMesh>
    </>
  );
}

function Rings({ items }: { items: Placed[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    if (!ref.current) return;
    items.forEach((p, i) => {
      dummy.position.copy(p.pos);
      dummy.rotation.set(Math.PI / 2.4, 0, 0);
      dummy.scale.setScalar(signalOf(p.k) * 2.2);
      dummy.updateMatrix();
      ref.current!.setMatrixAt(i, dummy.matrix);
      ref.current!.setColorAt(i, tint.set(p.k.palette[2] ?? "#c9b8ff").lerp(WHITE, 0.25));
    });
    dummy.rotation.set(0, 0, 0);
    ref.current.instanceMatrix.needsUpdate = true;
  }, [items]);
  if (!items.length) return null;
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]} raycast={() => null}>
      <torusGeometry args={[1, 0.04, 6, 32]} />
      <meshBasicMaterial transparent opacity={0.7} />
    </instancedMesh>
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
  const groups = useMemo(() => {
    const faceted = (p: Placed) => ["repo", "cartridge", "situs"].includes(p.k.format);
    return { round: placed.filter((p) => !faceted(p)), faceted: placed.filter(faceted), ringed: placed.filter((p) => p.k.format === "layar" || p.k.format === "panggung") };
  }, [placed]);
  // Satu jembatan terbaik per karya, supaya langit tidak penuh garis saat karya bertambah.
  const pairs = useMemo(() => {
    const seen = new Set<string>();
    const out: [THREE.Vector3, THREE.Vector3][] = [];
    for (const a of placed) {
      let best: Placed | null = null;
      let bestS = 0.93;
      for (const b of placed) {
        if (a === b || a.k.craft === b.k.craft) continue;
        const s = cosine(a.k.rasa, b.k.rasa);
        if (s > bestS) {
          bestS = s;
          best = b;
        }
      }
      if (!best) continue;
      const key = a.k.id < best.k.id ? `${a.k.id}|${best.k.id}` : `${best.k.id}|${a.k.id}`;
      if (!seen.has(key)) {
        seen.add(key);
        out.push([a.pos, best.pos]);
      }
    }
    return out.slice(0, 70);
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
  // Label DOM dibatasi: yang paling kuat Signal-nya, ditambah karya yang sedang dipilih.
  const labelled = useMemo(() => {
    const top = [...placed].sort((a, b) => signalOf(b.k) - signalOf(a.k)).slice(0, 36);
    const sel = selected && !top.some((p) => p.k.id === selected.id) ? placed.find((p) => p.k.id === selected.id) : undefined;
    return sel ? [...top, sel] : top;
  }, [placed, selected]);
  const anchorList = useMemo<Anchor[]>(
    () => [
      ...labelled.map(({ k, pos }) => ({
        id: `s-${k.id}`,
        position: [pos.x, pos.y + signalOf(k) + 1.1, pos.z] as [number, number, number],
        distanceFactor: 7,
        fade: (d: number) => (selected?.id === k.id ? 1 : Math.max(0, Math.min(1, (16 - d) / 7))),
      })),
      ...RASI.map((r) => ({ id: `r-${r.id}`, position: [r.pos[0], r.pos[1] + 5.5, r.pos[2]] as [number, number, number], distanceFactor: 26, fade: () => 1 })),
    ],
    [labelled, selected],
  );

  const neighbours = useMemo(
    () =>
      selected
        ? placed
            .filter((x) => x.k.id !== selected.id && x.k.craft !== selected.craft)
            .map((x) => ({ k: x.k, s: cosine(selected.rasa, x.k.rasa) }))
            .sort((a, b) => b.s - a.s)
            .slice(0, 3)
        : [],
    [placed, selected],
  );

  return (
    <div className="fixed inset-0 z-[55] bg-[#05030b] text-paper" data-theme="dark">
      <Canvas dpr={[1, 1.5]} camera={{ position: [0, 6, 34], fov: 55 }} onPointerMissed={() => setSelected(null)}>
        <color attach="background" args={["#05030b"]} />
        <fog attach="fog" args={["#05030b", 30, 80]} />
        <Dust />
        <Bridges pairs={pairs} />
        <StarGroup items={groups.round} selected={selected?.id ?? null} onSelect={select}>
          <sphereGeometry args={[1, 16, 16]} />
        </StarGroup>
        <StarGroup items={groups.faceted} selected={selected?.id ?? null} onSelect={select}>
          <octahedronGeometry args={[1, 0]} />
        </StarGroup>
        <Rings items={groups.ringed} />
        <AnchorProjector anchors={anchorList} map={anchors.map} />
        <OrbitControls ref={controls} enableDamping dampingFactor={0.06} autoRotate={!selected} autoRotateSpeed={0.25} minDistance={3} maxDistance={60} />
        <FlyTo target={fly} controls={controls} />
      </Canvas>

      <AnchorLayer>
        {labelled.map(({ k }) => (
          <AnchorLabel key={k.id} id={`s-${k.id}`} refFor={anchors.ref}>
            <button type="button" onClick={() => select(k)} aria-label={`Pilih ${k.title}`} className="block w-28 transition-transform hover:scale-105">
              <span className="block overflow-hidden rounded-md border border-white/20 shadow-[0_8px_30px_rgba(0,0,0,0.6)]">
                <KaryaArt karya={k} ratio={1} fit="cover" sizes="112px" className="block aspect-square w-full" grain={false} />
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
              <KaryaArt karya={selected} ratio={16 / 10} fit="cover" className="block aspect-[16/10] w-full" />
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
                          <span className="h-9 w-9 shrink-0 overflow-hidden rounded-md"><KaryaArt karya={n.k} ratio={1} fit="cover" className="h-full w-full" grain={false} /></span>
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
