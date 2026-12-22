"use client";

import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode, type Ref } from "react";
import * as THREE from "three";
import { Ambient, Dust, glowTexture, PlanetBody, Sky, type Sys } from "@/features/galaksi/parts";
import { loadTheme, themePreview } from "@/features/galaksi/themes";
import type { GalaxyTheme } from "@/features/galaksi/themes/types";
import { LENGKUNG, sinyalAktif, titikDunia, urutRasi, warnaAcak } from "@/lib/langit/aturan";
import { bentukDari } from "@/lib/langit/bentuk";
import type { Langit } from "@/lib/langit/types";
import { EMAS, warnaRasa } from "@/lib/langit/warna";
import { useBuang } from "@/features/three/material";
import { clamp, hashString, rng } from "@/lib/utils";
import { auroraFrag, auroraVert, bintangFrag, bintangVert, pitaFrag, pitaVert } from "./shader";

/**
 * Langit komunitas dalam 3D. Semua bintang satu objek titik, semua garis satu
 * mesh pita, jadi ratusan bintang tetap dua kali gambar. Kamera menghadap
 * lurus ke langit: geser dan zoom seperti peta, dengan paralaks halus.
 */

/** satuan langit (−1000..1000) → satuan dunia */
const W = 0.1;
const FOV = 45;
const TAN = Math.tan((FOV * Math.PI) / 360);
const DEKAT = 34;
const JAUH = 470;

export type Sasaran = { jenis: "bintang"; id: string } | { jenis: "rasi"; id: string; berikut: boolean } | { jenis: "planet" };

export interface Kendali {
  terbang: (x: number, y: number, jarak?: number) => void;
  zoom: (faktor: number) => void;
  utuh: () => void;
}

export interface Label {
  id: string;
  x: number;
  y: number;
  /** besar = menang saat berebut tempat */
  bobot: number;
  /** geseran layar dari titiknya */
  dy?: number;
  /** hanya tampil bila jarak kamera di bawah ini */
  dekat?: number;
  isi: ReactNode;
}

interface Titik {
  id: string;
  x: number;
  y: number;
  z: number;
  warna: string;
  ukuran: number;
  jenis: number;
  sinar: number;
  /** ms */
  dibuat: number;
  sasaran: Sasaran;
}

interface Kamera {
  x: number;
  y: number;
  d: number;
  tx: number;
  ty: number;
  td: number;
  mx: number;
  my: number;
  lebar: number;
  tinggi: number;
}

const jarakUtuh = (w: number, h: number) => clamp(Math.max(88 / TAN, 82 / (TAN * (w / Math.max(1, h)))), DEKAT, JAUH);

export function susunTitik(l: Langit, now: number): Titik[] {
  const out: Titik[] = l.bintang.map((b) => ({
    id: b.id,
    x: b.x * W,
    y: -b.y * W,
    z: ((hashString(b.id) % 100) / 100 - 0.5) * 11,
    warna: b.sematan ? EMAS : warnaRasa(b.warna),
    ukuran: 9 + Math.min(13, Math.sqrt(b.sinar) * 2.5) + (b.jenis === "karya" ? 3 : 0) + (sinyalAktif(b, now) ? 9 : 0),
    jenis: b.sematan ? 6 : sinyalAktif(b, now) ? 2 : b.karya ? 1 : 0,
    sinar: b.sinar,
    dibuat: Date.parse(b.dibuat),
    sasaran: { jenis: "bintang", id: b.id },
  }));
  urutRasi(l.rasi).forEach((r, i) => {
    titikDunia(r, i).forEach((p, j) => {
      const t = r.titik[j];
      const berikut = !r.selesai && j === r.titik.length;
      out.push({ id: `${r.id}:${j}:${t ? 1 : berikut ? 2 : 0}`, x: p.x * W, y: -p.y * W, z: 0, warna: t ? warnaRasa(warnaAcak(t.handle)) : "#ffffff", ukuran: t ? 12 : berikut ? 15 : 8, jenis: t ? 3 : berikut ? 5 : 4, sinar: 0, dibuat: t ? Date.parse(t.dibuat) : Date.parse(r.dibuat), sasaran: { jenis: "rasi", id: r.id, berikut } });
    });
  });
  return out;
}

