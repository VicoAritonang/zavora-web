"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows, Environment, Lightformer, OrbitControls } from "@react-three/drei";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import type { ModelMeta } from "@/lib/core/types";

/**
 * Engine Objek ringan (plan/16 §6) untuk wajah Alas di feed dan detail.
 * Model dibuat prosedural untuk showcase; di produksi dimuat dari glTF
 * (meshopt + KTX2) hanya saat kartu menjadi aktif.
 */

function Karakter({ wire }: { wire: boolean }) {
  const skin = useMemo(() => new THREE.MeshStandardMaterial({ color: "#e9c8a8", roughness: 0.75, wireframe: wire }), [wire]);
  const shirt = useMemo(() => new THREE.MeshStandardMaterial({ color: "#6b35ff", roughness: 0.6, wireframe: wire }), [wire]);
  const sarung = useMemo(() => new THREE.MeshStandardMaterial({ color: "#2f2750", roughness: 0.8, wireframe: wire }), [wire]);
  const dark = useMemo(() => new THREE.MeshStandardMaterial({ color: "#12131a", roughness: 0.4, wireframe: wire }), [wire]);
  const peci = useMemo(() => new THREE.MeshStandardMaterial({ color: "#1c1533", roughness: 0.9, wireframe: wire }), [wire]);
  return (
    <group position={[0, 0.05, 0]}>
      {/* sarung */}
      <mesh material={sarung} position={[0, 0.42, 0]} castShadow>
        <cylinderGeometry args={[0.3, 0.36, 0.8, 24]} />
      </mesh>
      {/* badan */}
      <mesh material={shirt} position={[0, 1.02, 0]} castShadow>
        <capsuleGeometry args={[0.33, 0.42, 8, 24]} />
      </mesh>
      {/* lengan */}
      {[-1, 1].map((s) => (
        <group key={s} position={[s * 0.42, 1.18, 0]} rotation={[0, 0, s * 0.35]}>
          <mesh material={shirt} position={[0, -0.18, 0]} castShadow>
            <capsuleGeometry args={[0.1, 0.32, 6, 12]} />
          </mesh>
          <mesh material={skin} position={[0, -0.48, 0]} castShadow>
            <sphereGeometry args={[0.1, 16, 16]} />
          </mesh>
        </group>
      ))}
      {/* kepala */}
      <mesh material={skin} position={[0, 1.66, 0]} castShadow>
        <sphereGeometry args={[0.3, 32, 32]} />
      </mesh>
      <mesh material={peci} position={[0, 1.9, 0]} castShadow>
        <cylinderGeometry args={[0.24, 0.27, 0.16, 32]} />
      </mesh>
      {/* kumis & mata */}
      <mesh material={dark} position={[0, 1.58, 0.27]} rotation={[0, 0, Math.PI / 2]}>
        <capsuleGeometry args={[0.025, 0.14, 4, 8]} />
      </mesh>
      {[-1, 1].map((s) => (
        <mesh key={s} material={dark} position={[s * 0.1, 1.7, 0.27]}>
          <sphereGeometry args={[0.032, 12, 12]} />
        </mesh>
      ))}
      {/* sapu */}
      <group position={[0.55, 0.7, 0.12]} rotation={[0.1, 0, -0.15]}>
        <mesh position={[0, 0.2, 0]} castShadow>
          <cylinderGeometry args={[0.025, 0.025, 1.3, 8]} />
          <meshStandardMaterial color="#8a5a35" wireframe={wire} />
        </mesh>
        <mesh position={[0, -0.55, 0]} castShadow>
          <coneGeometry args={[0.16, 0.38, 16]} />
          <meshStandardMaterial color="#d9b26f" roughness={1} wireframe={wire} />
        </mesh>
      </group>
    </group>
  );
}

function Vas({ wire }: { wire: boolean }) {
  const geo = useMemo(() => {
    const pts: THREE.Vector2[] = [];
    for (let i = 0; i <= 40; i++) {
      const t = i / 40;
      const y = t * 1.5;
      const r = 0.18 + Math.sin(t * Math.PI * 1.05) * 0.38 + (t > 0.85 ? (t - 0.85) * 1.2 : 0) - (t > 0.7 && t < 0.86 ? (t - 0.7) * 0.9 : 0);
      pts.push(new THREE.Vector2(Math.max(0.12, r), y));
    }
    return new THREE.LatheGeometry(pts, 64);
  }, []);
  return (
    <group position={[0, 0.05, 0]}>
      <mesh geometry={geo} castShadow>
        <meshPhysicalMaterial color="#b5653b" roughness={0.42} clearcoat={0.6} clearcoatRoughness={0.3} side={THREE.DoubleSide} wireframe={wire} />
      </mesh>
      {[0.45, 0.62, 0.8].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.5 + Math.sin((y / 1.5) * Math.PI) * 0.04, 0.012, 8, 64]} />
          <meshStandardMaterial color="#f3e3d3" wireframe={wire} />
        </mesh>
      ))}
    </group>
  );
}

function Turntable({ shape, wire, auto }: { shape: ModelMeta["shape"]; wire: boolean; auto: boolean }) {
  const g = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (g.current && auto) g.current.rotation.y += dt * 0.4;
  });
  return (
    <group ref={g}>
      {shape === "vas" ? <Vas wire={wire} /> : <Karakter wire={wire} />}
      {/* alas / pedestal */}
      <mesh position={[0, -0.12, 0]} receiveShadow>
        <cylinderGeometry args={[0.95, 1, 0.24, 64]} />
        <meshStandardMaterial color="#f4f2ee" roughness={0.9} />
      </mesh>
    </group>
  );
}

export default function ObjectViewer({
  shape,
  wire = false,
  autoRotate = true,
  interactive = true,
  dark = false,
}: {
  shape: ModelMeta["shape"];
  wire?: boolean;
  autoRotate?: boolean;
  interactive?: boolean;
  dark?: boolean;
}) {
  return (
    <Canvas shadows="percentage" dpr={[1, 1.75]} camera={{ position: [2.4, 1.9, 3.2], fov: 32 }} gl={{ antialias: true, alpha: true }}>
      <ambientLight intensity={0.35} />
      <directionalLight position={[3, 5, 2]} intensity={1.6} castShadow shadow-mapSize={[1024, 1024]} />
      <Environment resolution={128}>
        <Lightformer form="rect" intensity={2.2} color="#ffffff" position={[0, 4, 2]} scale={[6, 2, 1]} />
        <Lightformer form="rect" intensity={1.6} color="#c9b8ff" position={[-4, 1, -2]} scale={[3, 3, 1]} />
        <Lightformer form="ring" intensity={1} color="#ffe2c4" position={[3, 1, 3]} scale={2} />
      </Environment>
      <group position={[0, -0.85, 0]}>
        <Turntable shape={shape} wire={wire} auto={autoRotate} />
        <ContactShadows position={[0, -0.24, 0]} opacity={dark ? 0.6 : 0.35} blur={2.4} scale={5} far={2} />
      </group>
      {interactive && <OrbitControls enablePan={false} enableZoom={false} minPolarAngle={0.5} maxPolarAngle={1.55} target={[0, 0.1, 0]} />}
    </Canvas>
  );
}
