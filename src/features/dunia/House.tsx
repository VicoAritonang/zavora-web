"use client";

import { useGLTF } from "@react-three/drei";
import { useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { manifest, sunPosition, sunVector } from "./manifest";

/**
 * Model rumah: "3D Floor Plan of Home, Apartment, Office, Layout" oleh Rapid 3D
 * (CC BY 4.0), dikompres WebP + meshopt. Ruangan dan tabrakan di manifest
 * diukur dari denah model ini, satuannya sudah meter.
 */
export const HOUSE_MODEL = "/mock/rumah/rumah.glb";
export const HOUSE_CREDIT = {
  author: "Rapid 3D",
  license: "CC BY 4.0",
  href: "https://sketchfab.com/3d-models/3d-floor-plan-of-home-apartment-office-layout-506ed4379b5940a793e652c1b7c0d836",
};

/** Lantai model ada di 0,15 m; digeser supaya mata pengunjung tetap dihitung dari lantai. */
const FLOOR_Y = 0.15;
const CEILING_Y = 2.59 - FLOOR_Y;

const WALL_PAINT: Record<string, string> = { Krem: "#ede9e1", "Hijau sage": "#b6c2a8", Terakota: "#c98a68" };
const FLOOR_FILE: Record<string, string | null> = { "Kayu maple": null, "Kayu jati": "/mock/rumah/floor-jati.webp", Teraso: "/mock/rumah/floor-teraso.webp" };

interface HouseParts {
  root: THREE.Group;
  floor: THREE.MeshStandardMaterial | null;
  floorMap: THREE.Texture | null;
  wall: THREE.MeshStandardMaterial | null;
}

function prepare(source: THREE.Object3D): HouseParts {
  const root = new THREE.Group();
  const model = source.clone(true);
  model.position.y = -FLOOR_Y;
  root.add(model);
  const glass = new THREE.MeshPhysicalMaterial({ color: "#d8e8ee", transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false });
  const doors: THREE.Object3D[] = [];
  let floor: HouseParts["floor"] = null;
  let wall: HouseParts["wall"] = null;
  model.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const mat = mesh.material as THREE.MeshStandardMaterial;
    mesh.castShadow = mesh.receiveShadow = true;
    // Daun pintu di model terbuka setengah dan menghalangi jalan.
    if (mat.name === "polished_teak_2d") doors.push(mesh);
    // Bidang jendela di model tidak tembus cahaya.
    else if (mat.name === "color-2") {
      mesh.material = glass;
      mesh.castShadow = false;
    } else if (mat.name === "laminate_2d") {
      mesh.material = floor = mat.clone();
    } else if (mat.name.startsWith("cream_low_gloss")) {
      mesh.material = wall = mat.clone();
    }
  });
  for (const d of doors) d.removeFromParent();
  return { root, floor, floorMap: floor ? (floor as THREE.MeshStandardMaterial).map : null, wall };
}

function loadFloor(url: string, base: THREE.Texture | null, apply: (t: THREE.Texture) => void) {
  return new THREE.TextureLoader().load(url, (t) => {
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    if (base) {
      t.repeat.copy(base.repeat);
      t.offset.copy(base.offset);
      t.rotation = base.rotation;
    }
    apply(t);
  });
}

function Ground() {
  const texture = useMemo(() => {
    const t = new THREE.TextureLoader().load("/mock/rumah/ground-rumput.webp");
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(14, 14);
    t.anisotropy = 8;
    return t;
  }, []);
  return (
    <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -FLOOR_Y - 0.01, 0]} receiveShadow>
      <circleGeometry args={[40, 48]} />
      <meshStandardMaterial map={texture} color="#7c8a68" roughness={1} />
    </mesh>
  );
}