function Bintang({ titik, gerak }: { titik: Titik[]; gerak: boolean }) {
  const { gl, size } = useThree();
  const riwayat = useRef(new Map<string, { lahir: number; kilat: number; sinar: number }>());
  const geo = useMemo(() => new THREE.BufferGeometry(), []);
  const mat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: bintangVert, fragmentShader: bintangFrag, uniforms: { uTime: { value: 0 }, uPx: { value: 1 }, uGerak: { value: 1 } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }), []);
  useBuang(mat);
  const jam = useThree((s) => s.clock);

  useEffect(() => {
    const n = titik.length;
    const [pos, warna, ukuran, jenis, lahir, kilat, fase] = [3, 3, 1, 1, 1, 1, 1].map((k) => new Float32Array(n * k));
    const c = new THREE.Color();
    const kini = jam.elapsedTime;
    const lama = riwayat.current;
    const baru: typeof lama = new Map();
    const pertama = lama.size === 0;
    // Pertama kali dibuka: bintang menyala berurutan dari yang tertua.
    const urut = pertama ? new Map([...titik].sort((a, b) => a.dibuat - b.dibuat).map((t, i) => [t.id, i / Math.max(1, n)])) : null;
    titik.forEach((t, i) => {
      const e = lama.get(t.id) ?? { lahir: gerak ? kini + (urut ? 0.15 + (urut.get(t.id) ?? 0) * 1.7 : 0) : -10, kilat: -100, sinar: t.sinar };
      if (t.sinar > e.sinar) e.kilat = kini;
      e.sinar = t.sinar;
      baru.set(t.id, e);
      pos.set([t.x, t.y, t.z], i * 3);
      c.set(t.warna);
      warna.set([c.r, c.g, c.b], i * 3);
      ukuran[i] = t.ukuran;
      jenis[i] = t.jenis;
      lahir[i] = e.lahir;
      kilat[i] = e.kilat;
      fase[i] = (hashString(t.id) % 1000) / 100;
    });
    riwayat.current = baru;
    const set = (nama: string, a: Float32Array, k: number) => geo.setAttribute(nama, new THREE.BufferAttribute(a, k));
    set("position", pos, 3);
    set("aWarna", warna, 3);
    set("aUkuran", ukuran, 1);
    set("aJenis", jenis, 1);
    set("aLahir", lahir, 1);
    set("aKilat", kilat, 1);
    set("aFase", fase, 1);
    geo.setDrawRange(0, n);
  }, [titik, geo, jam, gerak]);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame((s) => {
    mat.uniforms.uTime.value = s.clock.elapsedTime;
    mat.uniforms.uPx.value = (size.height * gl.getPixelRatio()) / (2 * TAN);
    mat.uniforms.uGerak.value = gerak ? 1 : 0;
  });
  return (
    <points geometry={geo} raycast={() => null} frustumCulled={false} renderOrder={4}>
      <primitive object={mat} attach="material" />
    </points>
  );
}

interface Ruas {
  a: [number, number];
  b: [number, number];
  gaya: 0 | 1 | 2;
  warna: string;
  tebal: number;
}

