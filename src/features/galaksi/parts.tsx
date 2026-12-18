"use client";

import { useFrame, useThree } from "@react-three/fiber";
import type { OrbitControls } from "@react-three/drei";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import type { Karya } from "@/lib/core/types";
import { orbitPosition, type Orbit, type V3 } from "@/lib/galaksi/layout";
import type { Asteroid, PlanetData } from "@/lib/galaksi/types";
import { rng } from "@/lib/utils";
import { atmoFrag, atmoVert, auraVert, dustVert, planetFrag, planetVert, pointFrag, ringFrag, ringVert, skyFrag, skyVert, starFrag, starVert } from "./shaders";
import type { GalaxyTheme } from "./themes/types";

/**
 * Potongan scene galaksi. Semuanya digerakkan data (tema + planet), jadi satu
 * mesin melayani semua galaksi; tiap galaksi tetap satu Canvas sendiri.
 */

export type OrbitImpl = React.ComponentRef<typeof OrbitControls>;

export interface Sys {
  p: PlanetData;
  pos: V3;
  radius: number;
  seed: number;
}

export interface Moon {
  k: Karya;
  sys: Sys;
  o: Orbit;
  pos: THREE.Vector3;
  label: [number, number, number];
}

export interface Rock {
  a: Asteroid | null;
  sys: Sys;
  o: Orbit;
  pos: THREE.Vector3;
  size: number;
  stretch: V3;
  spin: V3;
  hue: number;
  label: [number, number, number];
}

const RING_KIND = { debu: 0, pita: 1, listrik: 2 } as const;

let glowTex: THREE.Texture | null = null;
export function glowTexture() {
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

// ── langit, debu, inti, partikel tema ───────────────────────────────

export function Sky({ theme }: { theme: GalaxyTheme }) {
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uA: { value: new THREE.Color(theme.sky[0]) }, uB: { value: new THREE.Color(theme.sky[1]) }, uC: { value: new THREE.Color(theme.sky[2]) } }), [theme]);
  useFrame((s) => (uniforms.uTime.value = s.clock.elapsedTime));
  return (
    <mesh raycast={() => null} renderOrder={-1}>
      <sphereGeometry args={[900, 48, 32]} />
      <shaderMaterial vertexShader={skyVert} fragmentShader={skyFrag} uniforms={uniforms} side={THREE.BackSide} depthWrite={false} />
    </mesh>
  );
}

