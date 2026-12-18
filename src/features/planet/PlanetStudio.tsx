"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check, Orbit, Plus, Trash2 } from "lucide-react";
import { KaryaArt } from "@/components/art/KaryaArt";
import { Button } from "@/components/ui/Button";
import { EmptyState, Pill } from "@/components/ui/primitives";
import { Segmented } from "@/components/ui/Segmented";
import { themePreview } from "@/features/galaksi/themes";
import { findRuang } from "@/lib/data/community";
import { karya as catalog } from "@/lib/data/karya";
import { seedPlanetId, seedPlanets } from "@/lib/galaksi/seed";
import { firstFreeSlot } from "@/lib/galaksi/layout";
import { PlanetInput } from "@/lib/galaksi/schema";
import { LIMITS, PLANET_STYLES, RINGS, type GalaxyMeta, type PlanetData, type PlanetLook, type RingKind } from "@/lib/galaksi/types";
import { useSession } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";
import { Toggle } from "./AsteroidPrefs";
import { PlanetPreview } from "./PlanetPreview";
import { mergeDemo, useDemoPlanets, useHydrateDemoPlanets } from "./store";

interface Draft {
  galaxy: string;
  name: string;
  line: string;
  look: PlanetLook;
  showcase: string[];
  status: PlanetData["status"];
}

const DEFAULT_LOOK: PlanetLook = { style: 0, colors: ["#2a1240", "#e58a4e", "#ffd49a"], atmo: "#ff9f6b", ring: "none" };

interface Remote {
  planets: PlanetData[];
  canManage: boolean;
  membership: { member: boolean; host: boolean; galaxyVisible: boolean } | null;
}

/**
 * Planet Management: host Ruang mendirikan planet di galaksi bertema,
 * memilih wujudnya, dan memamerkan karya pilihan komunitas. Anggota
 * memilih tampil sebagai asteroid atau tidak. Ruang tanpa planet tetap sah.
 */
