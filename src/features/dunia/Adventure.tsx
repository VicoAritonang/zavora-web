"use client";

import Link from "next/link";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { AnimatePresence, motion } from "motion/react";
import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { ArrowLeft, Box, ClipboardCheck, Footprints, Map as MapIcon, MapPin, MessageSquarePlus, Play, Sun, X } from "lucide-react";
import { Avatar } from "@/components/ui/primitives";
import { findCreator } from "@/lib/data/creators";
import { useAuthAction } from "@/lib/stores/intent";
import { useJevContext, type DuniaHandlers } from "@/features/jev/store";
import { cn, prefersReducedMotion } from "@/lib/utils";
import { AnchorLabel, AnchorLayer, AnchorProjector, useAnchorRefs, type Anchor } from "@/features/three/ScreenAnchors";
import { HOUSE_CREDIT, HouseModel, SunRig } from "./House";
import { FLOORPLAN_VIEWBOX, manifest, pathBetween, roomArea, roomAt, sunPosition, type Pin, type Vec2 } from "./manifest";
import { myHandle } from "@/lib/stores/session";

/**
 * Engine Dunia: Zavora Adventure (plan/16 §5).
 * Satu runtime: masuk dari udara → pintu depan → mata manusia (1,6 m).
 * Zavai mengendalikan viewer lewat handler bertipe; AI tidak pernah membaca
 * geometri, hanya data manifest (ruangan, varian, tur).
 */

type Mode = "masuk" | "jalan" | "dollhouse" | "denah" | "tur";
type Quality = "tinggi" | "sedang" | "rendah";

const EYE = 1.6;
const R = 0.28;
const AIR: [number, number, number] = [5, 8.5, 8.5];

/** Segmen dinding padat (pintu = celah yang bisa dilewati). */
const SOLID: [Vec2, Vec2][] = manifest.walls.flatMap((w) => {
  const dx = w.b[0] - w.a[0];
  const dz = w.b[1] - w.a[1];
  const L = Math.hypot(dx, dz);
  const doors = (w.openings ?? []).filter((o) => o.kind === "pintu").sort((a, b) => a.from - b.from);
  const out: [Vec2, Vec2][] = [];
  let cur = 0;
  const at = (s: number): Vec2 => [w.a[0] + (dx / L) * s, w.a[1] + (dz / L) * s];
  for (const d of doors) {
    if (d.from > cur) out.push([at(cur), at(d.from)]);
    cur = d.to;
  }
  if (cur < L) out.push([at(cur), at(L)]);
  return out;
});

function collide(x: number, z: number): [number, number] {
  for (let it = 0; it < 2; it++)
    for (const [a, b] of SOLID) {
      const abx = b[0] - a[0];
      const abz = b[1] - a[1];
      const t = Math.max(0, Math.min(1, ((x - a[0]) * abx + (z - a[1]) * abz) / (abx * abx + abz * abz)));
      const cx = a[0] + abx * t;
      const cz = a[1] + abz * t;
      const d = Math.hypot(x - cx, z - cz);
      if (d < R + 0.08 && d > 1e-5) {
        const push = (R + 0.08 - d) / d;
        x += (x - cx) * push;
        z += (z - cz) * push;
      }
    }
  return [Math.max(-3.1, Math.min(2.9, x)), Math.max(-3.35, Math.min(4, z))];
}

interface Player {
  x: number;
  z: number;
  yaw: number;
  pitch: number;
}

interface Ctrl {
  mode: Mode;
  player: Player;
  path: Vec2[];
  /** titik yang dihadapi setelah jalur selesai */
  face: Vec2 | null;
  orbit: number;
  tourIdx: number;
  keys: Set<string>;
  look: { dragging: boolean; lx: number; ly: number; moved: number };
}

/**
 * Tier kualitas adaptif (plan/13 §4): bila FPS di bawah target selama 3 detik,
 * turunkan satu tier (bayangan & resolusi). Target 30 fps (Android menengah).
 */
function AdaptiveQuality({ quality, onDowngrade }: { quality: Quality; onDowngrade: (q: Quality) => void }) {
  const acc = useRef({ frames: 0, time: 0, slow: 0 });
  useFrame((_, dt) => {
    const a = acc.current;
    a.frames++;
    a.time += dt;
    if (a.time < 1) return;
    const fps = a.frames / a.time;
    a.frames = 0;
    a.time = 0;
    a.slow = fps < 24 ? a.slow + 1 : 0;
    if (a.slow >= 3 && quality !== "rendah") {
      a.slow = 0;
      onDowngrade(quality === "tinggi" ? "sedang" : "rendah");
    }
  });
  return null;
}

