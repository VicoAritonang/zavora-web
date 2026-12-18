"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Canvas } from "@react-three/fiber";
import { OrbitControls } from "@react-three/drei";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { ArrowLeft, Orbit as OrbitIcon, Settings2, Users, X } from "lucide-react";
import { KaryaArt } from "@/components/art/KaryaArt";
import { Avatar } from "@/components/ui/primitives";
import { PlanetPreview } from "@/features/planet/PlanetPreview";
import { useDemoPlanets, usePlanetsView } from "@/features/planet/store";
import { useJev } from "@/features/jev/store";
import { AnchorLabel, AnchorLayer, AnchorProjector, useAnchorRefs, type Anchor } from "@/features/three/ScreenAnchors";
import { CRAFT_LABEL } from "@/lib/core/labels";
import { DEMO_HANDLE, findCreator } from "@/lib/data/creators";
import { getKarya } from "@/lib/data/karya";
import { registerCreator, registerKarya } from "@/lib/data/registry";
import { beltOrbits, firstFreeSlot, moonOrbits, planetRadius, seedOf, slotPosition, systemRadius } from "@/lib/galaksi/layout";
import type { Asteroid, AsteroidData, GalaxyData } from "@/lib/galaksi/types";
import { useSession } from "@/lib/stores/session";
import { usePlayer } from "@/lib/stores/player";
import { cn, rng } from "@/lib/utils";
import { Ambient, Belt, Core, Dust, EmptySlot, FlyTo, Moons, OrbitDriver, PlanetBody, Sky, type Goal, type Moon, type OrbitImpl, type Rock, type Sys } from "./parts";
import { loadTheme } from "./themes";
import type { GalaxyTheme } from "./themes/types";

/**
 * Satu galaksi. Mesinnya sama untuk semua galaksi, tetapi setiap galaksi
 * punya rute, Canvas, modul tema, dan data sendiri. Asteroid tiap planet
 * baru dimuat saat planet itu didekati (`/api/v1/galaksi/<slug>/planet/<id>`).
 */

const PLACEHOLDER_ROCKS = 42;

function Loading({ label = "Menyalakan galaksi…" }: { label?: string }) {
  return <div className="fixed inset-0 z-[55] flex items-center justify-center bg-[#04020a] text-sm text-white/50">{label}</div>;
}

export function GalaxyScene({ data }: { data: GalaxyData }) {
  const [theme, setTheme] = useState<GalaxyTheme | null>(null);
  useEffect(() => {
    let on = true;
    loadTheme(data.galaxy.theme).then((t) => on && setTheme(t));
    return () => {
      on = false;
    };
  }, [data.galaxy.theme]);
  if (!theme) return <Loading />;
  return <Scene data={data} theme={theme} />;
}

type Loaded = Record<string, AsteroidData | "loading" | "error">;

