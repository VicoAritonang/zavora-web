"use client";

import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useState } from "react";
import { ArrowLeft, Check } from "lucide-react";
import { Artwork } from "@/components/art/Artwork";
import { Logo } from "@/components/brand/Brand";
import { Avatar } from "@/components/ui/primitives";
import { Button } from "@/components/ui/Button";
import { ruang } from "@/lib/data/community";
import { karya } from "@/lib/data/karya";
import { CRAFT_CHIPS, CRAFT_LABEL } from "@/lib/core/labels";
import type { Craft } from "@/lib/core/types";
import { executeIntent, intentDoneCopy } from "@/lib/stores/intent";
import { useSession, type Intent, type User } from "@/lib/stores/session";
import { cn } from "@/lib/utils";

const ROLES: { id: User["role"]; emoji: string; label: string; sub: string }[] = [
  { id: "kreator", emoji: "🎨", label: "Aku berkarya", sub: "Pamer karya, minta kritik, cari Crew" },
  { id: "penikmat", emoji: "👀", label: "Aku menikmati karya", sub: "Kurasi Rak, dukung kreator, vote Jam" },
  { id: "keduanya", emoji: "✨", label: "Dua-duanya", sub: "Kadang berkarya, kadang menikmati" },
  { id: "mulai", emoji: "🌱", label: "Aku mau mulai berkarya", sub: "Belajar dari nol, tanpa takut dinilai" },
];

const SUB: Partial<Record<Craft, string[]>> = {
  ilustrasi: ["Karakter", "Concept art", "Lukis tradisional", "Pixel art"],
  musik: ["Produksi", "Beat", "Vokal", "Mixing"],
  game: ["Godot", "Unity", "Game jam", "Level design"],
  desain: ["UI/UX", "Branding", "Tipografi", "Motion"],
  foto: ["Street", "Potret", "Analog", "Produk"],
  tulisan: ["Fiksi", "Puisi", "Naskah", "Esai"],
};

const GOALS = ["Pamer & dapat feedback", "Cari teman/tim proyek", "Belajar skill baru", "Mengajar & berbagi", "Cari kerja/komisi", "Menikmati & mendukung kreator"];