/** Lengan spiral debu bintang; warnanya condong ke atmosfer planet terdekat. */
export function Dust({ theme, systems, extent }: { theme: GalaxyTheme; systems: Sys[]; extent: number }) {
  const mat = useRef<THREE.ShaderMaterial>(null);
  const pts = useRef<THREE.Points>(null);
  const geo = useMemo(() => {
    const { count: n, arms, colors, twist, thickness } = theme.dust;
    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const size = new Float32Array(n);
    const phase = new Float32Array(n);
    const r = rng(2026 + arms);
    const gauss = () => (r() + r() + r() - 1.5) / 1.5;
    const c = new THREE.Color();
    const palette = colors.map((x) => new THREE.Color(x));
    const atmos = systems.map((s) => new THREE.Color(s.p.look.atmo));
    const reach = Math.max(70, extent * 1.1);
    for (let i = 0; i < n; i++) {
      const arm = i % arms;
      const t = Math.pow(r(), 0.75);
      const rad = 4 + t * reach;
      const ang = (arm * Math.PI * 2) / arms + rad * twist + gauss() * (0.42 - t * 0.18);
      const x = Math.cos(ang) * rad;
      const z = Math.sin(ang) * rad;
      pos.set([x, gauss() * (thickness - t * 2), z], i * 3);
      c.copy(palette[(arm + Math.floor(r() * 2)) % palette.length]);
      // dekat planet: ikut warna atmosfernya
      let bd = Infinity;
      let best = -1;
      systems.forEach((s, j) => {
        const d = (s.pos[0] - x) ** 2 + (s.pos[2] - z) ** 2;
        if (d < bd) {
          bd = d;
          best = j;
        }
      });
      if (best >= 0 && bd < 900) c.lerp(atmos[best], 0.5 * (1 - bd / 900));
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
  }, [theme, systems, extent]);
  useEffect(() => () => geo.dispose(), [geo]);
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

export function Core({ theme }: { theme: GalaxyTheme }) {
  const tex = useMemo(() => glowTexture(), []);
  return (
    <group raycast={() => null}>
      <sprite scale={theme.core.size}>
        <spriteMaterial map={tex} color={theme.core.inner} transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
      </sprite>
      <sprite scale={theme.core.size * 3.2}>
        <spriteMaterial map={tex} color={theme.core.outer} transparent opacity={0.22} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
      </sprite>
      <mesh raycast={() => null}>
        <sphereGeometry args={[1.3, 24, 24]} />
        <meshBasicMaterial color={theme.core.inner} />
      </mesh>
    </group>
  );
}

/** Partikel suasana khas tiap galaksi (kawung, daun, sparkle, awan, tinta…). */
export function Ambient({ theme, extent }: { theme: GalaxyTheme; extent: number }) {
  const a = theme.ambient;
  const ref = useRef<THREE.Points>(null);
  const box = Math.max(90, extent * 1.2);
  const { geo, tex, base } = useMemo(() => {
    const S = 64;
    const c = document.createElement("canvas");
    c.width = c.height = S;
    a.paint(c.getContext("2d")!, S);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    const r = rng(77);
    const pos = new Float32Array(a.count * 3);
    const col = new Float32Array(a.count * 3);
    const cc = new THREE.Color();
    for (let i = 0; i < a.count; i++) {
      pos.set([(r() - 0.5) * box * 2, (r() - 0.5) * box * 0.6, (r() - 0.5) * box * 2], i * 3);
      cc.set(a.colors[i % a.colors.length]);
      col.set([cc.r, cc.g, cc.b], i * 3);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    return { geo: g, tex: t, base: pos.slice() };
  }, [a, box]);
  useEffect(
    () => () => {
      geo.dispose();
      tex.dispose();
    },
    [geo, tex],
  );
  useFrame((s, dt) => {
    const arr = geo.attributes.position.array as Float32Array;
    const t = s.clock.elapsedTime;
    const h = box * 0.3;
    for (let i = 0; i < a.count; i++) {
      let y = arr[i * 3 + 1] + a.rise * dt;
      if (y > h) y -= h * 2;
      if (y < -h) y += h * 2;
      arr[i * 3 + 1] = y;
      arr[i * 3] = base[i * 3] + Math.sin(t * 0.2 + i) * a.drift * 4;
    }
    geo.attributes.position.needsUpdate = true;
    if (ref.current) ref.current.rotation.y += dt * 0.006;
  });
  return (
    <points ref={ref} geometry={geo} raycast={() => null} frustumCulled={false}>
      <pointsMaterial map={tex} size={a.size} vertexColors transparent opacity={0.85} depthWrite={false} blending={a.additive ? THREE.AdditiveBlending : THREE.NormalBlending} sizeAttenuation />
    </points>
  );
}

// ── planet komunitas ─────────────────────────────────────────────────

function Aura({ sys }: { sys: Sys }) {
  const { p, radius } = sys;
  const geo = useMemo(() => {
    const n = 140;
    const seed = new Float32Array(n * 4);
    const col = new Float32Array(n * 3);
    const size = new Float32Array(n);
    const r = rng(sys.seed);
    const cols = [new THREE.Color(p.look.colors[2]), new THREE.Color(p.look.atmo), new THREE.Color(p.look.colors[1])];
    for (let i = 0; i < n; i++) {
      seed.set([r() * Math.PI * 2, radius * (1.3 + r() * 1.6), (r() - 0.5) * radius * 1.4, (0.04 + r() * 0.12) * (r() < 0.5 ? -1 : 1)], i * 4);
      const c = cols[i % 3];
      col.set([c.r, c.g, c.b], i * 3);
      size[i] = 0.5 + r() * 1.4;
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 4));
    g.setAttribute("aColor", new THREE.BufferAttribute(col, 3));
    g.setAttribute("aSize", new THREE.BufferAttribute(size, 1));
    return g;
  }, [p.look, radius, sys.seed]);
  const uniforms = useMemo(() => ({ uTime: { value: 0 }, uStyle: { value: p.look.style }, uR: { value: radius } }), [p.look.style, radius]);
  useFrame((s) => (uniforms.uTime.value = s.clock.elapsedTime));
  return (
    <points geometry={geo} raycast={() => null} frustumCulled={false}>
      <shaderMaterial vertexShader={auraVert} fragmentShader={pointFrag} uniforms={uniforms} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
    </points>
  );
}

export function PlanetBody({ sys, active, onSelect }: { sys: Sys; active: boolean; onSelect: (s: Sys) => void }) {
  const { p, pos, radius } = sys;
  const body = useRef<THREE.Mesh>(null);
  const [hover, setHover] = useState(false);
  const flash = useRef(0);
  const tex = useMemo(() => glowTexture(), []);
  const tilt = 0.12 + (sys.seed % 40) / 100;
  const spin = 0.02 + (sys.seed % 7) / 100;
  const uniforms = useMemo(
    () => ({
      uTime: { value: 0 },
      uStyle: { value: p.look.style },
      uA: { value: new THREE.Color(p.look.colors[0]) },
      uB: { value: new THREE.Color(p.look.colors[1]) },
      uC: { value: new THREE.Color(p.look.colors[2]) },
      uGlow: { value: new THREE.Color(p.look.atmo) },
      uLight: { value: new THREE.Vector3(...pos).negate().normalize() },
      uFlash: { value: 0 },
      uHover: { value: 0 },
    }),
    [p.look, pos],
  );
  const atmo = useMemo(() => ({ uColor: { value: new THREE.Color(p.look.atmo) }, uPower: { value: 1 } }), [p.look.atmo]);
  const ringKind = p.look.ring === "none" ? null : RING_KIND[p.look.ring];
  const ring = useMemo(
    () => (ringKind === null ? null : { uInner: { value: radius * 1.35 }, uOuter: { value: radius * (ringKind === 2 ? 1.6 : 1.95) }, uTime: { value: 0 }, uKind: { value: ringKind }, uColor: { value: new THREE.Color(ringKind === 2 ? p.look.atmo : p.look.colors[2]) } }),
    [ringKind, radius, p.look.atmo, p.look.colors],
  );

  useFrame((s, dt) => {
    const t = s.clock.elapsedTime;
    uniforms.uTime.value = t;
    uniforms.uHover.value += ((hover || active ? 1 : 0) - uniforms.uHover.value) * Math.min(1, dt * 6);
    if (ring) ring.uTime.value = t;
    if (!body.current) return;
    body.current.rotation.y += spin * dt;
    // tiap gaya permukaan punya perilaku sendiri
    let power = 1 + uniforms.uHover.value * 0.5;
    if (p.look.style === 2) body.current.scale.setScalar(1 + Math.sin(t * 0.9) * 0.022);
    if (p.look.style === 1) power += Math.pow(Math.max(0, Math.sin(t * Math.PI * 1.6)), 10) * 0.9;
    if (p.look.style === 5) {
      if (Math.random() < dt * 0.6) flash.current = 1;
      flash.current = Math.max(0, flash.current - dt * 4);
      uniforms.uFlash.value = flash.current * (0.6 + Math.random() * 0.4);
      power += uniforms.uFlash.value * 1.8;
    }
    if (p.look.style === 4) power *= 0.85 + Math.sin(t * 0.4) * 0.1;
    atmo.uPower.value = power;
  });

  return (
    <group position={pos}>
      <group rotation={[tilt, 0, tilt * 0.4]}>
        <mesh
          ref={body}
          onClick={(e) => {
            e.stopPropagation();
            onSelect(sys);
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
          <sphereGeometry args={[radius, 96, 64]} />
          <shaderMaterial vertexShader={planetVert} fragmentShader={planetFrag} uniforms={uniforms} />
        </mesh>
        {ring && (
          <mesh rotation={[Math.PI / 2 - 0.3, 0, 0]} raycast={() => null}>
            <ringGeometry args={[ring.uInner.value, ring.uOuter.value, 160, 1]} />
            <shaderMaterial vertexShader={ringVert} fragmentShader={ringFrag} uniforms={ring} transparent side={THREE.DoubleSide} depthWrite={false} blending={THREE.AdditiveBlending} />
          </mesh>
        )}
      </group>
      <mesh scale={1.22} raycast={() => null}>
        <sphereGeometry args={[radius, 48, 32]} />
        <shaderMaterial vertexShader={atmoVert} fragmentShader={atmoFrag} uniforms={atmo} side={THREE.BackSide} transparent depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      <sprite scale={radius * 7} raycast={() => null}>
        <spriteMaterial map={tex} color={p.look.atmo} transparent opacity={0.26} blending={THREE.AdditiveBlending} depthWrite={false} fog={false} />
      </sprite>
      <Aura sys={sys} />
    </group>
  );
}

/** Slot kosong: cincin samar tempat komunitas berikutnya bisa mendirikan planet. */
export function EmptySlot({ pos, color }: { pos: V3; color: string }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((s) => ref.current && (ref.current.rotation.z = s.clock.elapsedTime * 0.1));
  return (
    <mesh ref={ref} position={pos} rotation={[Math.PI / 2, 0, 0]} raycast={() => null}>
      <ringGeometry args={[3.4, 3.55, 64, 1, 0, Math.PI * 1.7]} />
      <meshBasicMaterial color={color} transparent opacity={0.35} side={THREE.DoubleSide} depthWrite={false} />
    </mesh>
  );
}

// ── orbit: bulan karya pilihan & sabuk asteroid ─────────────────────

const dummy = new THREE.Object3D();
const tint = new THREE.Color();
const WHITE = new THREE.Color("#ffffff");

/** Menggerakkan semua bulan & asteroid. Berjalan sebelum komponen lain membaca posisi. */
export function OrbitDriver({ moons, rocks, paused }: { moons: Moon[]; rocks: Rock[]; paused: boolean }) {
  const clock = useRef(0);
  const speed = useRef(1);
  useFrame((_, dt) => {
    speed.current += ((paused ? 0.08 : 1) - speed.current) * Math.min(1, dt * 2.5);
    clock.current += dt * speed.current;
    for (const m of moons) {
      orbitPosition(m.o, clock.current, m.pos);
      m.label[0] = m.pos.x;
      m.label[1] = m.pos.y + 1.2;
      m.label[2] = m.pos.z;
    }
    for (const r of rocks) {
      orbitPosition(r.o, clock.current, r.pos);
      r.label[0] = r.pos.x;
      r.label[1] = r.pos.y + r.size + 0.7;
      r.label[2] = r.pos.z;
    }
  }, -1);
  return null;
}

/** Semua bulan karya pilihan satu galaksi: satu draw call. */
export function Moons({ moons, selected, onSelect }: { moons: Moon[]; selected: string | null; onSelect: (m: Moon) => void }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    if (!ref.current) return;
    moons.forEach((m, i) => ref.current!.setColorAt(i, tint.set(m.k.palette[2] ?? m.sys.p.look.atmo).lerp(WHITE, 0.15)));
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  }, [moons]);
  useFrame((s) => {
    if (!ref.current) return;
    const t = s.clock.elapsedTime;
    moons.forEach((m, i) => {
      dummy.position.copy(m.pos);
      dummy.scale.setScalar((0.42 + Math.sin(t * 1.3 + i) * 0.03) * (m.k.id === selected ? 1.6 : 1));
      dummy.updateMatrix();
      ref.current!.setMatrixAt(i, dummy.matrix);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  });
  if (!moons.length) return null;
  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, moons.length]}
      onClick={(e) => {
        e.stopPropagation();
        if (e.instanceId != null) onSelect(moons[e.instanceId]);
      }}
      onPointerOver={(e) => {
        e.stopPropagation();
        document.body.style.cursor = "pointer";
      }}
      onPointerOut={() => (document.body.style.cursor = "")}
    >
      <sphereGeometry args={[1, 16, 16]} />
      <shaderMaterial vertexShader={starVert} fragmentShader={starFrag} />
    </instancedMesh>
  );
}

/**
 * Sabuk asteroid satu planet. Sebelum anggota dimuat, batu-batunya anonim
 * (tidak bisa diklik); setelah dimuat tiap batu adalah satu anggota.
 */
export function Belt({ rocks, selected, onSelect }: { rocks: Rock[]; selected: string | null; onSelect?: (r: Rock) => void }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    if (!ref.current) return;
    rocks.forEach((r, i) => ref.current!.setColorAt(i, tint.setHSL(r.hue / 360, r.a ? 0.35 : 0.12, r.a ? 0.62 : 0.5)));
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  }, [rocks]);
  useFrame((s) => {
    if (!ref.current) return;
    const t = s.clock.elapsedTime;
    rocks.forEach((r, i) => {
      dummy.position.copy(r.pos);
      dummy.rotation.set(r.spin[0] * t, r.spin[1] * t, r.spin[2] * t);
      const k = r.size * (r.a && r.a.handle === selected ? 1.7 : 1);
      dummy.scale.set(k * r.stretch[0], k * r.stretch[1], k * r.stretch[2]);
      dummy.updateMatrix();
      ref.current!.setMatrixAt(i, dummy.matrix);
    });
    dummy.rotation.set(0, 0, 0);
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  });
  if (!rocks.length) return null;
  return (
    <instancedMesh
      ref={ref}
      args={[undefined, undefined, rocks.length]}
      raycast={onSelect ? undefined : () => null}
      onClick={
        onSelect &&
        ((e) => {
          e.stopPropagation();
          if (e.instanceId != null) onSelect(rocks[e.instanceId]);
        })
      }
      onPointerOver={
        onSelect &&
        ((e) => {
          e.stopPropagation();
          document.body.style.cursor = "pointer";
        })
      }
      onPointerOut={onSelect && (() => (document.body.style.cursor = ""))}
    >
      <icosahedronGeometry args={[1, 0]} />
      <meshLambertMaterial flatShading />
    </instancedMesh>
  );
}

// ── kamera ───────────────────────────────────────────────────────────

export interface Goal {
  get: () => THREE.Vector3;
  dist: number;
  n: number;
}

/** Terbang melengkung ke target yang mungkin masih bergerak (bulan, asteroid). */
export function FlyTo({ goal, controls, home }: { goal: Goal | null; controls: React.RefObject<OrbitImpl | null>; home: THREE.Vector3 }) {
  const { camera } = useThree();
  const t = useRef(1);
  const from = useRef({ pos: new THREE.Vector3(), tgt: new THREE.Vector3() });
  const tmp = useMemo(() => ({ dir: new THREE.Vector3(), end: new THREE.Vector3() }), []);
  useEffect(() => {
    if (!goal) return;
    t.current = 0;
    from.current.pos.copy(camera.position);
    from.current.tgt.copy(controls.current?.target ?? home);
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