function Scene({ data, theme }: { data: GalaxyData; theme: GalaxyTheme }) {
  const { galaxy } = data;
  const sp = useSearchParams();
  const planets = usePlanetsView(data.planets, galaxy.slug, galaxy.maxPlanets);
  const demoMode = useSession((s) => s.mode !== "live");
  const me = useSession((s) => s.user?.handle ?? null);
  const joined = useSession((s) => s.joinedRooms);
  const hidden = useDemoPlanets((s) => s.hidden);
  const play = usePlayer((s) => s.play);
  const jevTarget = useJev((s) => s.galaxyTarget);
  const controls = useRef<OrbitImpl>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const [selKarya, setSelKarya] = useState<string | null>(null);
  const [selRock, setSelRock] = useState<string | null>(null);
  const [goal, setGoal] = useState<Goal | null>(null);
  const [loaded, setLoaded] = useState<Loaded>({});
  const n = useRef(0);

  const systems = useMemo<Sys[]>(() => planets.map((p) => ({ p, pos: slotPosition(p.slot), radius: planetRadius(p.members), seed: seedOf(p.id) })), [planets]);
  const extent = useMemo(() => Math.max(40, ...systems.map((s) => Math.hypot(s.pos[0], s.pos[2]) + systemRadius(s.radius))), [systems]);
  const homeDist = Math.min(300, Math.max(95, extent * 2.1));
  const home = useMemo(() => new THREE.Vector3(0, 0, 0), []);
  const freeSlots = useMemo(() => {
    const taken = planets.map((p) => p.slot);
    const out: number[] = [];
    for (let i = 0; i < 2 && planets.length + i < galaxy.maxPlanets; i++) out.push(firstFreeSlot([...taken, ...out], galaxy.maxPlanets));
    return out.filter((s) => s >= 0);
  }, [planets, galaxy.maxPlanets]);

  const moons = useMemo<Moon[]>(
    () =>
      systems.flatMap((sys) => {
        const list = sys.p.showcase.map((id) => getKarya(id)).filter((k) => !!k);
        const orbits = moonOrbits(sys.pos, sys.radius, list.length, sys.seed);
        return list.map((k, i) => {
          const pos = new THREE.Vector3(...sys.pos);
          return { k: k!, sys, o: orbits[i], pos, label: [pos.x, pos.y, pos.z] as [number, number, number] };
        });
      }),
    [systems],
  );

  /** Anggota yang terlihat; di mode demo pilihan akun demo diterapkan di sini. */
  const visibleOf = useCallback(
    (sys: Sys, list: Asteroid[]): Asteroid[] => {
      if (!demoMode || !me) return list;
      const hide = hidden.includes(sys.p.ruang);
      const rest = list.filter((a) => a.handle !== me);
      return !hide && joined.includes(sys.p.ruang) ? [...rest, { handle: me, role: "anggota", karya: [] }] : rest;
    },
    [demoMode, me, hidden, joined],
  );

  const belts = useMemo(
    () =>
      systems.map((sys) => {
        const got = loaded[sys.p.id];
        const real = got && typeof got === "object" ? visibleOf(sys, got.asteroids) : null;
        const count = real ? real.length : Math.min(sys.p.asteroids, PLACEHOLDER_ROCKS);
        const orbits = beltOrbits(sys.pos, sys.radius, count, sys.seed);
        const r = rng(sys.seed + 11);
        const rocks: Rock[] = orbits.map((o, i) => {
          const a = real ? real[i] : null;
          const pos = new THREE.Vector3(...sys.pos);
          return {
            a,
            sys,
            o,
            pos,
            size: a ? 0.24 + Math.min(0.32, a.karya.length * 0.08) + (a.role === "host" ? 0.12 : 0) : 0.14 + r() * 0.14,
            stretch: [0.8 + r() * 0.5, 0.7 + r() * 0.4, 0.8 + r() * 0.5],
            spin: [(r() - 0.5) * 0.6, (r() - 0.5) * 0.6, (r() - 0.5) * 0.6],
            hue: a ? (findCreator(a.handle)?.hue ?? 30) : 30,
            label: [pos.x, pos.y, pos.z],
          };
        });
        return { sys, rocks, real: !!real };
      }),
    [systems, loaded, visibleOf],
  );
  const allRocks = useMemo(() => belts.flatMap((b) => b.rocks), [belts]);

  const loadAsteroids = useCallback(
    (sys: Sys) => {
      if (loaded[sys.p.id]) return;
      setLoaded((l) => ({ ...l, [sys.p.id]: "loading" }));
      fetch(`/api/v1/galaksi/${galaxy.slug}/planet/${sys.p.id}`)
        .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
        .then((d: AsteroidData) => {
          for (const c of d.creators) registerCreator(c);
          registerKarya(d.karya);
          setLoaded((l) => ({ ...l, [sys.p.id]: d }));
        })
        .catch(() => setLoaded((l) => ({ ...l, [sys.p.id]: "error" })));
    },
    [loaded, galaxy.slug],
  );

  const flyHome = () => {
    setFocus(null);
    setSelKarya(null);
    setSelRock(null);
    setGoal({ get: () => home, dist: homeDist, n: ++n.current });
  };
  const flyToPlanet = (sys: Sys) => {
    setFocus(sys.p.id);
    setSelKarya(null);
    setSelRock(null);
    const at = new THREE.Vector3(...sys.pos);
    setGoal({ get: () => at, dist: sys.radius * 7, n: ++n.current });
    loadAsteroids(sys);
  };
  const selectMoon = (m: Moon) => {
    setFocus(m.sys.p.id);
    setSelRock(null);
    setSelKarya(m.k.id);
    setGoal({ get: () => m.pos, dist: 6, n: ++n.current });
    loadAsteroids(m.sys);
    if (m.k.format === "gelombang") play(m.k, 20);
  };
  const selectRock = (r: Rock) => {
    if (!r.a) return;
    setFocus(r.sys.p.id);
    setSelKarya(null);
    setSelRock(r.a.handle);
    setGoal({ get: () => r.pos, dist: 5, n: ++n.current });
  };

  // ?planet=<id> dari halaman Planet komunitas
  useEffect(() => {
    const id = sp.get("planet");
    const sys = id && systems.find((s) => s.p.id === id);
    if (sys) setTimeout(() => flyToPlanet(sys), 700);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!jevTarget) return;
    // Zavai: karya tertentu (bulan atau karya asteroid yang sudah dimuat), selain itu pandangan penuh.
    const m = jevTarget.karyaId ? moons.find((x) => x.k.id === jevTarget.karyaId) : undefined;
    const r = jevTarget.karyaId && !m ? allRocks.find((x) => x.a?.karya.includes(jevTarget.karyaId!)) : undefined;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (m) selectMoon(m);
    else if (r) selectRock(r);
    else flyHome();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [jevTarget?.n]);

  const anchors = useAnchorRefs();
  const focused = focus ? systems.find((s) => s.p.id === focus) : undefined;
  const focusMoons = useMemo(() => (focus ? moons.filter((m) => m.sys.p.id === focus) : []), [moons, focus]);
  const focusRocks = useMemo(() => (focus ? (belts.find((b) => b.sys.p.id === focus)?.rocks.filter((r) => r.a) ?? []).slice(0, 36) : []), [belts, focus]);
  const anchorList = useMemo<Anchor[]>(
    () => [
      ...systems.map((s) => ({
        id: `p-${s.p.id}`,
        position: [s.pos[0], s.pos[1] + s.radius + 2.6, s.pos[2]] as [number, number, number],
        distanceFactor: 40,
        fade: (d: number) => Math.max(0, Math.min(1, (d - s.radius * 2.4) / (s.radius * 1.8))),
      })),
      // Label bulan & asteroid terbaca dari jarak fokus planet (± radius × 7).
      ...focusMoons.map((m) => ({ id: `m-${m.k.id}`, position: m.label, distanceFactor: 16, fade: (d: number) => (selKarya === m.k.id ? 1 : Math.max(0, Math.min(1, (m.sys.radius * 9 - d) / (m.sys.radius * 2)))) })),
      ...focusRocks.map((r) => ({ id: `r-${r.a!.handle}`, position: r.label, distanceFactor: 18, fade: (d: number) => (selRock === r.a!.handle ? 1 : Math.max(0, Math.min(1, (r.sys.radius * 8.5 - d) / (r.sys.radius * 2)))) })),
      ...freeSlots.map((slot) => {
        const p = slotPosition(slot);
        return { id: `e-${slot}`, position: [p[0], p[1] + 4.5, p[2]] as [number, number, number], distanceFactor: 40, fade: (d: number) => Math.max(0, Math.min(0.8, (d - 12) / 30)) };
      }),
    ],
    [systems, focusMoons, focusRocks, freeSlots, selKarya, selRock],
  );

  const karyaSel = selKarya ? getKarya(selKarya) : undefined;
  const rockSel = selRock && focused ? belts.find((b) => b.sys.p.id === focused.p.id)?.rocks.find((r) => r.a?.handle === selRock)?.a : undefined;
  const focusLoad = focused ? loaded[focused.p.id] : undefined;
  const focusTotal = focused && focusLoad && typeof focusLoad === "object" ? visibleOf(focused, focusLoad.asteroids).length : focused?.p.asteroids ?? 0;

  return (
    <div className="fixed inset-0 z-[55] text-paper" style={{ background: theme.background }} data-theme="dark">
      <Canvas dpr={[1, 1.5]} camera={{ position: [0, homeDist * 0.38, homeDist], fov: 50, far: 2400 }} onPointerMissed={() => (setSelKarya(null), setSelRock(null))}>
        <color attach="background" args={[theme.background]} />
        <fog attach="fog" args={[theme.background, theme.fog[0] + extent, theme.fog[1] + extent * 1.5]} />
        <ambientLight intensity={0.5} />
        <pointLight position={[0, 0, 0]} intensity={2.2} decay={0} color={theme.core.inner} />
        <OrbitDriver moons={moons} rocks={allRocks} paused={!!selKarya || !!selRock} />
        <Sky theme={theme} />
        <Dust theme={theme} systems={systems} extent={extent} />
        <Ambient theme={theme} extent={extent} />
        <Core theme={theme} />
        {systems.map((s) => <PlanetBody key={s.p.id} sys={s} active={focus === s.p.id} onSelect={flyToPlanet} />)}
        {freeSlots.map((slot) => <EmptySlot key={slot} pos={slotPosition(slot)} color={theme.accent} />)}
        <Moons moons={moons} selected={selKarya} onSelect={selectMoon} />
        {belts.map((b) => <Belt key={`${b.sys.p.id}-${b.real}`} rocks={b.rocks} selected={selRock} onSelect={b.real ? selectRock : undefined} />)}
        <AnchorProjector anchors={anchorList} map={anchors.map} />
        <OrbitControls ref={controls} enableDamping dampingFactor={0.06} autoRotate={!focus} autoRotateSpeed={0.16} minDistance={3} maxDistance={homeDist * 2} />
        <FlyTo goal={goal} controls={controls} home={home} />
      </Canvas>

      <AnchorLayer>
        {systems.map((s) => (
          <AnchorLabel key={s.p.id} id={`p-${s.p.id}`} refFor={anchors.ref}>
            <button type="button" onClick={() => flyToPlanet(s)} className="group flex flex-col items-center whitespace-nowrap text-center">
              <span className="font-display text-[22px] italic leading-none text-white/85 transition-colors group-hover:text-white" style={{ textShadow: `0 0 24px ${s.p.look.atmo}` }}>{s.p.name}</span>
              <span className="mt-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-white/45">{s.p.ruangName}</span>
            </button>
          </AnchorLabel>
        ))}
        {focusMoons.map((m) => (
          <AnchorLabel key={m.k.id} id={`m-${m.k.id}`} refFor={anchors.ref}>
            <button type="button" onClick={() => selectMoon(m)} aria-label={`Pilih ${m.k.title}`} className="block w-24 transition-transform hover:scale-105">
              <span className="block overflow-hidden rounded-md border border-white/20 shadow-[0_8px_30px_rgba(0,0,0,0.6)]">
                <KaryaArt karya={m.k} ratio={1} fit="cover" sizes="96px" className="block aspect-square w-full" grain={false} />
              </span>
              <span className="mt-1 block truncate text-center text-[10px] font-semibold text-white">{m.k.title}</span>
            </button>
          </AnchorLabel>
        ))}
        {focusRocks.map((r) => (
          <AnchorLabel key={r.a!.handle} id={`r-${r.a!.handle}`} refFor={anchors.ref}>
            <button type="button" onClick={() => selectRock(r)} aria-label={`Lihat @${r.a!.handle}`} className="flex flex-col items-center transition-transform hover:scale-105">
              <Avatar handle={r.a!.handle} size={30} className="ring-2 ring-white/30" />
              <span className="mt-0.5 max-w-24 truncate text-[10px] font-semibold text-white/80">@{r.a!.handle}</span>
            </button>
          </AnchorLabel>
        ))}
        {freeSlots.map((slot) => (
          <AnchorLabel key={slot} id={`e-${slot}`} refFor={anchors.ref}>
            <Link href="/ruang" className="whitespace-nowrap rounded-full border border-white/15 bg-black/30 px-3 py-1 text-[11px] font-semibold text-white/60 backdrop-blur hover:text-white">+ Orbit kosong</Link>
          </AnchorLabel>
        ))}
      </AnchorLayer>

      <header className="pointer-events-none absolute inset-x-0 top-0 flex items-start gap-3 p-4 sm:p-6">
        <Link href="/galaksi" className="pointer-events-auto inline-flex h-10 shrink-0 items-center gap-2 rounded-full bg-white/10 px-3.5 text-sm font-semibold backdrop-blur hover:bg-white/20">
          <ArrowLeft className="h-4 w-4" /> Galaksi
        </Link>
        <div className="min-w-0">
          <p className="font-display text-2xl">{galaxy.name}</p>
          <p className="max-w-md text-[12px] text-white/55">{galaxy.tagline}. Planet = komunitas, bulan = karya pilihan, asteroid = anggota yang memilih tampil.</p>
        </div>
      </header>

      {systems.length === 0 && (
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-6">
          <div className="pointer-events-auto max-w-sm rounded-lg border border-white/10 bg-black/40 p-5 text-center backdrop-blur">
            <p className="font-display text-2xl italic">Galaksi ini masih sepi</p>
            <p className="mt-2 text-[13px] text-white/65">Belum ada komunitas yang mendirikan planet di sini. Host Ruang bisa menjadi yang pertama.</p>
            <Link href="/ruang" className="mt-4 inline-flex h-9 items-center rounded-full px-4 text-[13px] font-semibold text-night" style={{ background: theme.accent }}>Cari Ruang</Link>
          </div>
        </div>
      )}

      <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6">
        <div className="mx-auto flex max-w-4xl flex-wrap items-center justify-center gap-2">
          {systems.map((s) => (
            <button key={s.p.id} type="button" onClick={() => flyToPlanet(s)} className={cn("inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-[12px] font-semibold backdrop-blur transition-colors", focus === s.p.id ? "border-white/60 bg-white/15" : "border-white/15 bg-white/5 hover:bg-white/10")}>
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: `radial-gradient(circle at 30% 30%, ${s.p.look.colors[2]}, ${s.p.look.atmo})`, boxShadow: `0 0 10px ${s.p.look.atmo}` }} /> {s.p.name}
            </button>
          ))}
          {systems.length > 0 && <button type="button" onClick={flyHome} className="h-9 rounded-full px-3.5 text-[12px] font-semibold text-white/60 hover:text-white">Semua</button>}
        </div>
        <p className="mt-3 text-center text-[11px] text-white/40">
          {systems.length} planet komunitas · {moons.length} karya pilihan · seret untuk memutar, scroll untuk mendekat
        </p>
      </div>

      <AnimatePresence mode="wait">
        {karyaSel ? (
          <Panel key={`k-${karyaSel.id}`} onClose={() => setSelKarya(null)}>
            <Link href={`/k/${karyaSel.id}`} className="block">
              <KaryaArt karya={karyaSel} ratio={16 / 10} fit="cover" className="block aspect-[16/10] w-full" />
            </Link>
            <div className="p-4">
              <p className="eyebrow" style={{ color: theme.accent }}>{CRAFT_LABEL[karyaSel.craft]} · {karyaSel.sub}</p>
              <p className="mt-1.5 text-lg font-semibold">{karyaSel.title}</p>
              <p className="mt-1 flex items-center gap-2 text-[13px] text-white/60"><Avatar handle={karyaSel.owner} size={20} /> {findCreator(karyaSel.owner)?.name ?? `@${karyaSel.owner}`}</p>
              {focused && <p className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-white/5 px-2.5 py-1 text-[12px] font-semibold text-white/75"><OrbitIcon className="h-3.5 w-3.5" style={{ color: focused.p.look.atmo }} /> Karya pilihan {focused.p.ruangName}</p>}
              <Link href={`/k/${karyaSel.id}`} className="mt-4 flex h-9 items-center justify-center rounded-full text-[13px] font-semibold text-night" style={{ background: theme.accent }}>Buka karya</Link>
            </div>
          </Panel>
        ) : rockSel ? (
          <Panel key={`r-${rockSel.handle}`} onClose={() => setSelRock(null)}>
            <div className="flex items-center gap-3 p-5">
              <Avatar handle={rockSel.handle} size={52} />
              <div className="min-w-0">
                <p className="truncate text-lg font-semibold">{findCreator(rockSel.handle)?.name ?? rockSel.handle}</p>
                <p className="text-[13px] text-white/55">@{rockSel.handle} · {rockSel.role === "host" ? "Host" : "Anggota"} {focused?.p.ruangName}</p>
              </div>
            </div>
            <div className="border-t border-white/10 p-4">
              {rockSel.karya.length ? (
                <div className="grid grid-cols-2 gap-2">
                  {rockSel.karya.map((id) => getKarya(id)).filter((k) => !!k).map((k) => (
                    <Link key={k!.id} href={`/k/${k!.id}`} className="group overflow-hidden rounded-md border border-white/10">
                      <KaryaArt karya={k!} ratio={1} fit="cover" sizes="150px" className="aspect-square w-full transition-transform duration-500 group-hover:scale-110" grain={false} />
                    </Link>
                  ))}
                </div>
              ) : (
                <p className="text-[13px] text-white/55">{rockSel.handle === me ? "Ini kamu. Karya yang kamu unggah akan ikut mengorbit di sini." : "Belum ada karya yang tayang."}</p>
              )}
              <Link href={`/@${rockSel.handle}`} className="mt-4 flex h-9 items-center justify-center rounded-full bg-white/10 text-[13px] font-semibold hover:bg-white/20">Lihat profil</Link>
            </div>
          </Panel>
        ) : focused ? (
          <Panel key={`p-${focused.p.id}`} onClose={flyHome}>
            <div className="relative flex items-center gap-4 p-5" style={{ background: `radial-gradient(120% 90% at 100% 0%, ${focused.p.look.atmo}40, transparent 70%)` }}>
              <PlanetPreview look={focused.p.look} size={56} />
              <div className="min-w-0">
                <p className="eyebrow" style={{ color: focused.p.look.atmo }}>Planet komunitas</p>
                <p className="mt-1 font-display text-3xl italic leading-none">{focused.p.name}</p>
                <Link href={`/ruang/${focused.p.ruang}`} className="mt-1 block text-[13px] font-semibold text-white/70 hover:text-white">Ruang {focused.p.ruangName} →</Link>
              </div>
            </div>
            <div className="px-5 pb-4">
              {focused.p.line && <p className="text-[13px] leading-relaxed text-white/70">{focused.p.line}</p>}
              <p className="tabular mt-3 flex items-center gap-1.5 text-[12px] text-white/50">
                <Users className="h-3.5 w-3.5" /> {focused.p.members.toLocaleString("id-ID")} anggota · {focusTotal} tampil sebagai asteroid
                {focusLoad === "loading" && " · memuat…"}
              </p>
            </div>
            {focusMoons.length > 0 && (
              <div className="border-t border-white/10 p-4">
                <p className="eyebrow text-white/40">Karya pilihan</p>
                <div className="mt-3 grid grid-cols-3 gap-2">
                  {focusMoons.slice(0, 9).map((m) => (
                    <button key={m.k.id} type="button" onClick={() => selectMoon(m)} aria-label={`Pilih ${m.k.title}`} className="group overflow-hidden rounded-md border border-white/10">
                      <KaryaArt karya={m.k} ratio={1} fit="cover" sizes="100px" className="aspect-square w-full transition-transform duration-500 group-hover:scale-110" grain={false} />
                    </button>
                  ))}
                </div>
              </div>
            )}
            <div className="flex gap-2 border-t border-white/10 p-4">
              <Link href={`/ruang/${focused.p.ruang}`} className="inline-flex h-9 flex-1 items-center justify-center rounded-full text-[13px] font-semibold text-night" style={{ background: theme.accent }}>Masuk Ruang</Link>
              <Link href={`/ruang/${focused.p.ruang}/planet`} aria-label="Kelola planet" className="inline-flex h-9 items-center gap-1.5 rounded-full bg-white/10 px-3 text-[13px] font-semibold hover:bg-white/20"><Settings2 className="h-4 w-4" /> Planet</Link>
            </div>
            {me === DEMO_HANDLE && demoMode && !joined.includes(focused.p.ruang) && <p className="px-4 pb-4 text-[11px] text-white/45">Gabung Ruang ini untuk ikut mengorbit sebagai asteroid.</p>}
          </Panel>
        ) : null}
      </AnimatePresence>
    </div>
  );
}

function Panel({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <motion.aside
      initial={{ opacity: 0, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 40 }}
      transition={{ type: "spring", stiffness: 300, damping: 32 }}
      className="absolute right-3 top-20 max-h-[calc(100dvh-11rem)] w-[min(92vw,340px)] overflow-y-auto rounded-lg border border-white/10 bg-[#0f0b1e]/85 backdrop-blur-xl sm:right-6"
    >
      <button type="button" onClick={onClose} aria-label="Tutup" className="absolute right-2 top-2 z-10 inline-flex h-8 w-8 items-center justify-center rounded-full bg-black/40"><X className="h-4 w-4" /></button>
      {children}
    </motion.aside>
  );
}
