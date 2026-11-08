"use client";

import { useMemo } from "react";
import * as THREE from "three";
import { rng } from "@/lib/utils";
import { manifest, sunPosition, sunVector, WALL_H, type Wall } from "./manifest";

const rand = rng(142);

/**
 * Geometri Rumah Tropis Dago. Di produksi: glTF teroptimasi dari pipeline
 * import (glTF-Transform + meshopt + KTX2). Untuk showcase dibangun dari
 * data manifest yang sama, sehingga ruangan, dinding, dan bukaan konsisten
 * dengan navigasi, denah, dan schema Jev.
 */

const T = 0.16;

function canvasTexture(draw: (g: CanvasRenderingContext2D, s: number) => void, repeat: number) {
  const s = 256;
  const c = document.createElement("canvas");
  c.width = c.height = s;
  const g = c.getContext("2d")!;
  draw(g, s);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function useMaterials(floor: string, wall: string) {
  return useMemo(() => {
    const teraso = canvasTexture((g, s) => {
      g.fillStyle = "#e9e4dc";
      g.fillRect(0, 0, s, s);
      const cols = ["#b9b2a7", "#8d877e", "#d6cfc4", "#a39a8c", "#c9b8ff", "#e0a27a"];
      for (let i = 0; i < 900; i++) {
        g.fillStyle = cols[i % cols.length];
        g.globalAlpha = 0.5 + rand() * 0.5;
        const r = rand() * 2.6 + 0.4;
        g.beginPath();
        g.ellipse(rand() * s, rand() * s, r, r * (0.5 + rand() * 0.5), rand() * 3, 0, Math.PI * 2);
        g.fill();
      }
    }, 3);
    const kayu = canvasTexture((g, s) => {
      for (let i = 0; i < 8; i++) {
        g.fillStyle = ["#a8714a", "#9b6640", "#b07a52", "#956039"][i % 4];
        g.fillRect(0, (i * s) / 8, s, s / 8);
        g.fillStyle = "rgba(60,30,10,0.25)";
        g.fillRect(0, (i * s) / 8, s, 1.5);
        for (let j = 0; j < 14; j++) {
          g.strokeStyle = "rgba(70,35,15,0.15)";
          g.beginPath();
          const y = (i * s) / 8 + rand() * (s / 8);
          g.moveTo(0, y);
          g.bezierCurveTo(s * 0.3, y + 2, s * 0.6, y - 2, s, y + 1);
          g.stroke();
        }
      }
    }, 2);
    const bata = canvasTexture((g, s) => {
      g.fillStyle = "#e6d8c8";
      g.fillRect(0, 0, s, s);
      const bh = s / 10;
      for (let r = 0; r < 10; r++)
        for (let c = -1; c < 5; c++) {
          g.fillStyle = ["#b5653b", "#a95d36", "#c07247", "#9d5531"][(r + c + 8) % 4];
          g.fillRect(c * (s / 4) + (r % 2 ? s / 8 : 0) + 2, r * bh + 2, s / 4 - 4, bh - 4);
        }
    }, 2);
    return {
      floor: new THREE.MeshStandardMaterial({ map: floor === "Kayu jati" ? kayu : teraso, roughness: floor === "Kayu jati" ? 0.55 : 0.35, metalness: 0 }),
      wall: new THREE.MeshStandardMaterial(wall === "Bata ekspos" ? { map: bata, roughness: 0.95 } : { color: "#f3efe8", roughness: 0.92 }),
      wallExt: new THREE.MeshStandardMaterial({ color: "#efe9df", roughness: 0.95 }),
      glass: new THREE.MeshPhysicalMaterial({ color: "#cfe3e8", transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0, transmission: 0.2, depthWrite: false }),
      wood: new THREE.MeshStandardMaterial({ color: "#8a5a35", roughness: 0.6 }),
      woodLight: new THREE.MeshStandardMaterial({ color: "#c9a27e", roughness: 0.6 }),
      roof: new THREE.MeshStandardMaterial({ color: "#3a3f45", roughness: 0.8, side: THREE.DoubleSide }),
      roofUnder: new THREE.MeshStandardMaterial({ color: "#c9a27e", roughness: 0.7, side: THREE.DoubleSide }),
      fabric: new THREE.MeshStandardMaterial({ color: "#6f8f72", roughness: 1 }),
      fabric2: new THREE.MeshStandardMaterial({ color: "#d9c3a5", roughness: 1 }),
      white: new THREE.MeshStandardMaterial({ color: "#f6f4ef", roughness: 0.8 }),
      dark: new THREE.MeshStandardMaterial({ color: "#2f3e46", roughness: 0.6 }),
      leaf: new THREE.MeshStandardMaterial({ color: "#5b7f5a", roughness: 0.9 }),
      leaf2: new THREE.MeshStandardMaterial({ color: "#6f9a63", roughness: 0.9 }),
      grass: new THREE.MeshStandardMaterial({ color: "#9bb489", roughness: 1 }),
      stone: new THREE.MeshStandardMaterial({ color: "#d8d2c6", roughness: 0.9 }),
      lavender: new THREE.MeshStandardMaterial({ color: "#c9b8ff", roughness: 0.5 }),
    };
  }, [floor, wall]);
}

type Mats = ReturnType<typeof useMaterials>;

function Box({ p, s, m, cast = true }: { p: [number, number, number]; s: [number, number, number]; m: THREE.Material; cast?: boolean }) {
  return (
    <mesh position={p} material={m} castShadow={cast} receiveShadow>
      <boxGeometry args={s} />
    </mesh>
  );
}

function WallMesh({ w, mats }: { w: Wall; mats: Mats }) {
  const dx = w.b[0] - w.a[0];
  const dz = w.b[1] - w.a[1];
  const L = Math.hypot(dx, dz);
  const ux = dx / L;
  const uz = dz / L;
  const rot = -Math.atan2(dz, dx);
  const pieces: { s: number; e: number; y0: number; y1: number; glass?: boolean }[] = [];
  let cur = 0;
  const ops = [...(w.openings ?? [])].sort((a, b) => a.from - b.from);
  for (const o of ops) {
    if (o.from > cur) pieces.push({ s: cur, e: o.from, y0: 0, y1: WALL_H });
    if (o.kind === "jendela") {
      pieces.push({ s: o.from, e: o.to, y0: 0, y1: o.sill ?? 0.9 });
      pieces.push({ s: o.from, e: o.to, y0: o.head ?? 2.4, y1: WALL_H });
      pieces.push({ s: o.from, e: o.to, y0: o.sill ?? 0.9, y1: o.head ?? 2.4, glass: true });
    } else {
      pieces.push({ s: o.from, e: o.to, y0: o.kind === "pintu" ? 2.2 : (o.head ?? 2.6), y1: WALL_H });
    }
    cur = o.to;
  }
  if (cur < L) pieces.push({ s: cur, e: L, y0: 0, y1: WALL_H });
  return (
    <>
      {pieces.map((p, i) => {
        const mid = (p.s + p.e) / 2;
        const len = p.e - p.s;
        const h = p.y1 - p.y0;
        if (h <= 0.001 || len <= 0.001) return null;
        return (
          <mesh
            key={i}
            position={[w.a[0] + ux * mid, p.y0 + h / 2, w.a[1] + uz * mid]}
            rotation={[0, rot, 0]}
            material={p.glass ? mats.glass : w.exterior ? mats.wallExt : mats.wall}
            castShadow={!p.glass}
            receiveShadow
            userData={{ wall: true }}
          >
            <boxGeometry args={[len, h, p.glass ? 0.03 : T]} />
          </mesh>
        );
      })}
    </>
  );
}

function Tree({ p, s = 1, mats }: { p: [number, number, number]; s?: number; mats: Mats }) {
  return (
    <group position={p} scale={s}>
      <mesh position={[0, 1.2, 0]} material={mats.wood} castShadow>
        <cylinderGeometry args={[0.12, 0.18, 2.4, 8]} />
      </mesh>
      <mesh position={[0, 3, 0]} material={mats.leaf} castShadow>
        <icosahedronGeometry args={[1.5, 1]} />
      </mesh>
      <mesh position={[0.8, 2.5, 0.4]} material={mats.leaf2} castShadow>
        <icosahedronGeometry args={[0.9, 1]} />
      </mesh>
    </group>
  );
}

function Plant({ p, mats }: { p: [number, number, number]; mats: Mats }) {
  return (
    <group position={p}>
      <mesh position={[0, 0.25, 0]} material={mats.stone} castShadow>
        <cylinderGeometry args={[0.22, 0.17, 0.5, 16]} />
      </mesh>
      {[0, 1.2, 2.4, 3.6, 4.8].map((a) => (
        <mesh key={a} position={[Math.cos(a) * 0.18, 0.8, Math.sin(a) * 0.18]} rotation={[Math.cos(a) * 0.6, 0, Math.sin(a) * 0.6]} material={mats.leaf2} castShadow>
          <sphereGeometry args={[0.24, 8, 6]} />
        </mesh>
      ))}
    </group>
  );
}

function Furniture({ mats, night }: { mats: Mats; night: boolean }) {
  const lamp = (p: [number, number, number]) => (
    <group position={p}>
      <mesh position={[0, 0.5, 0]}>
        <cylinderGeometry args={[0.005, 0.005, 1, 4]} />
        <meshBasicMaterial color="#222" />
      </mesh>
      <mesh>
        <sphereGeometry args={[0.14, 16, 12]} />
        <meshStandardMaterial color="#fff3dc" emissive="#ffd9a0" emissiveIntensity={night ? 2.4 : 0.2} />
      </mesh>
      {night && <pointLight intensity={6} distance={6} decay={1.6} color="#ffcf94" position={[0, -0.2, 0]} />}
    </group>
  );
  return (
    <group>
      {/* ruang tamu */}
      <mesh position={[-4, 0.012, 2.5]} rotation={[-Math.PI / 2, 0, 0]} material={mats.fabric2} receiveShadow>
        <planeGeometry args={[3.2, 2.2]} />
      </mesh>
      <Box p={[-4.4, 0.24, 4.2]} s={[2.6, 0.48, 0.9]} m={mats.fabric} />
      <Box p={[-4.4, 0.62, 4.58]} s={[2.6, 0.6, 0.18]} m={mats.fabric} />
      <Box p={[-5.75, 0.45, 4.2]} s={[0.18, 0.5, 0.9]} m={mats.fabric} />
      <Box p={[-3.05, 0.45, 4.2]} s={[0.18, 0.5, 0.9]} m={mats.fabric} />
      <Box p={[-4.2, 0.36, 2.6]} s={[1.3, 0.06, 0.7]} m={mats.woodLight} />
      {[[-4.75, -0.27], [-3.65, -0.27], [-4.75, 0.27], [-3.65, 0.27]].map(([x, z], i) => (
        <Box key={i} p={[x, 0.17, 2.6 + z]} s={[0.05, 0.34, 0.05]} m={mats.wood} />
      ))}
      <Box p={[-2.2, 0.3, 2.2]} s={[0.8, 0.6, 0.8]} m={mats.fabric2} />
      <Box p={[-4.2, 0.3, 0.3]} s={[2.4, 0.6, 0.42]} m={mats.wood} />
      <Box p={[-4.2, 1.15, 0.12]} s={[1.6, 0.9, 0.05]} m={mats.dark} />
      <Plant p={[-6.4, 0, 4.4]} mats={mats} />
      {lamp([-4.2, 2.3, 2.6])}

      {/* void: tangga + pohon di bawah skylight */}
      {Array.from({ length: 8 }, (_, i) => (
        <Box key={i} p={[1.6, 0.18 + i * 0.36, 1.35 + i * 0.32]} s={[0.9, 0.06, 0.32]} m={mats.woodLight} />
      ))}
      <Box p={[1.6, 2.9, 4.2]} s={[0.9, 0.12, 1.6]} m={mats.woodLight} />
      <mesh position={[0, 0.2, 3.4]} material={mats.stone} receiveShadow castShadow>
        <cylinderGeometry args={[0.7, 0.7, 0.4, 24]} />
      </mesh>
      <Tree p={[0, 0.2, 3.4]} s={0.55} mats={mats} />

      {/* dapur & makan */}
      <Box p={[4.6, 0.45, 0.42]} s={[4.6, 0.9, 0.62]} m={mats.white} />
      <Box p={[4.6, 0.92, 0.42]} s={[4.7, 0.04, 0.68]} m={mats.stone} />
      <Box p={[4.6, 2.1, 0.25]} s={[4.6, 0.7, 0.36]} m={mats.woodLight} />
      <Box p={[4.8, 0.45, 2.4]} s={[2.2, 0.9, 0.9]} m={mats.woodLight} />
      <Box p={[4.8, 0.92, 2.4]} s={[2.3, 0.04, 1]} m={mats.stone} />
      <Box p={[4.8, 0.74, 4.05]} s={[1.8, 0.05, 0.9]} m={mats.wood} />
      {[[-0.75, 0], [0, 0], [0.75, 0]].map(([x], i) => (
        <group key={i}>
          <Box p={[4.8 + x, 0.42, 3.45]} s={[0.42, 0.06, 0.42]} m={mats.dark} />
          <Box p={[4.8 + x, 0.42, 4.65]} s={[0.42, 0.06, 0.42]} m={mats.dark} />
        </group>
      ))}
      <Box p={[4.8, 0.37, 4.05]} s={[0.08, 0.7, 0.6]} m={mats.wood} />
      {lamp([4.4, 2.2, 4.05])}
      {lamp([5.2, 2.2, 4.05])}

      {/* kamar utama */}
      <Box p={[-4.4, 0.18, -3.4]} s={[2, 0.36, 2.2]} m={mats.wood} />
      <Box p={[-4.4, 0.45, -3.35]} s={[1.85, 0.22, 2.05]} m={mats.white} />
      <Box p={[-4.4, 0.85, -4.45]} s={[2.1, 1, 0.1]} m={mats.wood} />
      <Box p={[-4.85, 0.62, -4.1]} s={[0.6, 0.14, 0.35]} m={mats.fabric2} />
      <Box p={[-3.95, 0.62, -4.1]} s={[0.6, 0.14, 0.35]} m={mats.fabric2} />
      <Box p={[-4.4, 0.58, -2.9]} s={[1.86, 0.05, 1]} m={mats.lavender} />
      <Box p={[-5.8, 0.3, -4.4]} s={[0.5, 0.6, 0.45]} m={mats.woodLight} />
      <Box p={[-3, 0.3, -4.4]} s={[0.5, 0.6, 0.45]} m={mats.woodLight} />
      <Box p={[-1.5, 1.05, -4.55]} s={[0.9, 2.1, 0.6]} m={mats.woodLight} />
      {lamp([-4.4, 2.4, -2.5])}

      {/* kamar anak */}
      <Box p={[5.9, 0.2, -3.7]} s={[1.1, 0.4, 2]} m={mats.woodLight} />
      <Box p={[5.9, 0.45, -3.7]} s={[1, 0.16, 1.9]} m={mats.lavender} />
      <Box p={[3.9, 0.74, -4.55]} s={[1.3, 0.05, 0.6]} m={mats.woodLight} />
      <Box p={[3.9, 0.45, -3.95]} s={[0.45, 0.06, 0.45]} m={mats.dark} />
      <Plant p={[6.5, 0, -0.5]} mats={mats} />
      {lamp([5, 2.4, -2.5])}

      {/* kamar mandi */}
      <Box p={[0.2, 0.45, -4.62]} s={[1.4, 0.9, 0.5]} m={mats.stone} />
      <Box p={[2.3, 1, -3.3]} s={[0.04, 2, 1.4]} m={mats.glass} cast={false} />
      {lamp([1, 2.4, -3.5])}
    </group>
  );
}

function Roof({ mats }: { mats: Mats }) {
  // atap pelana dengan teritisan 1,2 m, bubungan timur–barat
  const over = 1.2;
  const halfZ = 5 + over;
  const rise = 1.7;
  const slope = Math.hypot(halfZ, rise);
  const angle = Math.atan2(rise, halfZ);
  const width = 14 + over * 2;
  return (
    <group position={[0, WALL_H + 0.05, 0]}>
      {[1, -1].map((s) => (
        <group key={s}>
          <mesh position={[0, rise / 2, (s * halfZ) / 2]} rotation={[s * angle, 0, 0]} material={mats.roof} castShadow receiveShadow>
            <boxGeometry args={[width, 0.1, slope]} />
          </mesh>
          <mesh position={[0, rise / 2 - 0.08, (s * halfZ) / 2]} rotation={[s * angle, 0, 0]} material={mats.roofUnder}>
            <boxGeometry args={[width - 0.1, 0.02, slope - 0.1]} />
          </mesh>
        </group>
      ))}
      {/* skylight di atas void */}
      <mesh position={[0.5, rise * 0.62, 2.1]} rotation={[angle, 0, 0]}>
        <boxGeometry args={[2.4, 0.14, 1.8]} />
        <meshStandardMaterial color="#dff0f5" emissive="#ffffff" emissiveIntensity={0.05} transparent opacity={0.55} />
      </mesh>
      {/* gevel segitiga timur & barat */}
      {[-7, 7].map((x) => (
        <mesh key={x} position={[x, 0, 0]} rotation={[0, Math.PI / 2, 0]} material={mats.wallExt} castShadow>
          <shapeGeometry
            args={[
              new THREE.Shape([
                new THREE.Vector2(-5, 0),
                new THREE.Vector2(5, 0),
                new THREE.Vector2(5, rise * (over / halfZ)),
                new THREE.Vector2(0, rise),
                new THREE.Vector2(-5, rise * (over / halfZ)),
              ]),
            ]}
          />
        </mesh>
      ))}
    </group>
  );
}

function Louvers({ mats }: { mats: Mats }) {
  // kisi kayu vertikal di luar jendela barat kamar utama
  return (
    <group position={[-7.32, 0, 0]}>
      {Array.from({ length: 22 }, (_, i) => (
        <Box key={i} p={[0, 1.5, -3.85 + i * 0.13]} s={[0.06, 2.6, 0.05]} m={mats.wood} />
      ))}
      <Box p={[0, 2.85, -2.45]} s={[0.12, 0.08, 2.95]} m={mats.wood} />
      <Box p={[0, 0.2, -2.45]} s={[0.12, 0.08, 2.95]} m={mats.wood} />
    </group>
  );
}

export function HouseModel({
  floor = "Teraso",
  wall = "Kapur putih",
  showRoof = true,
  hour = 16,
  month = 7,
  ghost = false,
}: {
  floor?: string;
  wall?: string;
  showRoof?: boolean;
  hour?: number;
  month?: number;
  ghost?: boolean;
}) {
  const mats = useMaterials(floor, wall);
  const night = sunPosition(hour, month).elevation < 2;
  return (
    <group>
      {/* tapak */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.02, 0]} material={mats.grass} receiveShadow>
        <circleGeometry args={[40, 48]} />
      </mesh>
      <Box p={[-4, 0.04, 6.1]} s={[6, 0.1, 2.2]} m={mats.woodLight} />
      {Array.from({ length: 5 }, (_, i) => (
        <Box key={i} p={[-4 + (i % 2) * 0.3, 0.02, 7.6 + i * 0.75]} s={[0.9, 0.05, 0.5]} m={mats.stone} />
      ))}
      {/* lantai dalam */}
      {manifest.rooms
        .filter((r) => r.floor === "dalam")
        .map((r) => (
          <mesh
            key={r.id}
            position={[(r.rect[0] + r.rect[2]) / 2, 0.06, (r.rect[1] + r.rect[3]) / 2]}
            material={r.id === "kamar-mandi" ? mats.stone : mats.floor}
            receiveShadow
            userData={{ floor: true, room: r.id }}
          >
            <boxGeometry args={[r.rect[2] - r.rect[0], 0.12, r.rect[3] - r.rect[1]]} />
          </mesh>
        ))}
      {manifest.walls.map((w, i) => (
        <WallMesh key={i} w={w} mats={mats} />
      ))}
      <Louvers mats={mats} />
      <Furniture mats={mats} night={night} />
      {showRoof && <Roof mats={mats} />}
      <Tree p={[9.5, 0, 7]} mats={mats} s={1.2} />
      <Tree p={[-11, 0, 1]} mats={mats} />
      <Tree p={[8.5, 0, -8]} mats={mats} s={1.4} />
      <Tree p={[-9, 0, -8.5]} mats={mats} s={1.1} />
      <Plant p={[-1.6, 0, 6.6]} mats={mats} />
      <Plant p={[-6.6, 0, 6.6]} mats={mats} />
      {ghost && null}
    </group>
  );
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
      <hemisphereLight args={[sky, new THREE.Color("#6b7a5a"), 0.35 + day * 0.45]} />
      <ambientLight intensity={elevation < 0 ? 0.12 : 0.18} color={elevation < 0 ? "#5a4c9a" : "#ffffff"} />
      {elevation > -2 && (
        <directionalLight
          position={[v[0] * 30, Math.max(0.5, v[1] * 30), v[2] * 30]}
          intensity={Math.max(0, 0.6 + day * 2.4)}
          color={sunColor}
          castShadow={quality !== "rendah"}
          shadow-mapSize={[size, size]}
          shadow-camera-left={-14}
          shadow-camera-right={14}
          shadow-camera-top={14}
          shadow-camera-bottom={-14}
          shadow-camera-near={1}
          shadow-camera-far={70}
          shadow-bias={-0.0004}
          shadow-normalBias={0.03}
        />
      )}
      {/* cahaya skylight ke void */}
      <pointLight position={[0.5, 4.2, 3]} intensity={elevation > 0 ? 8 * day + 3 : 0} distance={7} decay={1.5} color="#fff6e6" />
    </>
  );
}