export function PlanetStudio({ slug, galaxies, initial }: { slug: string; galaxies: GalaxyMeta[]; initial: PlanetData[] }) {
  useHydrateDemoPlanets();
  const r = findRuang(slug)!;
  const user = useSession((s) => s.user);
  const live = useSession((s) => s.mode === "live");
  const joined = useSession((s) => s.joinedRooms.includes(slug));
  const toast = useUI((s) => s.toast);
  const demo = useDemoPlanets();
  const [remote, setRemote] = useState<Remote | null>(null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [editing, setEditing] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const reload = () =>
    fetch(`/api/v1/ruang/${slug}/planet`, { credentials: "same-origin", cache: "no-store" })
      .then((res) => res.json())
      .then((d: Remote) => setRemote(d))
      .catch(() => {});

  useEffect(() => {
    if (live) void reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, slug]);

  const planets = useMemo(() => (live ? (remote?.planets ?? initial) : mergeDemo(initial, null, demo).filter((p) => p.ruang === slug)), [live, remote, initial, demo, slug]);
  // Showcase: siapa pun yang masuk boleh mencoba di mode demo; di live hanya host (dicek ulang server).
  const canManage = live ? !!remote?.canManage : !!user;
  const member = live ? !!remote?.membership?.member : joined;
  const visible = live ? !!remote?.membership?.galaxyVisible : !demo.hidden.includes(slug);
  const works = useMemo(() => catalog.filter((k) => k.ruang === slug || r.crafts.includes(k.craft)), [slug, r.crafts]);
  const used = new Set(planets.map((p) => p.galaxy));
  const galaxyName = (g: string) => galaxies.find((x) => x.slug === g)?.name ?? g;

  const start = (p?: PlanetData) => {
    setProblem(null);
    setEditing(p?.galaxy ?? null);
    const free = galaxies.find((g) => !used.has(g.slug) && g.planetCount < g.maxPlanets);
    setDraft(p ? { galaxy: p.galaxy, name: p.name, line: p.line, look: p.look, showcase: p.showcase, status: p.status } : { galaxy: free?.slug ?? galaxies[0]?.slug ?? "", name: r.name, line: r.description.slice(0, 200), look: DEFAULT_LOOK, showcase: works.slice(0, 6).map((k) => k.id), status: "live" });
  };
  const edit = (patch: Partial<Draft>) => draft && setDraft({ ...draft, ...patch });
  const editLook = (patch: Partial<PlanetLook>) => draft && setDraft({ ...draft, look: { ...draft.look, ...patch } });
  const pick = (id: string) => {
    if (!draft) return;
    const has = draft.showcase.includes(id);
    if (!has && draft.showcase.length >= LIMITS.showcase) return toast({ title: `Maksimal ${LIMITS.showcase} karya pilihan` });
    edit({ showcase: has ? draft.showcase.filter((x) => x !== id) : [...draft.showcase, id] });
  };

  const save = async () => {
    if (!draft) return;
    const parsed = PlanetInput.safeParse(draft);
    if (!parsed.success) return setProblem(parsed.error.issues[0]?.message ?? "Periksa lagi isinya.");
    setSaving(true);
    setProblem(null);
    try {
      if (live) {
        const res = await fetch(`/api/v1/ruang/${slug}/planet`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(parsed.data), credentials: "same-origin" });
        const d = (await res.json()) as { error?: string };
        if (!res.ok) throw new Error(d.error ?? "Gagal menyimpan planet.");
        await reload();
      } else {
        const prev = planets.find((p) => p.galaxy === draft.galaxy);
        const taken = mergeDemo(seedPlanets, draft.galaxy, demo).filter((p) => p.galaxy === draft.galaxy && p.ruang !== slug).map((p) => p.slot);
        demo.put({
          ...parsed.data,
          id: prev?.id ?? seedPlanetId(draft.galaxy, slug),
          ruang: slug,
          ruangName: r.name,
          slot: prev?.slot ?? firstFreeSlot(taken, 24),
          members: r.members,
          asteroids: prev?.asteroids ?? 0,
        });
      }
      toast({ title: draft.status === "live" ? `Planet ${draft.name} mengorbit di ${galaxyName(draft.galaxy)}` : "Draf planet tersimpan", tone: "success" });
      setDraft(null);
      setEditing(null);
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const destroy = async (g: string) => {
    if (live) {
      const res = await fetch(`/api/v1/ruang/${slug}/planet?galaxy=${encodeURIComponent(g)}`, { method: "DELETE", credentials: "same-origin" });
      if (!res.ok) return toast({ title: "Gagal menghapus planet" });
      await reload();
    } else demo.remove(slug, g);
    toast({ title: `Planet di ${galaxyName(g)} dilepas` });
    setDraft(null);
    setEditing(null);
  };

  const setAsteroid = async (v: boolean) => {
    if (!live) return demo.setVisible(slug, v);
    setRemote((x) => (x?.membership ? { ...x, membership: { ...x.membership, galaxyVisible: v } } : x));
    const res = await fetch("/api/v1/galaksi/asteroid", { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ ruang: slug, visible: v }), credentials: "same-origin" });
    if (!res.ok) {
      toast({ title: "Belum tersimpan" });
      void reload();
    }
  };

  return (
    <div className="mx-auto max-w-[1000px]">
      <Link href={`/ruang/${slug}`} className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted hover:text-ink"><ArrowLeft className="h-4 w-4" /> Ruang {r.name}</Link>
      <h1 className="mt-3 heading-1">Planet {r.name}</h1>
      <p className="mt-2 max-w-2xl text-[15px] text-muted">Dirikan planet di galaksi yang paling cocok dengan wajah komunitasmu, lalu pamerkan karya pilihan. Anggota yang memilih tampil akan mengorbit sebagai asteroid bersama karya mereka. Tidak punya planet pun tidak apa-apa.</p>

      {member && (
        <div className="mt-6 flex items-center gap-4 rounded-lg border border-line bg-surface p-4">
          <Orbit className="h-5 w-5 shrink-0 text-accent" />
          <div className="min-w-0 flex-1">
            <p className="text-[14px] font-semibold">Tampil sebagai asteroid</p>
            <p className="text-[13px] text-muted">Avatar dan karya terbarumu mengorbit planet {r.name}. Matikan kapan saja.</p>
          </div>
          <Toggle on={visible} onChange={setAsteroid} label="Tampil sebagai asteroid" />
        </div>
      )}

      <section className="mt-8">
        <div className="flex items-center justify-between gap-3">
          <h2 className="heading-3">Planet komunitas</h2>
          {canManage && !draft && planets.length < galaxies.length && <Button size="sm" icon={<Plus className="h-4 w-4" />} onClick={() => start()}>Dirikan planet</Button>}
        </div>
        {planets.length === 0 && !draft ? (
          <div className="mt-4">
            <EmptyState title="Belum punya planet" body={canManage ? "Pilih galaksi bertema, beri nama, dan sematkan karya terbaik komunitas." : "Host Ruang ini belum mendirikan planet."} action={canManage ? <Button onClick={() => start()} icon={<Plus className="h-4 w-4" />}>Dirikan planet pertama</Button> : undefined} />
          </div>
        ) : (
          <ul className="mt-4 grid gap-4 sm:grid-cols-2">
            {planets.map((p) => (
              <li key={p.galaxy} className={cn("relative overflow-hidden rounded-lg border bg-surface", editing === p.galaxy ? "border-accent" : "border-line")}>
                <div className="flex items-center gap-4 p-4" style={{ background: themePreview(galaxies.find((g) => g.slug === p.galaxy)?.theme ?? "").bg }}>
                  <PlanetPreview look={p.look} size={64} />
                  <div className="min-w-0 text-white">
                    <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-white/60">{galaxyName(p.galaxy)}</p>
                    <p className="truncate font-display text-2xl italic">{p.name}</p>
                    {p.status === "draft" && <Pill tone="warning">Draf</Pill>}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2 p-3">
                  <span className="text-[12px] text-muted">{p.showcase.length} karya pilihan · {p.asteroids} asteroid</span>
                  <span className="ml-auto flex gap-1">
                    {p.status === "live" && <Link href={`/galaksi/${p.galaxy}?planet=${p.id}`} className="inline-flex h-8 items-center rounded-full px-3 text-[12px] font-semibold text-accent hover:bg-tint">Lihat di galaksi</Link>}
                    {canManage && <Button size="sm" variant="outline" onClick={() => start(p)}>Atur</Button>}
                  </span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {canManage && draft && (
        <section className="mt-8 grid gap-6 rounded-xl border border-line bg-surface p-5 sm:p-6 lg:grid-cols-[1fr_260px]">
          <div className="min-w-0 space-y-6">
            <div>
              <p className="text-[13px] font-semibold">Galaksi</p>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                {galaxies.map((g) => {
                  const taken = used.has(g.slug) && g.slug !== editing;
                  const full = g.planetCount >= g.maxPlanets && g.slug !== editing;
                  return (
                    <button key={g.slug} type="button" disabled={taken || full || (!!editing && g.slug !== editing)} aria-pressed={draft.galaxy === g.slug} onClick={() => edit({ galaxy: g.slug })} className={cn("relative overflow-hidden rounded-md border p-3 text-left text-white transition-opacity disabled:opacity-35", draft.galaxy === g.slug ? "border-accent ring-2 ring-accent/40" : "border-transparent")} style={{ background: themePreview(g.theme).bg }}>
                      <p className="text-[13px] font-semibold">{g.name}</p>
                      <p className="mt-0.5 line-clamp-2 text-[11px] text-white/65">{taken ? "Sudah ada planetmu" : full ? "Penuh" : g.tagline}</p>
                      {draft.galaxy === g.slug && <Check className="absolute right-2 top-2 h-4 w-4" />}
                    </button>
                  );
                })}
              </div>
              {editing && <p className="mt-2 text-[12px] text-muted">Untuk pindah galaksi, lepas planet ini lalu dirikan yang baru.</p>}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="text-[13px] font-semibold">Nama planet</span>
                <input value={draft.name} maxLength={40} onChange={(e) => edit({ name: e.target.value })} className="mt-1.5 h-10 w-full rounded-sm border border-line bg-bg px-3 text-[14px] outline-none focus:border-accent" />
              </label>
              <div>
                <span className="text-[13px] font-semibold">Status</span>
                <div className="mt-1.5">
                  <Segmented label="Status planet" value={draft.status} onChange={(v: Draft["status"]) => edit({ status: v })} options={[{ value: "live", label: "Mengorbit" }, { value: "draft", label: "Draf" }]} />
                </div>
              </div>
              <label className="block sm:col-span-2">
                <span className="text-[13px] font-semibold">Satu kalimat tentang planet ini</span>
                <textarea value={draft.line} maxLength={200} rows={2} onChange={(e) => edit({ line: e.target.value })} className="mt-1.5 w-full resize-none rounded-sm border border-line bg-bg px-3 py-2 text-[14px] outline-none focus:border-accent" />
              </label>
            </div>

            <div>
              <p className="text-[13px] font-semibold">Permukaan</p>
              <div className="mt-2 grid grid-cols-3 gap-2 sm:grid-cols-6">
                {PLANET_STYLES.map((s) => (
                  <button key={s.id} type="button" aria-pressed={draft.look.style === s.id} title={s.hint} onClick={() => editLook({ style: s.id })} className={cn("flex flex-col items-center gap-1 rounded-md border p-2 text-[11px] font-semibold", draft.look.style === s.id ? "border-accent bg-tint" : "border-line hover:border-line-strong")}>
                    <PlanetPreview look={{ ...draft.look, style: s.id, ring: "none" }} size={34} />
                    <span className="text-center leading-tight">{s.name}</span>
                  </button>
                ))}
              </div>
              <div className="mt-4 flex flex-wrap items-end gap-4">
                {(["Dasar", "Tengah", "Sorot"] as const).map((label, i) => (
                  <label key={label} className="flex flex-col gap-1 text-[12px] font-semibold text-muted">
                    {label}
                    <input type="color" value={draft.look.colors[i]} onChange={(e) => editLook({ colors: draft.look.colors.map((c, j) => (j === i ? e.target.value : c)) as PlanetLook["colors"] })} className="h-9 w-14 cursor-pointer rounded border border-line bg-bg" />
                  </label>
                ))}
                <label className="flex flex-col gap-1 text-[12px] font-semibold text-muted">
                  Atmosfer
                  <input type="color" value={draft.look.atmo} onChange={(e) => editLook({ atmo: e.target.value })} className="h-9 w-14 cursor-pointer rounded border border-line bg-bg" />
                </label>
                <label className="flex flex-col gap-1 text-[12px] font-semibold text-muted">
                  Cincin
                  <select value={draft.look.ring} onChange={(e) => editLook({ ring: e.target.value as RingKind })} className="h-9 rounded-sm border border-line bg-bg px-2 text-[13px] text-ink">
                    {(Object.keys(RINGS) as RingKind[]).map((k) => <option key={k} value={k}>{RINGS[k]}</option>)}
                  </select>
                </label>
              </div>
            </div>

            <div>
              <p className="text-[13px] font-semibold">Karya pilihan <span className="font-normal text-faint">{draft.showcase.length}/{LIMITS.showcase} · urutan pilih = urutan orbit</span></p>
              {works.length === 0 ? (
                <p className="mt-2 text-[13px] text-muted">Belum ada karya di Ruang ini.</p>
              ) : (
                <div className="mt-2 grid grid-cols-4 gap-2 sm:grid-cols-6">
                  {works.map((k) => {
                    const at = draft.showcase.indexOf(k.id);
                    return (
                      <button key={k.id} type="button" aria-pressed={at >= 0} aria-label={`${at >= 0 ? "Lepas" : "Pilih"} ${k.title}`} onClick={() => pick(k.id)} className={cn("relative overflow-hidden rounded-md border-2 transition-transform hover:scale-[1.03]", at >= 0 ? "border-accent" : "border-transparent opacity-70 hover:opacity-100")}>
                        <KaryaArt karya={k} ratio={1} fit="cover" sizes="96px" className="aspect-square w-full" grain={false} />
                        {at >= 0 && <span className="tabular absolute left-1 top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[11px] font-bold text-on-accent">{at + 1}</span>}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {problem && <p role="alert" className="rounded-md bg-danger/10 p-3 text-[13px] text-danger">{problem}</p>}
            <div className="flex flex-wrap gap-2">
              <Button onClick={save} disabled={saving || !draft.galaxy}>{saving ? "Menyimpan…" : editing ? "Simpan planet" : "Dirikan planet"}</Button>
              <Button variant="ghost" onClick={() => (setDraft(null), setEditing(null))}>Batal</Button>
              {editing && <Button variant="ghost" className="ml-auto text-danger" icon={<Trash2 className="h-4 w-4" />} onClick={() => destroy(editing)}>Lepas planet</Button>}
            </div>
          </div>

          <aside className="flex flex-col items-center justify-center gap-3 rounded-lg p-6 text-center text-white" style={{ background: themePreview(galaxies.find((g) => g.slug === draft.galaxy)?.theme ?? "").bg }}>
            <PlanetPreview look={draft.look} size={120} />
            <p className="font-display text-2xl italic">{draft.name || "Tanpa nama"}</p>
            <p className="text-[12px] text-white/65">{draft.line}</p>
            <p className="text-[11px] uppercase tracking-[0.16em] text-white/45">{galaxyName(draft.galaxy)}</p>
          </aside>
        </section>
      )}
    </div>
  );
}