function Pita({ ruas, gerak }: { ruas: Ruas[]; gerak: boolean }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: pitaVert, fragmentShader: pitaFrag, uniforms: { uTime: { value: 0 }, uGerak: { value: 1 } }, side: THREE.DoubleSide, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }), []);
  useBuang(mat);
  const geo = useMemo(() => {
    const n = ruas.length;
    const pos = new Float32Array(n * 12);
    const sisi = new Float32Array(n * 4);
    const u = new Float32Array(n * 4);
    const panjang = new Float32Array(n * 4);
    const gaya = new Float32Array(n * 4);
    const warna = new Float32Array(n * 12);
    const idx: number[] = [];
    const c = new THREE.Color();
    ruas.forEach((r, i) => {
      const [ax, ay] = r.a;
      const [bx, by] = r.b;
      const p = Math.hypot(bx - ax, by - ay) || 1;
      const nx = (-(by - ay) / p) * r.tebal;
      const ny = ((bx - ax) / p) * r.tebal;
      c.set(r.warna);
      [
        [ax + nx, ay + ny, 1, 0],
        [ax - nx, ay - ny, -1, 0],
        [bx + nx, by + ny, 1, 1],
        [bx - nx, by - ny, -1, 1],
      ].forEach(([x, y, s, v], j) => {
        pos.set([x, y, 0], (i * 4 + j) * 3);
        warna.set([c.r, c.g, c.b], (i * 4 + j) * 3);
        sisi[i * 4 + j] = s;
        u[i * 4 + j] = v;
        panjang[i * 4 + j] = p;
        gaya[i * 4 + j] = r.gaya;
      });
      const o = i * 4;
      idx.push(o, o + 1, o + 2, o + 2, o + 1, o + 3);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSisi", new THREE.BufferAttribute(sisi, 1));
    g.setAttribute("aU", new THREE.BufferAttribute(u, 1));
    g.setAttribute("aPanjang", new THREE.BufferAttribute(panjang, 1));
    g.setAttribute("aGaya", new THREE.BufferAttribute(gaya, 1));
    g.setAttribute("aWarna", new THREE.BufferAttribute(warna, 3));
    g.setIndex(idx);
    return g;
  }, [ruas]);
  useEffect(() => () => geo.dispose(), [geo]);
  useFrame((s) => {
    mat.uniforms.uTime.value = s.clock.elapsedTime;
    mat.uniforms.uGerak.value = gerak ? 1 : 0;
  });
  if (!ruas.length) return null;
  return (
    <mesh geometry={geo} raycast={() => null} frustumCulled={false} renderOrder={3}>
      <primitive object={mat} attach="material" />
    </mesh>
  );
}

/** Kabut nebula: pendar lebar di pusat dan sepanjang lengan; ikut terang saat komunitasnya ramai. */
function Kabut({ tema, maju }: { tema: GalaxyTheme; maju: number }) {
  const tex = useMemo(() => glowTexture(), []);
  const awan = useMemo(() => {
    const r = rng(41);
    return Array.from({ length: 12 }, (_, i) => {
      const jauh = 18 + i * 7.2;
      const a = (i % 2) * Math.PI + jauh * (LENGKUNG / W) + (r() - 0.5) * 0.5;
      return { p: [Math.cos(a) * jauh, -Math.sin(a) * jauh, -14 - r() * 8] as [number, number, number], s: 46 + r() * 44, w: tema.dust.colors[i % tema.dust.colors.length], a: 0.05 + r() * 0.05 };
    });
  }, [tema]);
  const k = 0.75 + Math.min(1, maju) * 0.6;
  return (
    <group>
      {[{ p: [0, 0, -18] as [number, number, number], s: 190, w: tema.core.outer, a: 0.17 }, ...awan].map((n, i) => (
        <sprite key={i} position={n.p} scale={n.s} raycast={() => null} renderOrder={0}>
          <spriteMaterial map={tex} color={n.w} transparent opacity={n.a * k} blending={THREE.AdditiveBlending} depthTest={false} depthWrite={false} fog={false} />
        </sprite>
      ))}
    </group>
  );
}

function Aurora({ kuat, warna }: { kuat: number; warna: [string, string] }) {
  const mat = useMemo(() => new THREE.ShaderMaterial({ vertexShader: auroraVert, fragmentShader: auroraFrag, uniforms: { uTime: { value: 0 }, uKuat: { value: 0 }, uA: { value: new THREE.Color(warna[0]) }, uB: { value: new THREE.Color(warna[1]) } }, transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending }), [warna]);
  useBuang(mat);
  useFrame((s, dt) => {
    mat.uniforms.uTime.value = s.clock.elapsedTime;
    mat.uniforms.uKuat.value += (kuat - mat.uniforms.uKuat.value) * Math.min(1, dt * 0.8);
  });
  return (
    <mesh position={[0, 30, -70]} raycast={() => null} renderOrder={1}>
      <planeGeometry args={[520, 260]} />
      <primitive object={mat} attach="material" />
    </mesh>
  );
}

/** Kamera halus + penempatan label DOM + lingkar pilihan. Semua per frame, tanpa render ulang React. */
function Mesin({ kam, label, el, pilih, gerak }: { kam: React.RefObject<Kamera>; label: Label[]; el: React.RefObject<Map<string, HTMLElement>>; pilih: string | null; gerak: boolean }) {
  const { camera, size } = useThree();
  const v = useMemo(() => new THREE.Vector3(), []);
  const hitung = useRef(0);
  const tampil = useRef(new Set<string>());
  useFrame((_, dt) => {
    const k = kam.current;
    k.lebar = size.width;
    k.tinggi = size.height;
    const e = gerak ? 1 - Math.exp(-dt * 5.5) : 1;
    k.x += (k.tx - k.x) * e;
    k.y += (k.ty - k.y) * e;
    k.d += (k.td - k.d) * e;
    const px = gerak ? k.mx * k.d * 0.03 : 0;
    const py = gerak ? k.my * k.d * 0.03 : 0;
    camera.position.set(k.x + px, k.y + py, k.d);
    camera.lookAt(k.x, k.y, 0);
    camera.updateMatrixWorld();

    // Benturan label dihitung tiap beberapa frame; posisinya tiap frame.
    const ukur = hitung.current++ % 8 === 0;
    const kotak: [number, number, number, number][] = [];
    if (ukur) tampil.current.clear();
    for (const a of label) {
      const n = el.current.get(a.id);
      if (!n) continue;
      v.set(a.x * W, -a.y * W, 0).project(camera);
      const x = (v.x * 0.5 + 0.5) * size.width;
      const y = (-v.y * 0.5 + 0.5) * size.height + (a.dy ?? 0) * clamp(150 / k.d, 0.75, 2.4);
      if (ukur) {
        const w = n.offsetWidth / 2 + 5;
        const h = n.offsetHeight / 2 + 4;
        const luar = x < -w || y < -h || x > size.width + w || y > size.height + h;
        const boleh = !luar && (a.dekat === undefined || k.d < a.dekat || a.id === pilih) && !kotak.some(([kx, ky, kw, kh]) => Math.abs(kx - x) < kw + w && Math.abs(ky - y) < kh + h);
        if (boleh) {
          kotak.push([x, y, w, h]);
          tampil.current.add(a.id);
        }
      }
      const ya = tampil.current.has(a.id);
      n.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) translate(-50%, -50%)`;
      n.style.opacity = ya ? "1" : "0";
      n.style.visibility = ya ? "visible" : "hidden";
    }
  });
  return null;
}

/** Lingkar tipis di bintang yang dipilih atau disorot, dan calon bintang saat menanam. */
function Penanda({ x, y, warna, calon }: { x: number; y: number; warna: string; calon?: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((s) => {
    if (!ref.current) return;
    const d = s.camera.position.z;
    ref.current.scale.setScalar(clamp(d * 0.018, 0.9, 4.5) * (1 + (calon ? Math.sin(s.clock.elapsedTime * 3.2) * 0.12 : 0)));
    ref.current.rotation.z = s.clock.elapsedTime * 0.35;
  });
  return (
    <group ref={ref} position={[x * W, -y * W, 0.2]}>
      <mesh renderOrder={6} raycast={() => null}>
        <ringGeometry args={[1.15, 1.27, 48, 1, 0, Math.PI * 1.6]} />
        <meshBasicMaterial color={warna} transparent opacity={0.95} depthTest={false} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>
      {calon && (
        <mesh renderOrder={6} raycast={() => null}>
          <circleGeometry args={[0.34, 24]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.95} depthTest={false} depthWrite={false} />
        </mesh>
      )}
    </group>
  );
}

export interface PropsKanvas {
  langit: Langit;
  now: number;
  label: Label[];
  /** id bintang yang kartunya terbuka */
  pilih: string | null;
  /** handle yang jejak bintangnya disambung garis */
  jejak: string | null;
  calon: { x: number; y: number; warna: string } | null;
  menanam: boolean;
  gerak: boolean;
  kendali: Ref<Kendali>;
  onSasaran: (s: Sasaran) => void;
  onLangit: (x: number, y: number) => void;
  onSorot: (id: string | null) => void;
}

export function Kanvas3D({ langit, now, label, pilih, jejak, calon, menanam, gerak, kendali, onSasaran, onLangit, onSorot }: PropsKanvas) {
  const [tema, setTema] = useState<GalaxyTheme | null>(null);
  const wadah = useRef<HTMLDivElement>(null);
  const el = useRef(new Map<string, HTMLElement>());
  const kam = useRef<Kamera>({ x: 0, y: 0, d: 300, tx: 0, ty: 0, td: 300, mx: 0, my: 0, lebar: 1, tinggi: 1 });
  const [sorot, setSorot] = useState<string | null>(null);

  useEffect(() => {
    let batal = false;
    void loadTheme(langit.tema).then((t) => {
      // Debu mengikuti dua lengan yang sama dengan letak bintang, apa pun suasananya.
      if (!batal) setTema({ ...t, dust: { ...t.dust, arms: 2, twist: LENGKUNG / W, thickness: 3 } });
    });
    return () => {
      batal = true;
    };
  }, [langit.tema]);

  const titik = useMemo(() => susunTitik(langit, now), [langit, now]);
  const ruas = useMemo(() => {
    const out: Ruas[] = [];
    urutRasi(langit.rasi).forEach((r, i) => {
      const t = titikDunia(r, i);
      for (const [a, b] of bentukDari(r.bentuk).garis) {
        const nyala = a < r.titik.length && b < r.titik.length;
        out.push({ a: [t[a].x * W, -t[a].y * W], b: [t[b].x * W, -t[b].y * W], gaya: nyala ? 1 : 0, warna: nyala ? warnaRasa(warnaAcak(r.id)) : "#cfd6ff", tebal: nyala ? 1.15 : 0.75 });
      }
    });
    if (jejak) {
      const milik = langit.bintang.filter((b) => b.handle === jejak).sort((a, b) => Date.parse(a.dibuat) - Date.parse(b.dibuat));
      for (let i = 1; i < milik.length; i++) out.push({ a: [milik[i - 1].x * W, -milik[i - 1].y * W], b: [milik[i].x * W, -milik[i].y * W], gaya: 2, warna: warnaRasa(milik[i].warna), tebal: 0.8 });
    }
    return out;
  }, [langit, jejak]);

  const sys = useMemo<Sys>(
    // posisi nyaris nol: arahnya menentukan datangnya cahaya (kiri atas depan)
    () => ({ p: { id: langit.ruang, galaxy: langit.tema, ruang: langit.ruang, ruangName: langit.ruangNama, name: langit.nama, line: langit.kalimat, look: langit.look, slot: 0, status: "live", members: langit.anggota, asteroids: 0, showcase: [] }, pos: [0.0006, -0.0006, -0.0009], radius: 10.5, seed: hashString(langit.ruang) }),
    [langit.ruang, langit.tema, langit.ruangNama, langit.nama, langit.kalimat, langit.look, langit.anggota],
  );
  const pratinjau = themePreview(langit.tema);
  const warnaAurora = useMemo<[string, string]>(() => [pratinjau.accent, pratinjau.glow], [pratinjau]);
  const maju = langit.pekan.cahaya / langit.pekan.target;

  // ── kendali peta ───────────────────────────────────────────────────

  const batasi = () => {
    const k = kam.current;
    k.td = clamp(k.td, DEKAT, JAUH);
    k.tx = clamp(k.tx, -105, 105);
    k.ty = clamp(k.ty, -105, 105);
  };
  const keDunia = (px: number, py: number, d = kam.current.d): [number, number] => {
    const k = kam.current;
    const s = (2 * TAN * d) / k.tinggi;
    return [k.x + (px - k.lebar / 2) * s, k.y - (py - k.tinggi / 2) * s];
  };
  const zoomDi = (px: number, py: number, f: number) => {
    const k = kam.current;
    const [wx, wy] = keDunia(px, py, k.td);
    const lama = k.td;
    k.td = clamp(k.td * f, DEKAT, JAUH);
    const r = k.td / lama;
    // titik di bawah kursor tetap di tempatnya
    k.tx = wx + (k.tx - wx) * r;
    k.ty = wy + (k.ty - wy) * r;
    batasi();
  };
  useImperativeHandle(kendali, () => ({
    terbang: (x, y, jarak) => {
      const k = kam.current;
      k.tx = x * W;
      k.ty = -y * W;
      if (jarak) k.td = jarak;
      batasi();
    },
    zoom: (f) => zoomDi(kam.current.lebar / 2, kam.current.tinggi / 2, f),
    utuh: () => {
      const k = kam.current;
      k.tx = k.ty = 0;
      k.td = jarakUtuh(k.lebar, k.tinggi);
    },
  }));

  useEffect(() => {
    const w = wadah.current;
    if (!w) return;
    const k = kam.current;
    const { width, height } = w.getBoundingClientRect();
    const penuh = jarakUtuh(width, height);
    k.td = penuh;
    k.d = gerak ? penuh * 1.28 : penuh;
    const roda = (e: WheelEvent) => {
      e.preventDefault();
      const b = w.getBoundingClientRect();
      zoomDi(e.clientX - b.left, e.clientY - b.top, Math.exp(clamp(e.deltaY, -120, 120) * (e.ctrlKey ? 0.008 : 0.0022)));
    };
    w.addEventListener("wheel", roda, { passive: false });
    return () => w.removeEventListener("wheel", roda);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cari = (px: number, py: number): Titik | "planet" | null => {
    const k = kam.current;
    const s = k.tinggi / (2 * TAN * k.d);
    let dapat: Titik | null = null;
    let dekat = Infinity;
    for (const t of titik) {
      const p = k.d / Math.max(1, k.d - t.z);
      const dx = k.lebar / 2 + (t.x - k.x) * s * p - px;
      const dy = k.tinggi / 2 - (t.y - k.y) * s * p - py;
      const r = clamp(t.ukuran * s * 0.22, 15, 34);
      const j = Math.hypot(dx, dy);
      if (j < r && j < dekat) [dapat, dekat] = [t, j];
    }
    if (dapat) return dapat;
    const [wx, wy] = keDunia(px, py);
    return Math.hypot(wx, wy) < 11.5 ? "planet" : null;
  };

  const jari = useRef(new Map<number, { x: number; y: number }>());
  const seret = useRef<{ jauh: number; cubit: number } | null>(null);
  const lokal = (e: React.PointerEvent) => {
    const b = wadah.current!.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  };
  const tandai = (t: Titik | "planet" | null) => {
    const id = t && t !== "planet" && t.sasaran.jenis === "bintang" ? t.id : null;
    if (id !== sorot) {
      setSorot(id);
      onSorot(id);
    }
    if (wadah.current) wadah.current.style.cursor = menanam ? "crosshair" : t ? "pointer" : "grab";
  };

  const disorot = sorot ? langit.bintang.find((b) => b.id === sorot) : undefined;
  const dipilih = pilih ? langit.bintang.find((b) => b.id === pilih) : undefined;

  return (
    <div
      ref={wadah}
      className="absolute inset-0 touch-none select-none overflow-hidden"
      style={{ background: tema?.background ?? "#05040c", cursor: menanam ? "crosshair" : "grab" }}
      onPointerDown={(e) => {
        const p = lokal(e);
        jari.current.set(e.pointerId, p);
        e.currentTarget.setPointerCapture(e.pointerId);
        const [a, b] = [...jari.current.values()];
        seret.current = { jauh: b ? 99 : 0, cubit: b ? Math.hypot(a.x - b.x, a.y - b.y) : 0 };
      }}
      onPointerMove={(e) => {
        const p = lokal(e);
        const k = kam.current;
        if (e.pointerType === "mouse") {
          k.mx = (p.x / k.lebar) * 2 - 1;
          k.my = 1 - (p.y / k.tinggi) * 2;
        }
        const asal = jari.current.get(e.pointerId);
        if (!asal || !seret.current) {
          if (e.pointerType === "mouse") tandai(menanam ? null : cari(p.x, p.y));
          return;
        }
        jari.current.set(e.pointerId, p);
        if (jari.current.size >= 2) {
          const [a, b] = [...jari.current.values()];
          const c = Math.hypot(a.x - b.x, a.y - b.y);
          if (seret.current.cubit) zoomDi((a.x + b.x) / 2, (a.y + b.y) / 2, seret.current.cubit / Math.max(1, c));
          seret.current.cubit = c;
          return;
        }
        seret.current.jauh += Math.hypot(p.x - asal.x, p.y - asal.y);
        if (seret.current.jauh < 6) return;
        const s = (2 * TAN * k.d) / k.tinggi;
        k.tx -= (p.x - asal.x) * s;
        k.ty += (p.y - asal.y) * s;
        batasi();
        // selama diseret, langit menempel di jari
        k.x = k.tx;
        k.y = k.ty;
        e.currentTarget.style.cursor = "grabbing";
      }}
      onPointerUp={(e) => {
        const p = lokal(e);
        const ketuk = jari.current.size === 1 && (seret.current?.jauh ?? 99) < 6;
        jari.current.delete(e.pointerId);
        if (!jari.current.size) seret.current = null;
        e.currentTarget.style.cursor = menanam ? "crosshair" : "grab";
        if (!ketuk) return;
        const t = menanam ? null : cari(p.x, p.y);
        if (t === "planet") return onSasaran({ jenis: "planet" });
        if (t) return onSasaran(t.sasaran);
        const [x, y] = keDunia(p.x, p.y);
        onLangit(Math.round(x / W), Math.round(-y / W));
      }}
      onPointerCancel={(e) => {
        jari.current.delete(e.pointerId);
        seret.current = null;
      }}
      onPointerLeave={() => tandai(null)}
      onDoubleClick={(e) => {
        const b = e.currentTarget.getBoundingClientRect();
        if (!menanam) zoomDi(e.clientX - b.left, e.clientY - b.top, 0.55);
      }}
    >
      {tema && (
        <Canvas camera={{ fov: FOV, near: 1, far: 2000, position: [0, 0, 300] }} dpr={[1, 1.75]} gl={{ antialias: false, powerPreference: "high-performance" }} style={{ pointerEvents: "none" }} aria-hidden>
          <Sky theme={tema} />
          <Aurora kuat={clamp((maju - 0.15) / 0.85, 0, 1)} warna={warnaAurora} />
          <group rotation={[Math.PI / 2, 0, 0]} position={[0, 0, -8]}>
            <Dust theme={tema} extent={105} />
          </group>
          <group position={[0, 0, -25]}>
            <Ambient theme={tema} extent={110} />
          </group>
          <Pita ruas={ruas} gerak={gerak} />
          <Kabut tema={tema} maju={maju} />
          {/* sedikit condong ke depan supaya cincinnya terbaca dari kamera yang menghadap lurus */}
          <group rotation={[0.55, 0, 0.12]}>
            <PlanetBody sys={sys} active={false} onSelect={() => {}} />
          </group>
          <Bintang titik={titik} gerak={gerak} />
          {disorot && !dipilih && <Penanda x={disorot.x} y={disorot.y} warna={warnaRasa(disorot.warna)} />}
          {dipilih && <Penanda x={dipilih.x} y={dipilih.y} warna="#ffffff" />}
          {calon && <Penanda x={calon.x} y={calon.y} warna={calon.warna} calon />}
          <Mesin kam={kam} label={label} el={el} pilih={sorot ?? pilih} gerak={gerak} />
        </Canvas>
      )}
      <div className="pointer-events-none absolute inset-0 isolate overflow-hidden">
        {label.map((a) => (
          <div
            key={a.id}
            ref={(n) => {
              if (n) el.current.set(a.id, n);
              else el.current.delete(a.id);
            }}
            className="absolute left-0 top-0 transition-opacity duration-200 will-change-transform"
            style={{ visibility: "hidden", opacity: 0 }}
            // tombol di label tidak ikut memulai seretan peta
            onPointerDown={(e) => e.stopPropagation()}
          >
            {a.isi}
          </div>
        ))}
      </div>
    </div>
  );
}

/** biji letak saran: tetap untuk satu orang di satu hari, supaya tidak melompat saat dirender ulang */
export const bijiLetak = (handle: string, hari: string) => Math.floor(rng(hashString(`${handle}/${hari}`))() * 1e9);
