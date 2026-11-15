"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
type OrbitImpl = React.ComponentRef<typeof OrbitControls>;
import { ArrowLeft, Headphones, Orbit as OrbitIcon, X } from "lucide-react";
import { KaryaArt } from "@/components/art/KaryaArt";
import { Avatar } from "@/components/ui/primitives";
import { useJev } from "@/features/jev/store";
import { AnchorLabel, AnchorLayer, AnchorProjector, useAnchorRefs, type Anchor } from "@/features/three/ScreenAnchors";
import { findCreator } from "@/lib/data/creators";
import { karya } from "@/lib/data/karya";
import { CRAFT_LABEL } from "@/lib/core/labels";
import { cosine, rasaLabel, sharedReasons, topDims } from "@/lib/core/rasa";
import type { Karya } from "@/lib/core/types";
import { usePlayer } from "@/lib/stores/player";
import { cn, rng } from "@/lib/utils";
import { PLANETS, findPlanet, layoutOrbits, orbitPosition, planetForMood, type Orbit, type Planet, type PlanetId } from "./planets";
import { atmoFrag, atmoVert, auraVert, dustVert, glowVert, planetFrag, planetVert, pointFrag, ringFrag, ringVert, skyFrag, skyVert, starFrag, starVert } from "./shaders";

/**
 * Galaksi Karya (plan/13 §2.2): enam Planet Rasa, masing-masing satu suasana
 * dengan permukaan & perilaku sendiri. Karya mengorbit planet yang paling
 * sesuai rasanya; yang paling kuat rasanya mengorbit paling dekat. Ukuran
 * bintang = Signal (kritik berguna, Rak), bukan like. Jembatan = Titik Silang.
 * Saat sebuah karya dipilih, semua orbit melambat lalu berhenti.
 */

const HOME = new THREE.Vector3(0, 0, 0);
const HOME_DIST = 118;

/** Ukuran bintang = Signal (kritik, obrolan, Rak), bukan like. */
const signalOf = (k: Karya) => 0.22 + Math.min(0.4, (k.critiques.length * 3 + k.comments.length + k.appreciations / 120) * 0.04);
const pulseOf = (k: Karya, t: number) => (k.format === "gelombang" ? 1 + Math.sin(t * ((k.audio?.bpm ?? 80) / 60) * Math.PI) * 0.12 : k.isFirst ? 1 + Math.sin(t * 3) * 0.25 : 1);

interface Placed {
  k: Karya;
  o: Orbit;
  /** posisi hidup, ditulis OrbitDriver tiap frame */
  pos: THREE.Vector3;
  /** titik label (di atas bintang), dibaca AnchorProjector tiap frame */
  label: [number, number, number];
}

let glowTex: THREE.Texture | null = null;
/** Tekstur cahaya lembut untuk sprite (inti galaksi, pendar planet), dibuat sekali. */
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grd.addColorStop(0, "rgba(255,255,255,1)");
  grd.addColorStop(0.18, "rgba(255,255,255,0.5)");
  grd.addColorStop(0.5, "rgba(255,255,255,0.12)");
  grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

// ── Langit & galaksi ────────────────────────────────────────────────
function Sky() {
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uA: { value: new THREE.Color("#6b35ff") }, uB: { value: new THREE.Color("#ff5fae") }, uC: { value: new THREE.Color("#4fd6ff") } }), []);
  useFrame((s) => (uniforms.uTime.value = s.clock.elapsedTime));
  return (
    <mesh raycast={() => null} renderOrder={-1}>
      <sphereGeometry args={[700, 48, 32]} />
      <shaderMaterial vertexShader={skyVert} fragmentShader={skyFrag} uniforms={uniforms} side={THREE.BackSide} depthWrite={false} />
    </mesh>
  );
}