export function Kenalan() {
  const router = useRouter();
  const user = useSession((s) => s.user);
  const pending = useSession((s) => s.pendingIntent);
  const complete = useSession((s) => s.completeOnboarding);
  const setPending = useSession((s) => s.setPendingIntent);
  const guestCrafts = useSession((s) => s.guestCrafts);
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [role, setRole] = useState<User["role"] | null>(null);
  const [crafts, setCrafts] = useState<Craft[]>(guestCrafts);
  const [subs, setSubs] = useState<string[]>([]);
  const [goals, setGoals] = useState<string[]>([]);
  const [rooms, setRooms] = useState<string[]>([]);
  const [done, setDone] = useState(false);
  const [intent, setIntent] = useState<Intent | null>(null);

  useEffect(() => {
    let i = pending;
    try {
      const raw = sessionStorage.getItem("zavora-intent");
      if (!i && raw) i = JSON.parse(raw);
    } catch {}
    setIntent(i ?? null);
    // Ruang dari niat "gabung" otomatis terpilih
    if (i?.type === "gabung-ruang" && ruang.some((r) => r.slug === i.slug)) setRooms((r) => Array.from(new Set([...r, i.slug])));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const recommended = useMemo(() => {
    const scored = ruang.map((r) => ({ r, s: r.crafts.filter((c) => crafts.includes(c)).length * 2 + (goals.includes("Cari teman/tim proyek") && r.slug === "game-dev-nusantara" ? 1 : 0) + r.activeThisWeek / 400 }));
    return scored.sort((a, b) => b.s - a.s).slice(0, 6).map((x) => x.r);
  }, [crafts, goals]);

  const canNext = [!!role, crafts.length > 0, goals.length > 0, rooms.length > 0][step];

  const finish = () => {
    complete({ name: name.trim() || user?.name || "Kamu", role: role!, crafts, goals, rooms });
    setDone(true);
    window.setTimeout(() => {
      if (intent) executeIntent(intent);
      setPending(null);
      let back = "/beranda";
      try {
        sessionStorage.removeItem("zavora-intent");
        back = sessionStorage.getItem("zavora-return") || "/beranda";
        sessionStorage.removeItem("zavora-return");
      } catch {}
      router.push(back === "/" ? "/beranda" : back);
    }, 3200);
  };

  const toggle = <T,>(list: T[], set: (v: T[]) => void, v: T) => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  const firstRoom = ruang.find((r) => r.slug === rooms[0]);

  if (done) {
    return (
      <motion.div initial={{ backgroundColor: "#fbfaf7" }} animate={{ backgroundColor: "#08060f" }} transition={{ duration: 0.8 }} className="fixed inset-0 z-[70] flex flex-col items-center justify-center px-6 text-center text-paper">
        <svg viewBox="0 0 120 120" className="h-32 w-32" aria-hidden>
          <defs>
            <linearGradient id="kg" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stopColor="#4a1fd6" /><stop offset=".5" stopColor="#8a5cff" /><stop offset="1" stopColor="#f4efff" /></linearGradient>
          </defs>
          <g transform="rotate(-27 60 60)">
            <motion.ellipse cx="62" cy="46" rx="40" ry="18" fill="url(#kg)" initial={{ x: 70, y: -50, opacity: 0 }} animate={{ x: [70, -6, 0], y: [-50, 4, 0], opacity: 1 }} transition={{ duration: 1.3, ease: [0.3, 0, 0, 1], times: [0, 0.75, 1] }} />
            <motion.ellipse cx="58" cy="74" rx="40" ry="18" fill="url(#kg)" opacity=".9" initial={{ x: -70, y: 50, opacity: 0 }} animate={{ x: [-70, 6, 0], y: [50, -4, 0], opacity: 0.92 }} transition={{ duration: 1.3, ease: [0.3, 0, 0, 1], times: [0, 0.75, 1] }} />
          </g>
        </svg>
        <motion.p initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.2, duration: 0.7 }} className="mt-10 font-display text-[clamp(2rem,5vw,3.2rem)] font-light leading-tight">
          Selamat datang, {name.trim() || "kamu"}.
        </motion.p>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.6 }} className="mt-3 text-[17px] text-white/65">
          Ruang {firstRoom?.name} sudah menunggumu.
        </motion.p>
        {intent && (
          <motion.p initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 2.1 }} className="mt-8 inline-flex items-center gap-2 rounded-full bg-white/10 px-4 py-2 text-[14px]">
            <Check className="h-4 w-4 text-[#5fd3a2]" /> {intentDoneCopy(intent)}
          </motion.p>
        )}
      </motion.div>
    );
  }

  return (
    <div className="min-h-dvh bg-bg">
      <div className="fixed inset-x-0 top-0 z-10 h-1 bg-tint">
        <motion.div className="h-full bg-accent" animate={{ width: `${((step + 1) / 4) * 100}%` }} transition={{ duration: 0.5, ease: [0.2, 0, 0, 1] }} />
      </div>
      <header className="mx-auto flex max-w-3xl items-center justify-between px-5 pt-6">
        <Logo />
        <span className="tabular text-[13px] text-muted">Langkah {step + 1} dari 4 · &lt; 60 detik</span>
      </header>
      {intent && (
        <p className="mx-auto mt-4 max-w-3xl px-5 text-[13px] text-muted">
          Niatmu tersimpan: <b className="text-ink">{intentDoneCopy(intent).replace(" ✓", "")}</b>. Kami jalankan setelah ini.
        </p>
      )}

      <main id="konten" className="mx-auto max-w-3xl px-5 pb-40 pt-10">
        <AnimatePresence mode="wait">
          <motion.section key={step} initial={{ opacity: 0, x: 24 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -24 }} transition={{ duration: 0.35, ease: [0.2, 0, 0, 1] }}>
            {step === 0 && (
              <>
                <h1 className="font-display text-[clamp(2rem,5vw,3rem)] font-light leading-tight tracking-[-0.02em]">Kenalan dulu. Kamu di sini sebagai…</h1>
                <label className="mt-6 block max-w-sm">
                  <span className="text-[13px] font-semibold text-muted">Nama panggilan (opsional)</span>
                  <input value={name} onChange={(e) => setName(e.target.value)} placeholder="mis. Raka" className="mt-1.5 h-12 w-full rounded-[var(--radius-sm)] border border-line bg-surface px-4 text-[15px] outline-none focus:border-accent" />
                </label>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  {ROLES.map((r) => (
                    <button key={r.id} type="button" onClick={() => setRole(r.id)} aria-pressed={role === r.id} className={cn("flex items-start gap-4 rounded-[var(--radius-lg)] border p-5 text-left transition-[border-color,background-color]", role === r.id ? "border-accent bg-tint" : "border-line bg-surface hover:border-line-strong")}>
                      <span className="text-3xl">{r.emoji}</span>
                      <span><span className="block text-[16px] font-semibold">{r.label}</span><span className="text-[13.5px] text-muted">{r.sub}</span></span>
                    </button>
                  ))}
                </div>
              </>
            )}
            {step === 1 && (
              <>
                <h1 className="font-display text-[clamp(2rem,5vw,3rem)] font-light leading-tight tracking-[-0.02em]">{role === "penikmat" ? "Karya apa yang kamu suka?" : "Apa craft-mu?"}</h1>
                <p className="mt-2 text-muted">Pilih sebanyak yang kamu mau.</p>
                <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {CRAFT_CHIPS.slice(0, 9).map((c) => {
                    const sample = karya.find((k) => k.craft === c.id) ?? karya[0];
                    const on = crafts.includes(c.id);
                    return (
                      <button key={c.id} type="button" onClick={() => toggle(crafts, setCrafts, c.id)} aria-pressed={on} className={cn("group relative aspect-[4/3] overflow-hidden rounded-[var(--radius-lg)] ring-2 transition", on ? "ring-accent" : "ring-transparent")}>
                        <Artwork scene={sample.format === "halaman" ? "sea" : sample.art.scene} seed={sample.art.seed} palette={sample.palette.length > 2 ? sample.palette : ["#fdfcf8", "#e8e2d8", "#12131a", "#6b35ff", "#c9b8ff"]} ratio={4 / 3} fit="cover" className="h-full w-full transition-transform duration-500 group-hover:scale-105" grain={false} />
                        <span className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent" />
                        <span className="absolute bottom-3 left-3 text-[15px] font-semibold text-white">{c.label}</span>
                        {on && <span className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-accent text-white"><Check className="h-3.5 w-3.5" /></span>}
                      </button>
                    );
                  })}
                </div>
                <AnimatePresence>
                  {crafts.some((c) => SUB[c]) && (
                    <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} className="mt-6 overflow-hidden">
                      <p className="text-[13px] font-semibold text-muted">Lebih spesifik (opsional)</p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {crafts.flatMap((c) => SUB[c] ?? []).map((s) => (
                          <button key={s} type="button" onClick={() => toggle(subs, setSubs, s)} aria-pressed={subs.includes(s)} className={cn("h-9 rounded-full border px-3.5 text-[13.5px] font-medium", subs.includes(s) ? "border-accent bg-tint text-accent-soft-fg" : "border-line bg-surface")}>{s}</button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </>
            )}
            {step === 2 && (
              <>
                <h1 className="font-display text-[clamp(2rem,5vw,3rem)] font-light leading-tight tracking-[-0.02em]">Mau ngapain di sini?</h1>
                <p className="mt-2 text-muted">Ini menentukan checklist Langkah Pertama-mu.</p>
                <div className="mt-6 grid gap-2.5 sm:grid-cols-2">
                  {GOALS.map((g) => (
                    <button key={g} type="button" onClick={() => toggle(goals, setGoals, g)} aria-pressed={goals.includes(g)} className={cn("flex h-14 items-center justify-between rounded-[var(--radius-md)] border px-4 text-left text-[15px] font-medium", goals.includes(g) ? "border-accent bg-tint" : "border-line bg-surface hover:border-line-strong")}>
                      {g}
                      <span className={cn("flex h-5 w-5 items-center justify-center rounded-md border", goals.includes(g) ? "border-accent bg-accent text-white" : "border-line-strong")}>{goals.includes(g) && <Check className="h-3 w-3" strokeWidth={3} />}</span>
                    </button>
                  ))}
                </div>
              </>
            )}
            {step === 3 && (
              <>
                <h1 className="font-display text-[clamp(2rem,5vw,3rem)] font-light leading-tight tracking-[-0.02em]">Pilih Ruang pertamamu</h1>
                <p className="mt-2 text-muted">Disarankan dari craft {crafts.map((c) => CRAFT_LABEL[c]).join(", ")}. Minimal satu, disarankan tiga.</p>
                <div className="mt-6 grid gap-3 sm:grid-cols-2">
                  {recommended.map((r) => {
                    const on = rooms.includes(r.slug);
                    return (
                      <button key={r.slug} type="button" onClick={() => toggle(rooms, setRooms, r.slug)} aria-pressed={on} className={cn("flex items-center gap-4 rounded-[var(--radius-lg)] border p-4 text-left", on ? "border-accent bg-tint" : "border-line bg-surface hover:border-line-strong")}>
                        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full text-lg" style={{ background: `hsl(${r.hue} 75% 92%)`, color: `hsl(${r.hue} 55% 40%)` }}>◯</span>
                        <span className="min-w-0 flex-1">
                          <span className="block font-semibold">{r.name}</span>
                          <span className="flex items-center gap-1.5 text-[12.5px] text-muted"><Avatar handle={r.hosts[0]} size={16} /> host menyapa · {r.activeThisWeek} aktif</span>
                        </span>
                        <span className={cn("flex h-6 w-6 items-center justify-center rounded-full border", on ? "border-accent bg-accent text-white" : "border-line-strong")}>{on && <Check className="h-3.5 w-3.5" />}</span>
                      </button>
                    );
                  })}
                </div>
              </>
            )}
          </motion.section>
        </AnimatePresence>
      </main>

      <footer className="glass fixed inset-x-0 bottom-0 border-t border-line">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-5 py-4">
          {step > 0 && (
            <Button variant="ghost" icon={<ArrowLeft className="h-4 w-4" />} onClick={() => setStep((s) => s - 1)}>Kembali</Button>
          )}
          <span className="ml-auto text-[13px] text-muted">{step === 3 && rooms.length > 0 && `${rooms.length} Ruang dipilih`}</span>
          <Button size="lg" disabled={!canNext} onClick={() => (step === 3 ? finish() : setStep((s) => s + 1))}>
            {step === 3 ? "Selesai, masuk" : "Lanjut"}
          </Button>
        </div>
      </footer>
    </div>
  );
}