function Rig({ ctrl, onRoom, onEntered }: { ctrl: React.RefObject<Ctrl>; onRoom: (id: string | null) => void; onEntered: () => void }) {
  const { camera, size } = useThree();
  const goalPos = useRef(new THREE.Vector3(...AIR));
  const goalLook = useRef(new THREE.Vector3(0, 0, 0));
  const look = useRef(new THREE.Vector3(0, 0, 0));
  const entryT = useRef(0);
  const lastRoom = useRef<string | null>(null);

  useEffect(() => {
    camera.position.set(...AIR);
    look.current.set(0, 0, 0);
  }, [camera]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.25);
    const c = ctrl.current;
    const p = c.player;
    let k = 4;
    if (c.mode === "masuk") {
      entryT.current += dt / (prefersReducedMotion() ? 0.1 : 3.4);
      const t = Math.min(1, entryT.current);
      const e = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
      // udara → turun ke dalam denah yang terbuka → mata manusia
      const air = new THREE.Vector3(...AIR);
      const door = new THREE.Vector3(p.x, EYE, p.z);
      const mid = new THREE.Vector3(3.6, 5.5, 2.4);
      const a = air.clone().lerp(mid, e);
      const b = mid.clone().lerp(door, e);
      goalPos.current.copy(a.lerp(b, e));
      goalLook.current.set(THREE.MathUtils.lerp(0, p.x - Math.sin(p.yaw) * 4, e), THREE.MathUtils.lerp(0, 1.5, e), THREE.MathUtils.lerp(0, p.z - Math.cos(p.yaw) * 4, e));
      k = 30;
      if (t >= 1) {
        c.mode = "jalan";
        onEntered();
      }
    } else if (c.mode === "jalan") {
      // Gerak tidak bergantung frame rate: dt asli dipecah jadi sub-step ≤ 40 ms
      // supaya tabrakan tetap akurat di HP lambat (berjalan tetap 2,2 m/s).
      const sub = Math.ceil(dt / 0.04);
      const sdt = dt / sub;
      let moving = false;
      for (let i = 0; i < sub; i++) {
        const fwd = new THREE.Vector2(-Math.sin(p.yaw), -Math.cos(p.yaw));
        const right = new THREE.Vector2(-fwd.y, fwd.x);
        let mx = 0;
        let mz = 0;
        const sp = c.keys.has("shift") ? 4.2 : 2.4;
        if (c.keys.has("w") || c.keys.has("arrowup")) { mx += fwd.x; mz += fwd.y; }
        if (c.keys.has("s") || c.keys.has("arrowdown")) { mx -= fwd.x; mz -= fwd.y; }
        if (c.keys.has("a")) { mx -= right.x; mz -= right.y; }
        if (c.keys.has("d")) { mx += right.x; mz += right.y; }
        if (c.keys.has("arrowleft")) p.yaw += sdt * 1.8;
        if (c.keys.has("arrowright")) p.yaw -= sdt * 1.8;
        if (mx || mz) {
          moving = true;
          c.path = [];
          c.face = null;
          const l = Math.hypot(mx, mz);
          [p.x, p.z] = collide(p.x + (mx / l) * sp * sdt, p.z + (mz / l) * sp * sdt);
        } else if (c.path.length) {
          moving = true;
          const [tx, tz] = c.path[0];
          const dx = tx - p.x;
          const dz = tz - p.z;
          const d = Math.hypot(dx, dz);
          const targetYaw = Math.atan2(-dx, -dz);
          let dy = targetYaw - p.yaw;
          while (dy > Math.PI) dy -= Math.PI * 2;
          while (dy < -Math.PI) dy += Math.PI * 2;
          p.yaw += dy * Math.min(1, sdt * 5);
          p.pitch += (-0.05 - p.pitch) * Math.min(1, sdt * 3);
          if (d < 0.15) c.path.shift();
          else {
            const step = Math.min(d, 2.2 * sdt);
            [p.x, p.z] = collide(p.x + (dx / d) * step, p.z + (dz / d) * step);
          }
        } else if (c.face) {
          const targetYaw = Math.atan2(-(c.face[0] - p.x), -(c.face[1] - p.z));
          let dy = targetYaw - p.yaw;
          while (dy > Math.PI) dy -= Math.PI * 2;
          while (dy < -Math.PI) dy += Math.PI * 2;
          p.yaw += dy * Math.min(1, sdt * 4);
          if (Math.abs(dy) < 0.01) c.face = null;
        }
      }
      goalPos.current.set(p.x, EYE + Math.sin(performance.now() / 260) * (moving ? 0.025 : 0), p.z);
      goalLook.current.set(p.x - Math.sin(p.yaw) * Math.cos(p.pitch), EYE + Math.sin(p.pitch), p.z - Math.cos(p.yaw) * Math.cos(p.pitch));
      k = 14;
      const room = roomAt(p.x, p.z)?.id ?? null;
      if (room !== lastRoom.current) {
        lastRoom.current = room;
        onRoom(room);
      }
    } else if (c.mode === "dollhouse") {
      if (!c.look.dragging) c.orbit += dt * 0.08;
      const r = size.width < 700 ? 14 : 8.8;
      goalPos.current.set(Math.sin(c.orbit) * r, r * 0.82, Math.cos(c.orbit) * r);
      goalLook.current.set(0.2, 0, 0.3);
      k = 3;
    } else if (c.mode === "denah") {
      goalPos.current.set(0, size.width < 700 ? 15 : 9.5, 0.45);
      goalLook.current.set(0, 0, 0.35);
      k = 3;
    } else if (c.mode === "tur") {
      const stop = manifest.tour[c.tourIdx];
      if (stop) {
        goalPos.current.set(...(stop.camera as [number, number, number]));
        goalLook.current.set(...(stop.look as [number, number, number]));
      }
      k = 1.6;
    }
    const f = 1 - Math.exp(-dt * k);
    camera.position.lerp(goalPos.current, f);
    look.current.lerp(goalLook.current, f);
    camera.lookAt(look.current);
  });
  return null;
}