/** Lengan spiral dari debu bintang; warnanya mengikuti planet terdekat. */
function GalaxyDust() {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const pts = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const n = 9000;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const size = new Float32Array(n);
    const phase = new Float32Array(n);
    const r = rng(2026);
    const gauss = () => (r() + r() + r() - 1.5) / 1.5;
    const c = new THREE.Color();
    const warm = new THREE.Color("#ffe6c8");
    const pc = PLANETS.map((p) => new THREE.Color(p.atmo));
    for (let i = 0; i < n; i++) {
      const arm = i % 3;
      const t = Math.pow(r(), 0.75);
      const rad = 4 + t * 78;
      const ang = (arm * Math.PI * 2) / 3 + rad * 0.085 + gauss() * (0.42 - t * 0.18);
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      const y = gauss() * (3.2 - t * 2);
      pos.set([x, y, z], i * 3);
      let best = 0;
      let bd = Infinity;
      PLANETS.forEach((p, j) => {
        const d = (p.pos[0] - x) ** 2 + (p.pos[2] - z) ** 2;
        if (d < bd) {
          bd = d;
          best = j;
        }
      });
      c.copy(pc[best]).lerp(warm, Math.max(0, 1 - rad / 22) * 0.9 + r() * 0.25);
      col.set([c.r, c.g, c.b], i * 3);
      size[i] = 0.35 + Math.pow(r(), 3.2) * 2.4;
      phase[i] = r() * 10;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    g.setAttribute("aPhase", new THREE.BufferAttribute(phase, 1));
    return g;
  }, []);
  useFrame((s, dt) => {
    if (mat.current) mat.current.uniforms.uTime.value = s.clock.elapsedTime;
    if (pts.current) pts.current.rotation.y += dt * 0.004;
  });
  return (
    <points ref={pts} geometry={geo} raycast={() => null}>
      <shaderMaterial ref={mat} vertexShader={dustVert} fragmentShader={pointFrag} transparent depthWrite={false} blending={THREE.AdditiveBlending} uniforms={{ uTime: { value: 0 } }} />
    </points>
  );
}

function Core() {
  const tex = useMemo(() => glowTexture(), []);
  return (
    <group raycast={() => null}>
      <sprite scale={30}>
        <spriteMaterial map={tex} color="#ffe2b8" transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
      </sprite>
      <sprite scale={95}>
        <spriteMaterial map={tex} color="#9a7cff" transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
      </sprite>
      <mesh raycast={() => null}>
        <sphereGeometry args={[1.3, 24, 24]} />
        <meshBasicMaterial color="#fff6e6" />
      </mesh>
    </group>
  );
}

// ── Planet ──────────────────────────────────────────────────────────
function Aura({ p }: { p: Planet }) {
  const geo = useMemo(() => {
    const n = 180;
    const seed = new Float32Array(n * 4);
    const col = new Float32Array(n * 3);
    const size = new Float32Array(n);
    const r = rng(p.style * 97 + 5);
    const cols = [new THREE.Color(p.colors[2]), new THREE.Color(p.atmo), new THREE.Color(p.colors[1])];
    for (let i = 0; i < n; i++) {
      seed.set([r() * Math.PI * 2, p.radius * (1.3 + r() * 1.9), (r() - 0.5) * p.radius * 1.6, (0.04 + r() * 0.12) * (r() < 0.5 ? -1 : 1)], i * 4);
      const c = cols[i % 3];
      col.set([c.r, c.g, c.b], i * 3);
      size[i] = 0.5 + r() * 1.6;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));
    g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    return g;
  }, [p]);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uStyle: { value: p.style }, uR: { value: p.radius } }), [p]);
  useFrame((s) => (uniforms.uTime.value = s.clock.elapsedTime));
  return (
    <points geometry={geo} raycast={() => null} frustumCulled={false}>
      <shaderMaterial vertexShader={auraVert} fragmentShader={pointFrag} uniforms={uniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  );
}

