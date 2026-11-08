"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";

/**
 * Logo Hidup (plan/13 §2.1): dua elips simbol dirender real-time.
 * Gerak brand: mendekat → bersilangan → mengendap. Kemiringan dasar tetap
 * (tilt adalah identitas); kursor/gyro hanya mencondongkan sedikit.
 * Shader kustom: gradien putih → ungu tengah → ungu tua mengikuti
 * kemiringan simbol, rim lavender (fresnel), highlight satin.
 */

const vert = /* glsl */ `
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vP;
  void main() {
    vP = position;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vN = normalize(normalMatrix * normal);
    vV = normalize(-mv.xyz);
    gl_Position = projectionMatrix * mv;
  }
`;

const frag = /* glsl */ `
  uniform vec3 uA;
  uniform vec3 uB;
  uniform vec3 uC;
  uniform vec3 uGlow;
  uniform float uFlip;
  uniform float uTime;
  varying vec3 vN;
  varying vec3 vV;
  varying vec3 vP;
  void main() {
    // gradien sepanjang sumbu panjang elips (lokal x), dibalik untuk elips bawah
    float t = clamp(vP.x * 0.5 + 0.5, 0.0, 1.0);
    t = mix(t, 1.0 - t, uFlip);
    t += sin(uTime * 0.6 + vP.y * 3.0) * 0.03;
    vec3 col = t < 0.5 ? mix(uC, uB, t * 2.0) : mix(uB, uA, (t - 0.5) * 2.0);
    float fres = pow(1.0 - max(dot(normalize(vN), normalize(vV)), 0.0), 2.2);
    vec3 L = normalize(vec3(0.4, 0.8, 0.6));
    vec3 H = normalize(L + normalize(vV));
    float spec = pow(max(dot(normalize(vN), H), 0.0), 48.0);
    float diff = 0.72 + 0.28 * max(dot(normalize(vN), L), 0.0);
    col *= diff;
    col += uGlow * fres * 0.9;
    col += vec3(1.0) * spec * 0.55;
    float alpha = 0.9 + fres * 0.1;
    gl_FragColor = vec4(col, alpha);
  }
`;

const ease = (t: number) => 1 - Math.pow(1 - t, 3);

function Ellipses({ glow, energy }: { glow: string; energy: number }) {
  const group = useRef<THREE.Group>(null);
  const top = useRef<THREE.Mesh>(null);
  const bot = useRef<THREE.Mesh>(null);
  const start = useRef<number | null>(null);
  const { pointer } = useThree();
  // material dibuat sekali; warna glow berikutnya dihaluskan lewat lerp di useFrame
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const glowColor = useMemo(() => new THREE.Color(glow), []);
  const target = useRef(new THREE.Color(glow));
  useEffect(() => {
    target.current.set(glow);
  }, [glow]);

  const geo = useMemo(() => {
    const g = new THREE.SphereGeometry(1, 96, 64);
    g.scale(1, 0.46, 0.2);
    return g;
  }, []);

  const mats = useMemo(() => {
    const make = (flip: number) =>
      new THREE.ShaderMaterial({
        vertexShader: vert,
        fragmentShader: frag,
        transparent: true,
        uniforms: {
          uA: { value: new THREE.Color("#f6f2ff") },
          uB: { value: new THREE.Color("#8a5cff") },
          uC: { value: new THREE.Color("#3a14c4") },
          uGlow: { value: glowColor.clone() },
          uFlip: { value: flip },
          uTime: { value: 0 },
        },
      });
    return [make(0), make(1)];
  }, [glowColor]);

  useFrame((state, dt) => {
    const now = state.clock.elapsedTime;
    if (start.current == null) start.current = now;
    const t = Math.min(1, (now - start.current) / 1.9);
    // approach → cross → settle: melewati titik akhir sedikit, lalu mengendap
    const k = ease(t);
    const over = Math.sin(Math.min(1, t * 1.15) * Math.PI) * 0.28 * (1 - t);
    const tx = THREE.MathUtils.lerp(2.6, 0.1, k) - over;
    const ty = THREE.MathUtils.lerp(1.9, 0.29, k) - over * 0.6;
    if (top.current && bot.current) {
      top.current.position.set(tx, ty, THREE.MathUtils.lerp(-1.2, 0.02, k));
      bot.current.position.set(-tx, -ty, THREE.MathUtils.lerp(1.2, -0.02, k));
      const float = Math.sin(now * 0.8) * 0.03 * (0.6 + energy);
      top.current.position.y += float;
      bot.current.position.y -= float;
      top.current.rotation.x = 0.18 + Math.sin(now * 0.5) * 0.04;
      bot.current.rotation.x = -0.18 - Math.sin(now * 0.5) * 0.04;
    }
    if (group.current) {
      group.current.rotation.y = THREE.MathUtils.damp(group.current.rotation.y, pointer.x * 0.35, 3, dt);
      group.current.rotation.x = THREE.MathUtils.damp(group.current.rotation.x, -pointer.y * 0.22, 3, dt);
      const s = THREE.MathUtils.lerp(0.75, 1, k);
      group.current.scale.setScalar(s);
    }
    for (const m of mats) {
      m.uniforms.uTime.value = now;
      (m.uniforms.uGlow.value as THREE.Color).lerp(target.current, 0.04);
    }
  });

  return (
    <group ref={group}>
      <group rotation={[0, 0, (27 * Math.PI) / 180]}>
        <mesh ref={top} geometry={geo} material={mats[0]} />
        <mesh ref={bot} geometry={geo} material={mats[1]} />
      </group>
    </group>
  );
}

export default function LogoHidup({ glow = "#c9b8ff", energy = 0.3 }: { glow?: string; energy?: number }) {
  // Berhenti merender saat logo tidak terlihat (hemat baterai & CPU saat scroll).
  const wrap = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setVisible(e.isIntersecting), { rootMargin: "100px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={wrap} className="h-full w-full">
      <Canvas
        frameloop={visible ? "always" : "never"}
        dpr={[1, 2]}
        camera={{ position: [0, 0, 5.2], fov: 32 }}
        gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
        aria-hidden
      >
        <Ellipses glow={glow} energy={energy} />
      </Canvas>
    </div>
  );
}