export function Adventure() {
  const ctrl = useRef<Ctrl>({
    mode: "masuk",
    player: { x: manifest.settings.spawn.position[0], z: manifest.settings.spawn.position[2], yaw: (manifest.settings.spawn.yaw * Math.PI) / 180, pitch: -0.04 },
    path: [],
    face: null,
    orbit: 0.6,
    tourIdx: 0,
    keys: new Set(),
    look: { dragging: false, lx: 0, ly: 0, moved: 0 },
  });
  const [mode, setModeState] = useState<Mode>("masuk");
  const [hour, setHour] = useState(16);
  const [month, setMonth] = useState(7);
  const [floor, setFloor] = useState(manifest.variants[0].options[0]);
  const [wall, setWall] = useState(manifest.variants[1].options[0]);
  const [room, setRoom] = useState<string | null>(null);
  const [roomToast, setRoomToast] = useState<string | null>(null);
  const [showHotspots, setShowHotspots] = useState(true);
  const [openHotspot, setOpenHotspot] = useState<string | null>(null);
  const [pinMode, setPinMode] = useState(false);
  const [pins, setPins] = useState<Pin[]>(manifest.pins);
  const [draftPin, setDraftPin] = useState<[number, number, number] | null>(null);
  const [tourSay, setTourSay] = useState<string | null>(null);
  const [health, setHealth] = useState(false);
  const [quality, setQuality] = useState<Quality>("tinggi");
  const [entered, setEntered] = useState(false);
  const [more, setMore] = useState(false);
  const [, force] = useState(0);
  const hourAnim = useRef<number | null>(null);
  const run = useAuthAction();

  useEffect(() => {
    const mobile = window.matchMedia("(pointer: coarse)").matches;
    const cores = navigator.hardwareConcurrency ?? 4;
    setQuality(mobile || cores <= 4 ? "sedang" : "tinggi");
  }, []);

  const setMode = useCallback((m: Mode) => {
    ctrl.current.mode = m;
    if (m !== "tur") setTourSay(null);
    setModeState(m);
  }, []);

  const animateHour = useCallback((to: number, m?: number) => {
    if (m) setMonth(m);
    if (hourAnim.current) cancelAnimationFrame(hourAnim.current);
    let from = 0;
    setHour((h) => (from = h));
    const start = performance.now();
    const dur = 1600;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / dur);
      const e = 1 - Math.pow(1 - t, 3);
      setHour(from + (to - from) * e);
      if (t < 1) hourAnim.current = requestAnimationFrame(tick);
    };
    hourAnim.current = requestAnimationFrame(tick);
  }, []);

  const goToRoom = useCallback(
    (id: string) => {
      const c = ctrl.current;
      const target = manifest.rooms.find((r) => r.id === id);
      if (!target) return;
      if (c.mode !== "jalan") {
        // dari pandangan atas: turun dulu ke ruangan
        const from = roomAt(c.player.x, c.player.z)?.id ?? "ruang-tamu";
        c.path = [...pathBetween(from, id), target.center];
        c.face = target.look;
        setMode("jalan");
        return;
      }
      const from = roomAt(c.player.x, c.player.z)?.id ?? "ruang-tamu";
      c.path = [...pathBetween(from, id), target.center];
      c.face = target.look;
    },
    [setMode],
  );

  const startTour = useCallback(() => {
    const c = ctrl.current;
    c.tourIdx = 0;
    setMode("tur");
    setTourSay(manifest.tour[0].say);
    let i = 0;
    const next = () => {
      i++;
      if (ctrl.current.mode !== "tur") return;
      if (i >= manifest.tour.length) {
        const last = manifest.tour[manifest.tour.length - 1].camera;
        c.player.x = last[0];
        c.player.z = last[2];
        setMode("jalan");
        return;
      }
      c.tourIdx = i;
      setTourSay(manifest.tour[i].say);
      window.setTimeout(next, 5200);
    };
    window.setTimeout(next, 5200);
  }, [setMode]);

  // Handler Zavai (lengkap secara tipe: DuniaHandlers)
  const handlers = useRef<DuniaHandlers>(null!);
  handlers.current = {
    "dunia.goToRoom": (s) => goToRoom(s.roomId),
    "dunia.setSun": (s) => animateHour(s.hour, s.month),
    "dunia.setVariant": (s) => (s.set === "lantai" ? setFloor(s.option) : setWall(s.option)),
    "dunia.setMode": (s) => setMode(s.mode),
    "dunia.startTour": () => startTour(),
    "dunia.showHotspots": () => {
      setShowHotspots(true);
      setMode("dollhouse");
    },
  };
  const stable = useMemo<DuniaHandlers>(
    () => ({
      "dunia.goToRoom": (s) => handlers.current["dunia.goToRoom"](s),
      "dunia.setSun": (s) => handlers.current["dunia.setSun"](s),
      "dunia.setVariant": (s) => handlers.current["dunia.setVariant"](s),
      "dunia.setMode": (s) => handlers.current["dunia.setMode"](s),
      "dunia.startTour": (s) => handlers.current["dunia.startTour"](s),
      "dunia.showHotspots": (s) => handlers.current["dunia.showHotspots"](s),
    }),
    [],
  );
  useJevContext(
    {
      kind: "dunia",
      title: manifest.title,
      manifest: { rooms: manifest.rooms.map((r) => ({ id: r.id, label: r.label, aliases: r.aliases })), variants: manifest.variants },
    },
    { dunia: stable },
  );

  // keyboard
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest("input, textarea")) return;
      ctrl.current.keys.add(e.key.toLowerCase());
    };
    const up = (e: KeyboardEvent) => ctrl.current.keys.delete(e.key.toLowerCase());
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, []);

  // minimap update
  useEffect(() => {
    const t = window.setInterval(() => force((n) => n + 1), 120);
    return () => window.clearInterval(t);
  }, []);

  const onRoom = useCallback((id: string | null) => {
    setRoom(id);
    if (id) {
      setRoomToast(id);
      window.setTimeout(() => setRoomToast((r) => (r === id ? null : r)), 2200);
    }
  }, []);

  // Label di dunia 3D (hotspot, pin kritik, nama ruangan di denah): satu overlay DOM.
  const anchors = useAnchorRefs();
  const near = mode === "jalan" || mode === "tur" || mode === "masuk";
  const anchorList = useMemo<Anchor[]>(
    () => [
      ...manifest.hotspots.map((h) => ({ id: `h-${h.id}`, position: h.position, distanceFactor: near ? 4 : 24 })),
      ...pins.map((p) => ({ id: `p-${p.id}`, position: p.position, distanceFactor: near ? 3.5 : 22 })),
      ...manifest.rooms.map((r) => ({ id: `r-${r.id}`, position: [r.center[0], 0.4, r.center[1]] as [number, number, number] })),
    ],
    [pins, near],
  );

  const sun = sunPosition(hour, month);
  const p = ctrl.current.player;

  return (
    <div className="fixed inset-0 z-[60] bg-[#0f0b1e] text-paper" data-theme="dark">
      <div
        className="absolute inset-0 touch-none"
        onPointerDown={(e) => {
          const l = ctrl.current.look;
          l.dragging = true;
          l.lx = e.clientX;
          l.ly = e.clientY;
          l.moved = 0;
        }}
        onPointerMove={(e) => {
          const l = ctrl.current.look;
          if (!l.dragging) return;
          const dx = e.clientX - l.lx;
          const dy = e.clientY - l.ly;
          l.lx = e.clientX;
          l.ly = e.clientY;
          l.moved += Math.abs(dx) + Math.abs(dy);
          const c = ctrl.current;
          if (c.mode === "jalan") {
            c.player.yaw += dx * 0.004;
            c.player.pitch = Math.max(-0.9, Math.min(0.9, c.player.pitch + dy * 0.003));
            c.path = [];
            c.face = null;
          } else if (c.mode === "dollhouse") c.orbit -= dx * 0.005;
        }}
        onPointerUp={() => (ctrl.current.look.dragging = false)}
        onPointerLeave={() => (ctrl.current.look.dragging = false)}
      >
        <Canvas shadows={quality !== "rendah" ? "percentage" : false} dpr={quality === "tinggi" ? [1, 2] : [1, 1.25]} camera={{ fov: 62, near: 0.1, far: 120 }} gl={{ antialias: quality !== "rendah" }}>
          <SunRig hour={hour} month={month} quality={quality} />
          <Suspense fallback={null}>
          <group
            onClick={(e: ThreeEvent<MouseEvent>) => {
              if (ctrl.current.look.moved > 6) return;
              e.stopPropagation();
              const c = ctrl.current;
              if (pinMode) {
                setDraftPin([e.point.x, e.point.y, e.point.z]);
                setPinMode(false);
                return;
              }
              // tap-to-walk: ketuk lantai
              if (c.mode === "jalan" && e.point.y < 0.3) {
                const from = roomAt(c.player.x, c.player.z)?.id;
                const to = roomAt(e.point.x, e.point.z)?.id;
                c.path = from && to && from !== to ? [...pathBetween(from, to), [e.point.x, e.point.z]] : [[e.point.x, e.point.z]];
              }
              if ((c.mode === "denah" || c.mode === "dollhouse") && e.point.y < 0.4) {
                const r = roomAt(e.point.x, e.point.z);
                if (r) {
                  c.player.x = r.center[0];
                  c.player.z = r.center[1];
                  setMode("jalan");
                }
              }
            }}
          >
            <HouseModel floor={floor} wall={wall} showRoof={mode === "jalan" || mode === "tur"} hour={hour} month={month} />
          </group>
          <AnchorProjector anchors={anchorList} map={anchors.map} />
          <Rig ctrl={ctrl} onRoom={onRoom} onEntered={() => { setModeState("jalan"); setEntered(true); }} />
          </Suspense>
          <AdaptiveQuality quality={quality} onDowngrade={setQuality} />
        </Canvas>

        <AnchorLayer>
          {showHotspots &&
            entered &&
            manifest.hotspots.map((h) => (
              <AnchorLabel key={h.id} id={`h-${h.id}`} refFor={anchors.ref}>
                <button
                  type="button"
                  data-jev={`hotspot-${h.id}`}
                  onClick={() => setOpenHotspot(openHotspot === h.id ? null : h.id)}
                  className="group flex items-center gap-2 whitespace-nowrap"
                >
                  <span className="relative flex h-6 w-6 items-center justify-center rounded-full bg-white/90 shadow-lg">
                    <span className="absolute inset-0 rounded-full border-2 border-lavender motion-safe:animate-[ripple_2.4s_ease-out_infinite]" />
                    <span className="h-2.5 w-2.5 rounded-full bg-purple" />
                  </span>
                  {openHotspot === h.id ? (
                    <span className="max-w-[240px] whitespace-normal rounded-xl bg-[#12131a]/90 px-3 py-2 text-left text-[12px] text-white shadow-xl backdrop-blur">
                      <b className="block text-[13px]">{h.title}</b>
                      {h.body}
                    </span>
                  ) : (
                    <span className="rounded-full bg-[#12131a]/75 px-2 py-0.5 text-[11px] font-semibold text-white opacity-0 transition-opacity group-hover:opacity-100">{h.title}</span>
                  )}
                </button>
              </AnchorLabel>
            ))}
          {entered &&
            pins.map((pin) => (
              <AnchorLabel key={pin.id} id={`p-${pin.id}`} refFor={anchors.ref}>
                <div className="group relative">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full rounded-bl-none border-2 border-white bg-accent shadow-glow">
                    <Avatar handle={pin.author} size={20} />
                  </span>
                  <span className="pointer-events-none absolute bottom-8 left-0 w-56 rounded-xl bg-white p-2.5 text-[12px] text-night opacity-0 shadow-xl transition-opacity group-hover:opacity-100">
                    <b>{findCreator(pin.author)?.name}</b> · {pin.when}
                    <br />
                    {pin.body}
                  </span>
                </div>
              </AnchorLabel>
            ))}
          {mode === "denah" &&
            manifest.rooms.map((r) => (
              <AnchorLabel key={r.id} id={`r-${r.id}`} refFor={anchors.ref}>
                <button type="button" onClick={() => goToRoom(r.id)} className="whitespace-nowrap rounded-lg bg-white/90 px-2 py-1 text-center text-[11px] font-semibold text-night shadow">
                  {r.label}
                  <span className="tabular block font-normal text-[#71737d]">{roomArea(r).toFixed(1).replace(".", ",")} m²</span>
                </button>
              </AnchorLabel>
            ))}
        </AnchorLayer>
      </div>

      {/* bilah atas */}
      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start gap-3 bg-gradient-to-b from-black/50 to-transparent p-4 sm:p-5">
        <Link href="/k/w-rumah-dago" className="pointer-events-auto inline-flex h-10 items-center gap-2 rounded-full bg-black/40 px-3.5 text-sm font-semibold backdrop-blur hover:bg-black/60">
          <ArrowLeft className="h-4 w-4" /> Keluar
        </Link>
        <div className="pointer-events-auto min-w-0 rounded-md bg-black/30 px-3.5 py-2 backdrop-blur">
          <p className="truncate text-[14px] font-semibold">{manifest.title} · v{manifest.version}</p>
          <p className="truncate text-[12px] text-white/60">
            @{manifest.author} · 45 m² · Model:{" "}
            <a href={HOUSE_CREDIT.href} target="_blank" rel="noopener noreferrer" className="underline hover:text-white">{HOUSE_CREDIT.author}, {HOUSE_CREDIT.license}</a>
          </p>
        </div>
        <button type="button" onClick={() => setHealth(true)} className="pointer-events-auto ml-auto hidden h-10 items-center gap-2 rounded-full bg-black/40 px-3.5 text-[13px] font-semibold backdrop-blur hover:bg-black/60 sm:inline-flex">
          <ClipboardCheck className="h-4 w-4 text-[#5fd3a2]" /> Pipeline · 86/100
        </button>
      </header>

      {/* nama ruangan */}
      <AnimatePresence>
        {roomToast && mode === "jalan" && (
          <motion.div key={roomToast} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="pointer-events-none absolute left-1/2 top-24 -translate-x-1/2 text-center">
            <p className="font-display text-3xl drop-shadow-[0_2px_10px_rgba(0,0,0,0.6)]">{manifest.rooms.find((r) => r.id === roomToast)?.label}</p>
            <p className="tabular text-[13px] text-white/80 drop-shadow">{roomArea(manifest.rooms.find((r) => r.id === roomToast)!).toFixed(1).replace(".", ",")} m²</p>
          </motion.div>
        )}
      </AnimatePresence>

      {/* subtitle tur */}
      <AnimatePresence>
        {tourSay && (
          <motion.p key={tourSay} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="pointer-events-none absolute inset-x-4 bottom-[200px] mx-auto max-w-xl rounded-md bg-black/60 px-5 py-3 text-center text-[15px] backdrop-blur sm:bottom-40">
            <span className="mr-2 text-lavender">Tur kreator ·</span>
            {tourSay}
          </motion.p>
        )}
      </AnimatePresence>

      {/* tanda pin */}
      {pinMode && <p className="pointer-events-none absolute left-1/2 top-24 -translate-x-1/2 rounded-full bg-accent px-4 py-2 text-sm font-semibold text-white shadow-glow">Ketuk dinding atau benda untuk memasang kritik</p>}

      {/* panel bawah */}
      <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/40 to-transparent p-3 pt-10 sm:p-5">
        <div className="mx-auto flex max-w-5xl flex-col gap-3 lg:flex-row lg:items-end">
          {/* denah mini */}
          <div className="hidden shrink-0 rounded-md bg-black/40 p-2 backdrop-blur lg:block">
            <svg viewBox={FLOORPLAN_VIEWBOX} className="h-[110px] w-[126px]" aria-label="Denah dengan posisimu">
              {manifest.rooms.map((r) => (
                <rect key={r.id} x={r.rect[0]} y={r.rect[1]} width={r.rect[2] - r.rect[0]} height={r.rect[3] - r.rect[1]} fill={room === r.id ? "rgba(201,184,255,0.55)" : "rgba(255,255,255,0.14)"} stroke="rgba(255,255,255,0.5)" strokeWidth={0.05} onClick={() => goToRoom(r.id)} className="cursor-pointer" />
              ))}
              <g transform={`translate(${p.x} ${p.z}) rotate(${(-p.yaw * 180) / Math.PI})`}>
                <path d="M0 -0.4 L0.24 0.2 L0 0.07 L-0.24 0.2 Z" fill="#c9b8ff" />
              </g>
            </svg>
          </div>

          <div className="flex-1 space-y-3 rounded-md bg-black/40 p-3 backdrop-blur sm:p-4">
            <div className="flex flex-wrap items-center gap-3" data-jev="dunia-setSun">
              <Sun className={cn("h-5 w-5", sun.elevation > 0 ? "text-[#f2c46d]" : "text-white/40")} />
              <input type="range" min={5} max={19} step={0.25} value={hour} onChange={(e) => setHour(+e.target.value)} aria-label="Jam matahari" className="min-w-[140px] flex-1 accent-[#f2c46d]" />
              <span className="tabular w-14 font-mono text-[14px]">{String(Math.floor(hour)).padStart(2, "0")}.{String(Math.round((hour % 1) * 60)).padStart(2, "0")}</span>
              <select value={month} onChange={(e) => setMonth(+e.target.value)} aria-label="Bulan" className="h-8 rounded-full bg-white/10 px-2 text-[13px] outline-none">
                {["Jan", "Feb", "Mar", "Apr", "Mei", "Jun", "Jul", "Agu", "Sep", "Okt", "Nov", "Des"].map((m, i) => (
                  <option key={m} value={i + 1} className="text-ink">{m}</option>
                ))}
              </select>
              <button type="button" onClick={() => setMore((m) => !m)} aria-expanded={more} className="h-8 rounded-full bg-white/10 px-3 text-[12px] font-semibold sm:hidden">{more ? "Tutup" : "Kontrol"}</button>
              <span className="tabular hidden text-[12px] text-white/55 md:inline">📍 Bandung −6,89° · elevasi {sun.elevation.toFixed(0)}° · azimut {sun.azimuth.toFixed(0)}°</span>
            </div>
            <div className={cn("flex-wrap items-center gap-1.5", more ? "flex" : "hidden sm:flex")}>
              <div className="flex rounded-full bg-white/10 p-1" data-jev="dunia-setMode">
                {([
                  ["jalan", Footprints, "Jalan"],
                  ["dollhouse", Box, "Dollhouse"],
                  ["denah", MapIcon, "Denah"],
                ] as const).map(([m, Icon, label]) => (
                  <button key={m} type="button" onClick={() => setMode(m)} aria-pressed={mode === m} className={cn("inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold", mode === m ? "bg-white text-night" : "text-white/75 hover:text-white")}>
                    <Icon className="h-3.5 w-3.5" /> {label}
                  </button>
                ))}
              </div>
              <button type="button" data-jev="dunia-startTour" onClick={startTour} className={cn("inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold", mode === "tur" ? "bg-lavender text-night" : "bg-white/10 hover:bg-white/20")}>
                <Play className="h-3.5 w-3.5" /> Tur
              </button>
              <label className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white/10 pl-3 pr-1 text-[12px]" data-jev="dunia-setVariant">
                Lantai
                <select value={floor} onChange={(e) => setFloor(e.target.value)} className="h-8 rounded-full bg-transparent px-1 font-semibold outline-none">
                  {manifest.variants[0].options.map((o) => <option key={o} className="text-ink">{o}</option>)}
                </select>
              </label>
              <label className="inline-flex h-10 items-center gap-1.5 rounded-full bg-white/10 pl-3 pr-1 text-[12px]">
                Dinding
                <select value={wall} onChange={(e) => setWall(e.target.value)} className="h-8 rounded-full bg-transparent px-1 font-semibold outline-none">
                  {manifest.variants[1].options.map((o) => <option key={o} className="text-ink">{o}</option>)}
                </select>
              </label>
              <button type="button" data-jev="dunia-showHotspots" onClick={() => setShowHotspots((s) => !s)} aria-pressed={showHotspots} className={cn("inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold", showHotspots ? "bg-white/20" : "bg-white/5 text-white/60")}>
                <MapPin className="h-3.5 w-3.5" /> Catatan arsitek
              </button>
              <button type="button" onClick={() => setPinMode((v) => !v)} aria-pressed={pinMode} className={cn("inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold", pinMode ? "bg-accent text-white" : "bg-white/10 hover:bg-white/20")}>
                <MessageSquarePlus className="h-3.5 w-3.5" /> Pin kritik
              </button>
            </div>
            <div className="flex gap-1.5 overflow-x-auto no-scrollbar" data-jev="dunia-goToRoom">
              {manifest.rooms.map((r) => (
                <button key={r.id} type="button" onClick={() => goToRoom(r.id)} className={cn("h-8 shrink-0 rounded-full border px-3 text-[12px] font-semibold", room === r.id ? "border-lavender bg-lavender/20 text-white" : "border-white/15 text-white/70 hover:text-white")}>
                  {r.label}
                </button>
              ))}
            </div>
          </div>
        </div>
        <p className="mx-auto mt-2 hidden max-w-5xl text-center text-[11px] text-white/45 sm:block">WASD/panah untuk berjalan · seret untuk melihat · ketuk lantai untuk berjalan ke sana · coba bilang ke Zavai: &ldquo;bawa aku ke dapur, jam 5 sore&rdquo;</p>
      </div>

      {/* draf pin */}
      <AnimatePresence>
        {draftPin && (
          <motion.form
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            onSubmit={(e) => {
              e.preventDefault();
              const body = new FormData(e.currentTarget).get("body") as string;
              if (!body?.trim()) return;
              run({ type: "komentar", karyaId: "w-rumah-dago", to: "Nadia", body }, () => {
                setPins((ps) => [...ps, { id: `p${ps.length + 1}`, author: myHandle(), position: draftPin, body, when: "baru saja" }]);
                setDraftPin(null);
              });
            }}
            className="absolute left-1/2 top-1/2 w-[min(92vw,380px)] -translate-x-1/2 -translate-y-1/2 rounded-md bg-white p-4 text-night shadow-2xl"
          >
            <p className="font-semibold">Kritik di titik ini</p>
            <p className="text-[12px] text-muted">Tersimpan dengan posisi + sudut kamera. Nadia akan dibawa tepat ke sini.</p>
            <textarea name="body" autoFocus rows={3} placeholder="Mis. ambang jendela ini bisa diturunkan…" className="mt-3 w-full resize-none rounded-xl border border-line p-3 text-[14px] outline-none focus:border-accent" />
            <div className="mt-3 flex justify-end gap-2">
              <button type="button" onClick={() => setDraftPin(null)} className="h-9 rounded-full px-3 text-sm font-semibold text-muted">Batal</button>
              <button type="submit" className="h-9 rounded-full bg-accent px-4 text-sm font-semibold text-white">Pasang</button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* laporan kesehatan */}
      <AnimatePresence>
        {health && (
          <motion.div initial={{ opacity: 0, x: 30 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 30 }} className="absolute right-4 top-20 w-[min(92vw,360px)] rounded-md bg-[#12131a]/90 p-5 shadow-2xl backdrop-blur">
            <div className="flex items-center justify-between">
              <p className="font-semibold">Laporan pipeline import</p>
              <button type="button" onClick={() => setHealth(false)} aria-label="Tutup"><X className="h-4 w-4" /></button>
            </div>
            <ul className="mt-3 space-y-1.5 font-mono text-[12px]">
              {manifest.health.map((h) => (
                <li key={h.text} className="flex gap-2"><span className={h.ok ? "text-[#5fd3a2]" : "text-[#f2c46d]"}>{h.ok ? "✓" : "⚠"}</span><span className="text-white/80">{h.text}</span></li>
              ))}
            </ul>
            <div className="mt-4 flex items-center gap-3">
              <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-[#5fd3a2]" style={{ width: "86%" }} /></div>
              <span className="tabular text-[13px] font-semibold">Siap-HP 86/100</span>
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-white/50">Di produksi: FBX/IFC → Blender headless → glTF-Transform + meshopt → navmesh Recast. Model ini: glTF asli, dikompres, ruangannya diukur dari denah.</p>
            <p className="mt-2 text-[11px] text-white/50">Tier grafis terdeteksi: <b className="text-white">{quality}</b></p>
          </motion.div>
        )}
      </AnimatePresence>

      {!entered && (
        <div className="pointer-events-none absolute inset-x-0 top-1/3 text-center">
          <p className="font-display text-4xl drop-shadow-lg">{manifest.title}</p>
          <p className="mt-2 text-white/70">oleh {findCreator(manifest.author)?.name}</p>
        </div>
      )}
    </div>
  );
}