function PlanetBody({ p, active, onSelect }: { p: Planet; active: boolean; onSelect: (p: Planet) => void }) {
  const body = useRef<THREE.Mesh>(null);
  const [hover, setHover] = useState(false);
  const flash = useRef(0);
  const tex = useMemo(() => glowTexture(), []);
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uStyle: { value: p.style },
      uA: { value: new THREE.Color(p.colors[0]) },
      uB: { value: new THREE.Color(p.colors[1]) },
      uC: { value: new THREE.Color(p.colors[2]) },
      uGlow: { value: new THREE.Color(p.atmo) },
      uLight: { value: new THREE.Vector3(...p.pos).negate().normalize() },
      uFlash: { value: 0 },
      uHover: { value: 0 },
    }),
    [p],
  );
  const atmo = useMemo(() => ({ uColor: { value: new THREE.Color(p.atmo) }, uPower: { value: 1 } }), [p]);
  const ring = useMemo(() => (p.ring ? { uInner: { value: p.radius * p.ring.inner }, uOuter: { value: p.radius * p.ring.outer }, uTime: { value: 0 }, uKind: { value: p.ring.kind }, uColor: { value: new THREE.Color(p.ring.color) } } : null), [p]);

  useFrame((s, dt) => {
    const t = s.clock.elapsedTime;
    uniforms.uTime.value = t;
    uniforms.uHover.value += ((hover || active ? 1 : 0) - uniforms.uHover.value) * Math.min(1, dt * 6);
    if (ring) ring.uTime.value = t;
    if (!body.current) return;
    body.current.rotation.y += p.spin * dt;
    // perilaku tiap planet
    let power = 1 + uniforms.uHover.value * 0.5;
    if (p.style === 2) body.current.scale.setScalar(1 + Math.sin(t * 0.9) * 0.022); // Teduh bernapas
    if (p.style === 1) power += Math.pow(Math.max(0, Math.sin(t * Math.PI * 1.6)), 10) * 0.9; // Hiruk berdenyut 96 bpm
    if (p.style === 5) {
      // Gelegar: kilat menerangi atmosfer
      if (Math.random() < dt * 0.6) flash.current = 1;
      flash.current = Math.max(0, flash.current - dt * 4);
      uniforms.uFlash.value = flash.current * (0.6 + Math.random() * 0.4);
      power += uniforms.uFlash.value * 1.8;
    }
    if (p.style === 4) power *= 0.85 + Math.sin(t * 0.4) * 0.1; // Hening hampir diam
    atmo.uPower.value = power;
  });

  return (
    <group position={p.pos}>
      <group rotation={[p.tilt, 0, p.tilt * 0.4]}>
        <mesh
          ref={body}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(p);
          }}
          onPointerOver={(e) => {
            e.stopPropagation();
            setHover(true);
            document.body.style.cursor = "pointer";
          }}
          onPointerOut={() => {
            setHover(false);
            document.body.style.cursor = "";
          }}
        >
          <sphereGeometry args={[p.radius, 96, 64]} />
          <shaderMaterial vertexShader={planetVert} fragmentShader={planetFrag} uniforms={uniforms} />
        </mesh>
        {p.ring && ring && (
          <mesh rotation={[Math.PI / 2 + p.ring.tilt, 0, 0]} raycast={() => null}>
            <ringGeometry args={[p.radius * p.ring.inner, p.radius * p.ring.outer, 160, 1]} />
            <shaderMaterial vertexShader={ringVert} fragmentShader={ringFrag} uniforms={ring} transparent side={THREE.DoubleSide} depthWrite={false} blending={THREE.AdditiveBlending} />
          </mesh>
        )}
      </group>
      <mesh scale={1.22} raycast={() => null}>
        <sphereGeometry args={[p.radius, 48, 32]} />
        <shaderMaterial vertexShader={atmoVert} fragmentShader={atmoFrag} uniforms={atmo} side={THREE.BackSide} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <sprite scale={p.radius * 7} raycast={() => null}>
        <spriteMaterial map={tex} color={p.atmo} transparent opacity={0.28} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
      </sprite>
      <Aura p={p} />
    </group>
  );
}