export function HouseModel({
  floor = manifest.variants[0].options[0],
  wall = manifest.variants[1].options[0],
  showRoof = true,
  hour = 16,
  month = 7,
}: {
  floor?: string;
  wall?: string;
  showRoof?: boolean;
  hour?: number;
  month?: number;
}) {
  const { scene } = useGLTF(HOUSE_MODEL);
  const parts = useMemo(() => prepare(scene), [scene]);
  const night = sunPosition(hour, month).elevation < 2;

  useEffect(() => {
    const mat = parts.floor;
    if (!mat) return;
    const file = FLOOR_FILE[floor];
    if (!file) {
      mat.map = parts.floorMap;
      mat.needsUpdate = true;
      return;
    }
    let alive = true;
    const texture = loadFloor(file, parts.floorMap, (t) => {
      if (!alive) return;
      mat.map = t;
      mat.needsUpdate = true;
    });
    return () => {
      alive = false;
      texture.dispose();
    };
  }, [floor, parts]);

  useEffect(() => {
    parts.wall?.color.set(WALL_PAINT[wall] ?? WALL_PAINT.Krem);
  }, [wall, parts]);

  return (
    <group>
      <Ground />
      <primitive object={parts.root} />
      {showRoof && (
        <mesh position={[0.23, CEILING_Y, 0.33]} rotation={[Math.PI / 2, 0, 0]} castShadow>
          <planeGeometry args={[6.96, 7.64]} />
          <meshBasicMaterial color={night ? "#6f675c" : "#ded9cf"} side={THREE.DoubleSide} />
        </mesh>
      )}
      {/* Tanpa baked GI, lampu plafon per ruangan yang memberi gradasi di dinding. */}
      {showRoof &&
        manifest.rooms.map((r) => (
          <pointLight key={r.id} position={[(r.rect[0] + r.rect[2]) / 2, 2.25, (r.rect[1] + r.rect[3]) / 2]} intensity={night ? 7 : 3.2} distance={7} decay={1.7} color={night ? "#ffcf94" : "#ffe9d0"} />
        ))}
    </group>
  );
}

/** Pantulan lembut untuk material PBR model; dibuat sekali per kanvas. */
function Reflections({ intensity }: { intensity: number }) {
  const { gl, scene } = useThree();
  useEffect(() => {
    const generator = new THREE.PMREMGenerator(gl);
    const env = generator.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    generator.dispose();
    return () => {
      scene.environment = null;
      env.dispose();
    };
  }, [gl, scene]);
  useEffect(() => {
    scene.environmentIntensity = intensity;
  }, [scene, intensity]);
  return null;
}

/** Cahaya matahari dari posisi nyata + langit yang berubah sesuai jam. */
export function SunRig({ hour, month, quality = "tinggi" }: { hour: number; month: number; quality?: "tinggi" | "sedang" | "rendah" }) {
  const v = sunVector(hour, month);
  const { elevation } = sunPosition(hour, month);
  const day = Math.max(0, Math.min(1, elevation / 30));
  const golden = elevation > 0 && elevation < 18 ? 1 - elevation / 18 : 0;
  const sunColor = new THREE.Color("#fff4e2").lerp(new THREE.Color("#ffb067"), golden);
  const sky = new THREE.Color("#0f0b1e").lerp(new THREE.Color("#f3c49b"), Math.min(1, golden * 1.3 + (elevation > 0 ? 0.2 : 0))).lerp(new THREE.Color("#cfe2ea"), day);
  const size = quality === "tinggi" ? 2048 : quality === "sedang" ? 1024 : 512;
  return (
    <>
      <color attach="background" args={[sky]} />
      <fog attach="fog" args={[sky, 30, 70]} />
      <Reflections intensity={elevation < 0 ? 0.08 : 0.16 + day * 0.2} />
      <hemisphereLight args={[sky, new THREE.Color("#8a8172"), 0.12 + day * 0.22]} />
      {elevation > -2 && (
        <directionalLight
          position={[v[0] * 30, Math.max(0.5, v[1] * 30), v[2] * 30]}
          intensity={Math.max(0, 0.6 + day * 2.4)}
          color={sunColor}
          castShadow={quality !== "rendah"}
          shadow-mapSize={[size, size]}
          shadow-camera-left={-9}
          shadow-camera-right={9}
          shadow-camera-top={9}
          shadow-camera-bottom={-9}
          shadow-camera-near={1}
          shadow-camera-far={70}
          shadow-bias={-0.0004}
          shadow-normalBias={0.03}
        />
      )}
    </>
  );
}
