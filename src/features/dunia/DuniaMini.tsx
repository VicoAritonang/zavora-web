"use client";

import { Canvas, useFrame } from "@react-three/fiber";
import { Suspense, useRef, useState } from "react";
import * as THREE from "three";
import { HouseModel, SunRig } from "./House";

/** Wajah kartu Dunia: maket berputar pelan, atap tersingkap, bayangan matahari bergerak. */
function Spin({ onHour }: { onHour: (h: number) => void }) {
  const g = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    t.current += dt;
    if (g.current) g.current.rotation.y = -0.5 + t.current * 0.12;
    onHour(9 + ((t.current * 0.8) % 9));
  });
  return (
    <group ref={g} scale={0.92}>
      <HouseModel showRoof={false} hour={16} />
    </group>
  );
}

export default function DuniaMini() {
  const [hour, setHour] = useState(15);
  const last = useRef(0);
  return (
    <Canvas shadows="percentage" dpr={[1, 1.5]} camera={{ position: [10, 9.5, 10], fov: 30 }} onCreated={({ camera }) => camera.lookAt(0, 0, 0)}>
      <SunRig hour={hour} month={7} quality="sedang" />
      <Suspense fallback={null}>
        <Spin
          onHour={(h) => {
            if (Math.abs(h - last.current) > 0.25) {
              last.current = h;
              setHour(h);
            }
          }}
        />
      </Suspense>
    </Canvas>
  );
}