// ── Orbit & bintang karya ───────────────────────────────────────────
/** Menggerakkan semua karya di orbitnya. Berjalan sebelum komponen lain membaca posisi. */
function OrbitDriver({ placed, paused }: { placed: Placed[]; paused: boolean }) {
  const clock = useRef(0);
  const speed = useRef(1);
  useFrame((_, dt) => {
    speed.current += ((paused ? 0 : 1) - speed.current) * Math.min(1, dt * 2.5);
    clock.current += dt * speed.current;
    for (const p of placed) {
      orbitPosition(p.o, clock.current, p.pos);
      p.label[0] = p.pos.x;
      p.label[1] = p.pos.y + signalOf(p.k) + 1.1;
      p.label[2] = p.pos.z;
    }
  }, -1);
  return null;
}

/** Garis orbit tipis, satu draw call untuk semua karya. */
function OrbitPaths({ placed }: { placed: Placed[] }) {
  const geo = useMemo(() => {
    const SEG = 64;
    const pos = new Float32Array(placed.length * SEG * 6);
    const col = new Float32Array(placed.length * SEG * 6);
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Color();
    let o = 0;
    for (const p of placed) {
      c.set(p.o.planet.atmo);
      for (let i = 0; i < SEG; i++) {
        orbitPosition({ ...p.o, phase: 0, speed: 1 }, (i / SEG) * Math.PI * 2, a);
        orbitPosition({ ...p.o, phase: 0, speed: 1 }, ((i + 1) / SEG) * Math.PI * 2, b);
        pos.set([a.x, a.y, a.z, b.x, b.y, b.z], o);
        col.set([c.r, c.g, c.b, c.r, c.g, c.b], o);
        o += 6;
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return g;
  }, [placed]);
  return (
    <lineSegments geometry={geo} raycast={() => null}>
      <lineBasicMaterial vertexColors transparent opacity={0.07} blending={THREE.AdditiveBlending} depthWrite={false} />
    </lineSegments>
  );
}

const SEG = 16;
function Bridges({ pairs }: { pairs: [Placed, Placed][] }) {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(pairs.length * SEG * 6), 3));
    return g;
  }, [pairs]);
  const mat = useRef<THREE.LineBasicMaterial>(null);
  const mid = useMemo(() => new THREE.Vector3(), []);
  useFrame((s) => {
    const arr = geo.attributes.position.array as Float32Array;
    let o = 0;
    const q = (a: number, m: number, b: number, t: number) => (1 - t) * (1 - t) * a + 2 * (1 - t) * t * m + t * t * b;
    for (const [pa, pb] of pairs) {
      const a = pa.pos;
      const b = pb.pos;
      mid.copy(a).lerp(b, 0.5);
      mid.y += 1 + a.distanceTo(b) * 0.12;
      for (let i = 0; i < SEG; i++) {
        const t0 = i / SEG;
        const t1 = (i + 1) / SEG;
        arr[o++] = q(a.x, mid.x, b.x, t0);
        arr[o++] = q(a.y, mid.y, b.y, t0);
        arr[o++] = q(a.z, mid.z, b.z, t0);
        arr[o++] = q(a.x, mid.x, b.x, t1);
        arr[o++] = q(a.y, mid.y, b.y, t1);
        arr[o++] = q(a.z, mid.z, b.z, t1);
      }
    }
    geo.attributes.position.needsUpdate = true;
    if (mat.current) mat.current.opacity = 0.3 + Math.sin(s.clock.elapsedTime * 1.4) * 0.12;
  });
  return (
    <lineSegments geometry={geo} raycast={() => null} frustumCulled={false}>
      <lineBasicMaterial ref={mat} color="#c9b8ff" transparent opacity={0.35} blending={THREE.AdditiveBlending} depthWrite={false} />
    </lineSegments>
  );
}

const dummy = new THREE.Object3D();
const tint = new THREE.Color();
const WHITE = new THREE.Color("#ffffff");

function place(mesh: THREE.InstancedMesh, i: number, pos: THREE.Vector3, scale: number) {
  dummy.position.copy(pos);
  dummy.scale.setScalar(scale);
  dummy.updateMatrix();
  mesh.setMatrixAt(i, dummy.matrix);
}

/** Semua bintang satu bentuk dalam satu draw call; posisinya mengikuti orbit tiap frame. */
function StarGroup({ items, selected, onSelect, children }: { items: Placed[]; selected: string | null; onSelect: (k: Karya) => void; children: React.ReactNode }) {
  const core = useRef<THREE.InstancedMesh>(null);

  useLayoutEffect(() => {
    if (!core.current) return;
    items.forEach((p, i) => core.current!.setColorAt(i, tint.set(p.k.palette[2] ?? "#c9b8ff").lerp(WHITE, 0.15)));
    if (core.current.instanceColor) core.current.instanceColor.needsUpdate = true;
  }, [items]);

  useFrame((s) => {
    if (!core.current) return;
    const t = s.clock.elapsedTime;
    items.forEach((p, i) => place(core.current!, i, p.pos, signalOf(p.k) * pulseOf(p.k, t) * (p.k.id === selected ? 1.5 : 1)));
    core.current.instanceMatrix.needsUpdate = true;
    // posisi bergerak: bola pembatas dihitung ulang agar klik & culling tetap tepat
    core.current.computeBoundingSphere();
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
        onPointerOver={(e) => {
          e.stopPropagation();
          document.body.style.cursor = "pointer";
        }}
        onPointerOut={() => (document.body.style.cursor = "")}
      >
        {children}
        <shaderMaterial vertexShader={starVert} fragmentShader={starFrag} />
      </instancedMesh>
    </>
  );
}

/** Pendar lembut semua bintang karya dalam satu draw call; posisinya disalin dari orbit tiap frame. */
function StarGlow({ placed }: { placed: Placed[] }) {
  const geo = useMemo(() => {
    const col = new Float32Array(placed.length * 3);
    const size = new Float32Array(placed.length);
    placed.forEach((p, i) => {
      tint.set(p.k.palette[2] ?? "#c9b8ff").lerp(WHITE, 0.2);
      col.set([tint.r, tint.g, tint.b], i * 3);
      size[i] = signalOf(p.k) * 15;
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(placed.length * 3), 3));
    g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    return g;
  }, [placed]);
  useFrame(() => {
    const arr = geo.attributes.position.array as Float32Array;
    placed.forEach((p, i) => arr.set([p.pos.x, p.pos.y, p.pos.z], i * 3));
    geo.attributes.position.needsUpdate = true;
  });
  return (
    <points geometry={geo} raycast={() => null} frustumCulled={false}>
      <shaderMaterial vertexShader={glowVert} fragmentShader={pointFrag} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  );
}

/** Cincin kecil untuk karya layar & panggung. */
function StarRings({ items }: { items: Placed[] }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    if (!ref.current) return;
    items.forEach((p, i) => ref.current!.setColorAt(i, tint.set(p.k.palette[2] ?? "#c9b8ff").lerp(WHITE, 0.25)));
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  }, [items]);
  useFrame(() => {
    if (!ref.current) return;
    dummy.rotation.set(Math.PI / 2.4, 0, 0);
    items.forEach((p, i) => place(ref.current!, i, p.pos, signalOf(p.k) * 2.2));
    dummy.rotation.set(0, 0, 0);
    ref.current.instanceMatrix.needsUpdate = true;
  });
  if (!items.length) return null;
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, items.length]} raycast={() => null} frustumCulled={false}>
      <torusGeometry args={[1, 0.04, 6, 32]} />
      <meshBasicMaterial transparent opacity={0.7} />
    </instancedMesh>
  );
}

interface Goal {
  get: () => THREE.Vector3;
  dist: number;
  n: number;
}

/** Terbang melengkung ke target yang mungkin masih bergerak (bintang di orbit). */
function FlyTo({ goal, controls }: { goal: Goal | null; controls: React.RefObject<OrbitImpl | null> }) {
  const { camera } = useThree();
  const t = useRef(1);
  const from = useRef({ pos: new THREE.Vector3(), tgt: new THREE.Vector3() });
  const tmp = useMemo(() => ({ dir: new THREE.Vector3(), end: new THREE.Vector3() }), []);
  useEffect(() => {
    if (!goal) return;
    t.current = 0;
    from.current.pos.copy(camera.position);
    from.current.tgt.copy(controls.current?.target ?? HOME);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [goal?.n]);
  useFrame((_, dt) => {
    if (!goal || t.current >= 1 || !controls.current) return;
    t.current = Math.min(1, t.current + dt / 2.4);
    const e = t.current < 0.5 ? 4 * t.current ** 3 : 1 - Math.pow(-2 * t.current + 2, 3) / 2;
    const target = goal.get();
    tmp.dir.copy(from.current.pos).sub(from.current.tgt).normalize();
    if (tmp.dir.lengthSq() < 0.01) tmp.dir.set(0, 0.35, 1).normalize();
    tmp.end.copy(target).addScaledVector(tmp.dir, goal.dist);
    tmp.end.y += goal.dist * 0.16;
    camera.position.lerpVectors(from.current.pos, tmp.end, e);
    camera.position.y += Math.sin(e * Math.PI) * goal.dist * 0.35;
    controls.current.target.lerpVectors(from.current.tgt, target, e);
    controls.current.update();
  });
  return null;
}

export function Galaksi() {
  const sp = useSearchParams();
  const [selected, setSelected] = useState<Karya | null>(null);
  const [planet, setPlanet] = useState<PlanetId | null>(null);
  const [goal, setGoal] = useState<Goal | null>(null);
  const controls = useRef<OrbitImpl>(null);
  const play = usePlayer((s) => s.play);
  const jevTarget = useJev((s) => s.galaxyTarget);

  const placed = useMemo<Placed[]>(() => {
    const orbits = layoutOrbits(karya);
    return karya.map((k) => {
      const o = orbits.get(k.id)!;
      const pos = new THREE.Vector3();
      orbitPosition(o, 0, pos);
      return { k, o, pos, label: [pos.x, pos.y + signalOf(k) + 1.1, pos.z] };
    });
  }, []);
  const groups = useMemo(() => {
    const faceted = (p: Placed) => ["repo", "cartridge", "situs"].includes(p.k.format);
    return { round: placed.filter((p) => !faceted(p)), faceted: placed.filter(faceted), ringed: placed.filter((p) => p.k.format === "layar" || p.k.format === "panggung") };
  }, [placed]);
  const byPlanet = useMemo(() => {
    const m = new Map<PlanetId, Placed[]>();
    for (const p of placed) m.set(p.o.planet.id, [...(m.get(p.o.planet.id) ?? []), p]);
    return m;
  }, [placed]);
  // Satu jembatan terbaik per karya, supaya langit tidak penuh garis saat karya bertambah.
  const pairs = useMemo(() => {
    const seen = new Set<string>();
    const out: [Placed, Placed][] = [];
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
        out.push([a, best]);
      }
    }
    return out.slice(0, 70);
  }, [placed]);

  const n = useRef(0);
  const flyHome = () => {
    setSelected(null);
    setPlanet(null);
    setGoal({ get: () => HOME, dist: HOME_DIST, n: ++n.current });
  };
  const flyToPlanet = (p: Planet) => {
    setSelected(null);
    setPlanet(p.id);
    const at = new THREE.Vector3(...p.pos);
    setGoal({ get: () => at, dist: p.radius * 5.2, n: ++n.current });
  };
  const select = (k: Karya) => {
    const p = placed.find((x) => x.k.id === k.id)!;
    setSelected(k);
    setPlanet(p.o.planet.id);
    setGoal({ get: () => p.pos, dist: 7.5, n: ++n.current });
    if (k.format === "gelombang") play(k, 20);
  };
  const flyToMood = (mood: string) => {
    const p = planetForMood(mood);
    if (p) flyToPlanet(p);
  };

  useEffect(() => {
    const m = sp.get("mood");
    if (m) setTimeout(() => flyToMood(m), 900);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!jevTarget) return;
    // Zavai mengirim target lewat store; kamera & panel mengikutinya.
    if (jevTarget.karyaId) {
      const p = placed.find((x) => x.k.id === jevTarget.karyaId);
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (p) select(p.k);
    } else if (jevTarget.mood) flyToMood(jevTarget.mood);
    else flyHome();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jevTarget?.n]);

  // Label layar: thumbnail karya muncul saat bintang didekati (zoom semantik) + nama planet.
  const anchors = useAnchorRefs();
  // Label DOM dibatasi: Signal terkuat, karya planet yang sedang dikunjungi, dan karya terpilih.
  const labelled = useMemo(() => {
    const top = [...placed].sort((a, b) => signalOf(b.k) - signalOf(a.k)).slice(0, 30);
    const local = planet ? (byPlanet.get(planet) ?? []).slice(0, 16) : [];
    const sel = selected ? placed.filter((p) => p.k.id === selected.id) : [];
    return [...new Set([...top, ...local, ...sel])];
  }, [placed, byPlanet, planet, selected]);
  const anchorList = useMemo<Anchor[]>(
    () => [
      ...labelled.map(({ k, label }) => ({
        id: `s-${k.id}`,
        position: label,
        distanceFactor: 7,
        fade: (d: number) => (selected?.id === k.id ? 1 : Math.max(0, Math.min(1, (17 - d) / 7))),
      })),
      ...PLANETS.map((p) => ({
        id: `p-${p.id}`,
        position: [p.pos[0], p.pos[1] + p.radius + 2.4, p.pos[2]] as [number, number, number],
        distanceFactor: 36,
        fade: (d: number) => Math.max(0, Math.min(1, (d - p.radius * 2.2) / (p.radius * 1.6))),
      })),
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
  const current = planet ? findPlanet(planet) : undefined;
  const residents = current ? (byPlanet.get(current.id) ?? []) : [];

  return (
    <div className="fixed inset-0 z-[55] bg-[#04020a] text-paper" data-theme="dark">
      <Canvas dpr={[1, 1.5]} camera={{ position: [0, 44, HOME_DIST], fov: 50, far: 2000 }} onPointerMissed={() => setSelected(null)}>
        <color attach="background" args={["#04020a"]} />
        <fog attach="fog" args={["#04020a", 140, 340]} />
        <OrbitDriver placed={placed} paused={!!selected} />
        <Sky />
        <GalaxyDust />
        <Core />
        {PLANETS.map((p) => (
          <PlanetBody key={p.id} p={p} active={planet === p.id} onSelect={flyToPlanet} />
        ))}
        <OrbitPaths placed={placed} />
        <Bridges pairs={pairs} />
        <StarGroup items={groups.round} selected={selected?.id ?? null} onSelect={select}>
          <sphereGeometry args={[1, 16, 16]} />
        </StarGroup>
        <StarGroup items={groups.faceted} selected={selected?.id ?? null} onSelect={select}>
          <octahedronGeometry args={[1, 0]} />
        </StarGroup>
        <StarRings items={groups.ringed} />
        <StarGlow placed={placed} />
        <AnchorProjector anchors={anchorList} map={anchors.map} />
        <OrbitControls ref={controls} enableDamping dampingFactor={0.06} autoRotate={!selected && !planet} autoRotateSpeed={0.18} minDistance={3} maxDistance={220} />
        <FlyTo goal={goal} controls={controls} />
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
        {PLANETS.map((p) => (
          <AnchorLabel key={p.id} id={`p-${p.id}`} refFor={anchors.ref}>
            <button type="button" onClick={() => flyToPlanet(p)} className="group flex flex-col items-center whitespace-nowrap text-center">
              <span className="font-display text-[22px] italic leading-none text-white/85 transition-colors group-hover:text-white" style={{ textShadow: `0 0 24px ${p.atmo}` }}>
                {p.name}
              </span>
              <span className="mt-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-white/45">{p.vibe}</span>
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
          <p className="max-w-md text-[12.5px] text-white/55">Enam planet, enam rasa. Karya mengorbit planet yang paling sesuai rasanya. Ukuran bintang = Signal.</p>
        </div>
      </header>

      <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-2">
          {PLANETS.map((p) => (
            <button key={p.id} type="button" onClick={() => flyToPlanet(p)} className={cn("inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-[12.5px] font-semibold backdrop-blur transition-colors", planet === p.id ? "border-white/60 bg-white/15" : "border-white/15 bg-white/5 hover:bg-white/10")}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: `radial-gradient(circle at 30% 30%, ${p.colors[2]}, ${p.atmo})`, boxShadow: `0 0 10px ${p.atmo}` }} /> {p.name}
            </button>
          ))}
          <button type="button" onClick={flyHome} className="h-9 rounded-full px-3.5 text-[12.5px] font-semibold text-white/60 hover:text-white">
            Semua
          </button>
        </div>
        <p className="mt-3 text-center text-[11.5px] text-white/40">
          {karya.length} karya di 6 planet rasa · 9.000 debu bintang · garis lavender = titik silang lintas disiplin · seret untuk memutar, scroll untuk mendekat
        </p>
      </div>

      <AnimatePresence mode="wait">
        {selected ? (
          <motion.aside
            key={`k-${selected.id}`}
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
              {current && (
                <button type="button" onClick={() => flyToPlanet(current)} className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/5 px-2.5 py-1 text-[12px] font-semibold text-white/75 hover:bg-white/10">
                  <OrbitIcon className="h-3.5 w-3.5" style={{ color: current.atmo }} /> Mengorbit {current.name}
                </button>
              )}
              <p className="mt-3 text-[12.5px] text-white/60">Rasa: {topDims(selected.rasa).map(rasaLabel).join(" · ")}</p>
              {neighbours.length > 0 && (
                <div className="mt-4 border-t border-white/10 pt-3">
                  <p className="eyebrow text-white/40">Bersilangan dengan</p>
                  <ul className="mt-2 space-y-2">
                    {neighbours.map((nb) => (
                      <li key={nb.k.id}>
                        <button type="button" onClick={() => select(nb.k)} className="flex w-full items-center gap-2.5 text-left">
                          <span className="h-9 w-9 shrink-0 overflow-hidden rounded-md"><KaryaArt karya={nb.k} ratio={1} fit="cover" className="h-full w-full" grain={false} /></span>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-[13px] font-semibold">{nb.k.title}</span>
                            <span className="block truncate text-[11px] text-white/50">{sharedReasons(selected, nb.k, 2).join(" · ")}</span>
                          </span>
                          <span className="tabular text-[11px] text-white/40">{Math.round(nb.s * 100)}%</span>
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
        ) : current ? (
          <motion.aside
            key={`p-${current.id}`}
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 40 }}
            transition={{ type: "spring", stiffness: 300, damping: 32 }}
            className="absolute right-3 top-20 w-[min(92vw,340px)] overflow-hidden rounded-[var(--radius-lg)] border border-white/10 bg-[#0f0b1e]/85 backdrop-blur-xl sm:right-6"
          >
            <div className="relative p-5" style={{ background: `radial-gradient(120% 90% at 100% 0%, ${current.atmo}40, transparent 70%)` }}>
              <button type="button" onClick={flyHome} aria-label="Kembali ke seluruh galaksi" className="absolute right-2 top-2 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/40"><X className="h-4 w-4" /></button>
              <p className="eyebrow" style={{ color: current.atmo }}>Planet rasa · {current.vibe}</p>
              <p className="mt-2 font-display text-4xl italic leading-none">{current.name}</p>
              <p className="mt-3 text-[13.5px] leading-relaxed text-white/70">{current.line}</p>
              <p className="tabular mt-3 text-[12px] text-white/50">{residents.length} karya mengorbit · {new Set(residents.map((r) => r.k.craft)).size} craft</p>
            </div>
            <div className="border-t border-white/10 p-4">
              <p className="eyebrow text-white/40">Paling dekat ke inti rasanya</p>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {residents.slice(0, 6).map((r) => (
                  <button key={r.k.id} type="button" onClick={() => select(r.k)} aria-label={`Pilih ${r.k.title}`} className="group overflow-hidden rounded-md border border-white/10">
                    <KaryaArt karya={r.k} ratio={1} fit="cover" sizes="100px" className="aspect-square w-full transition-transform duration-500 group-hover:scale-110" grain={false} />
                  </button>
                ))}
              </div>
            </div>
          </motion.aside>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
