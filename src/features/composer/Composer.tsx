"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Check, FileAudio, ImagePlus, Loader2, Sparkles, UploadCloud } from "lucide-react";
import { Artwork } from "@/components/art/Artwork";
import { KaryaArt } from "@/components/art/KaryaArt";
import { Avatar, Chip, Eyebrow } from "@/components/ui/primitives";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { jams, ruang } from "@/lib/data/community";
import { DEMO_HANDLE, creators, findCreator } from "@/lib/data/creators";
import { karya } from "@/lib/data/karya";
import { CRAFT_CHIPS, CRAFT_LABEL, FORMAT_LABEL } from "@/lib/core/labels";
import { cosine, rasaFromPixels, rasaLabel, topDims } from "@/lib/core/rasa";
import { RASA_DIMS, type Craft, type KaryaFormat, type RasaVector } from "@/lib/core/types";
import { useAuthAction } from "@/lib/stores/intent";
import { useSession } from "@/lib/stores/session";
import { cn } from "@/lib/utils";

type Kind = "karya" | "jejak" | "catatan" | "crew" | "belajar" | "peluang";

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={cn("relative h-7 w-12 shrink-0 rounded-full transition-colors duration-200", on ? "bg-accent" : "bg-line-strong")}>
      <motion.span layout transition={{ type: "spring", stiffness: 500, damping: 30 }} className={cn("absolute top-1 h-5 w-5 rounded-full bg-white shadow", on ? "right-1" : "left-1")} />
    </button>
  );
}

function detectFormat(f: File): KaryaFormat {
  if (f.type.startsWith("audio/")) return "gelombang";
  if (f.type.startsWith("video/")) return "layar";
  if (f.type === "application/pdf" || /\.(cbz|cbr|zip|epub)$/i.test(f.name)) return "buku";
  if (/\.(glb|gltf|fbx|obj|ifc)$/i.test(f.name)) return /\.ifc$/i.test(f.name) ? "dunia" : "alas";
  if (f.type.startsWith("text/") || /\.(md|txt)$/i.test(f.name)) return "halaman";
  return "kanvas";
}

/** Analisis audio di perangkat: energi (RMS) & kecerahan (zero-crossing) → Rasa. */
async function rasaFromAudio(file: File): Promise<{ rasa: RasaVector; duration: number }> {
  const buf = await file.arrayBuffer();
  const ctx = new OfflineAudioContext(1, 44100, 44100);
  const audio = await ctx.decodeAudioData(buf);
  const d = audio.getChannelData(0);
  const n = Math.min(d.length, audio.sampleRate * 30);
  let sum = 0;
  let zc = 0;
  for (let i = 1; i < n; i++) {
    sum += d[i] * d[i];
    if ((d[i - 1] < 0) !== (d[i] < 0)) zc++;
  }
  const rms = Math.sqrt(sum / n);
  const bright = zc / n;
  const energy = Math.min(1, rms * 5);
  const v = {} as RasaVector;
  for (const k of RASA_DIMS) v[k] = 0.15;
  v.riuh = energy;
  v.tegang = Math.min(1, bright * 8);
  v.tenang = 1 - energy;
  v.sunyi = Math.max(0, 0.8 - energy * 1.2);
  v.lembut = Math.max(0, 0.9 - bright * 10);
  v.hangat = Math.max(0, 0.7 - bright * 6);
  v.melankolis = Math.max(0, 0.75 - energy);
  v.urban = Math.min(1, bright * 6);
  return { rasa: v, duration: audio.duration };
}

export function Composer() {
  const sp = useSearchParams();
  const user = useSession((s) => s.user);
  const completeStep = useSession((s) => s.completeStep);
  const addPost = useSession((s) => s.addPost);
  const run = useAuthAction();
  const [kind, setKind] = useState<Kind>("karya");
  const [file, setFile] = useState<File | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const [format, setFormat] = useState<KaryaFormat>("kanvas");
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [alt, setAlt] = useState("");
  const [craft, setCraft] = useState<Craft>(user?.crafts[0] ?? "ilustrasi");
  const [wantsCritique, setWantsCritique] = useState(true);
  const [focus, setFocus] = useState<string[]>(["Komposisi"]);
  const [rooms, setRooms] = useState<string[]>(user?.rooms.slice(0, 1) ?? ["ilustrasi-karakter"]);
  const [jam, setJam] = useState<string | null>(sp.get("jam"));
  const [ai, setAi] = useState<"none" | "assisted" | null>(null);
  const [saved, setSaved] = useState<"idle" | "saving" | "saved">("idle");
  const [phase, setPhase] = useState<"edit" | "analyzing" | "done">("edit");
  const [analysis, setAnalysis] = useState<{ rasa: RasaVector; palette: string[] } | null>(null);
  const [drag, setDrag] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // Autosave draf
  useEffect(() => {
    if (!title && !desc) return;
    setSaved("saving");
    const t = window.setTimeout(() => {
      try {
        localStorage.setItem("zavora-draft", JSON.stringify({ title, desc, craft }));
      } catch {}
      setSaved("saved");
    }, 700);
    return () => window.clearTimeout(t);
  }, [title, desc, craft]);

  const onFile = (f: File) => {
    setFile(f);
    const fmt = detectFormat(f);
    setFormat(fmt);
    if (url) URL.revokeObjectURL(url);
    setUrl(URL.createObjectURL(f));
    if (!title) setTitle(f.name.replace(/\.[^.]+$/, "").replace(/[-_]/g, " "));
    if (fmt === "gelombang") setCraft("musik");
    if (fmt === "kanvas") setAlt("Ilustrasi dengan palet dominan yang akan dideteksi saat diunggah.");
  };

  const analyze = async () => {
    setPhase("analyzing");
    let result: { rasa: RasaVector; palette: string[] } | null = null;
    let thumb: string | null = null;
    try {
      if (file && url && file.type.startsWith("image/")) {
        const img = new Image();
        img.src = url;
        await img.decode();
        const c = document.createElement("canvas");
        const s = 96;
        c.width = s;
        c.height = Math.max(1, Math.round((img.height / img.width) * s));
        const g = c.getContext("2d")!;
        g.drawImage(img, 0, 0, c.width, c.height);
        result = rasaFromPixels(g.getImageData(0, 0, c.width, c.height).data);
        c.width = 480;
        c.height = Math.max(1, Math.round((img.height / img.width) * 480));
        g.drawImage(img, 0, 0, c.width, c.height);
        thumb = c.toDataURL("image/jpeg", 0.72);
      } else if (file && file.type.startsWith("audio/")) {
        const a = await rasaFromAudio(file);
        result = { rasa: a.rasa, palette: ["#2b1d3a", "#c46b5a", "#f2b880", "#f6e3c7", "#6b4e8a"] };
      }
    } catch {}
    if (!result) {
      const k = karya.find((x) => x.craft === craft) ?? karya[0];
      result = { rasa: k.rasa, palette: k.palette };
    }
    await new Promise((r) => setTimeout(r, 1400));
    setAnalysis(result);
    setPhase("done");
    completeStep("karya");
    addPost({ id: `p-${Date.now()}`, title: title.trim() || "Tanpa judul", format, craft, thumb, palette: result.palette, at: Date.now() });
  };

  const publish = () => run({ type: "gabung-ruang", slug: rooms[0] ?? "ilustrasi-karakter", name: ruang.find((r) => r.slug === rooms[0])?.name ?? "Ilustrasi Karakter" }, analyze);

  const ready = (file || kind !== "karya") && title.trim() && ai;

  if (phase !== "edit") return <Result phase={phase} analysis={analysis} url={url} format={format} title={title} craft={craft} rooms={rooms} />;

  return (
    <div className="mx-auto max-w-[1100px]">
      <Eyebrow>Buat</Eyebrow>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <h1 className="heading-1">Bagikan sesuatu yang kamu buat</h1>
        <span className="text-[13px] text-muted" aria-live="polite">{saved === "saving" ? "Menyimpan…" : saved === "saved" ? "Tersimpan ✓" : "Draf otomatis tersimpan"}</span>
      </div>
      <div className="mt-5 overflow-x-auto no-scrollbar">
        <Segmented label="Jenis posting" value={kind} onChange={setKind} options={[{ value: "karya", label: "Karya" }, { value: "jejak", label: "Jejak" }, { value: "catatan", label: "Catatan" }, { value: "crew", label: "Crew" }, { value: "belajar", label: "Minta belajar" }, { value: "peluang", label: "Peluang" }]} />
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {kind === "karya" || kind === "jejak" ? (
            <div
              onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
              onDragLeave={() => setDrag(false)}
              onDrop={(e) => { e.preventDefault(); setDrag(false); const f = e.dataTransfer.files[0]; if (f) onFile(f); }}
              className={cn("relative flex min-h-[220px] flex-col items-center justify-center rounded-[var(--radius-lg)] border-2 border-dashed p-6 text-center transition-colors", drag ? "border-accent bg-tint" : "border-line-strong bg-surface")}
            >
              <input ref={inputRef} type="file" className="sr-only" accept="image/*,audio/*,video/*,.pdf,.cbz,.zip,.glb,.gltf,.fbx,.obj,.ifc,.txt,.md" onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
              {file ? (
                <div className="flex w-full items-center gap-4 text-left">
                  {file.type.startsWith("image/") && url ? <img src={url} alt="" className="h-20 w-20 rounded-lg object-cover" /> : <span className="flex h-20 w-20 items-center justify-center rounded-lg bg-tint text-accent"><FileAudio className="h-8 w-8" /></span>}
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold">{file.name}</p>
                    <p className="tabular text-[13px] text-muted">{(file.size / 1024 / 1024).toFixed(1)} MB · terdeteksi: <b className="text-accent">{FORMAT_LABEL[format]}</b></p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {(format === "kanvas" || format === "cetak" ? (["kanvas", "cetak"] as KaryaFormat[]) : [format]).map((f) => (
                        <Chip key={f} as="button" active={format === f} onClick={() => setFormat(f)}>Wajah {FORMAT_LABEL[f]}</Chip>
                      ))}
                    </div>
                  </div>
                  <Button variant="ghost" size="sm" onClick={() => inputRef.current?.click()}>Ganti</Button>
                </div>
              ) : (
                <>
                  <UploadCloud className="h-9 w-9 text-accent" />
                  <p className="mt-3 text-[16px] font-semibold">Seret file ke sini</p>
                  <p className="mt-1 text-[13.5px] text-muted">Gambar, audio, video, PDF/CBZ (buku), GLB/FBX/IFC (3D & rumah). Formatnya kami deteksi.</p>
                  <Button className="mt-4" variant="secondary" icon={<ImagePlus className="h-4 w-4" />} onClick={() => inputRef.current?.click()}>Pilih file</Button>
                  <p className="mt-3 text-[12px] text-faint">EXIF lokasi dihapus otomatis. Analisis rasa berjalan di perangkatmu.</p>
                </>
              )}
            </div>
          ) : (
            <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-5 text-[14px] text-muted">
              {kind === "crew" ? "Tulis satu kalimat niat; Zavai bisa memecahnya jadi slot peran." : kind === "belajar" ? "Mulai dengan “Ajarin aku …”. Orang lain bisa menandai “aku juga mau”." : kind === "peluang" ? "Akun Organisasi bisa memposting peluang dengan alur Challenge → Trial → Kerja Bareng." : "Catatan ringan untuk Ruang atau profilmu."}
            </div>
          )}

          <label className="block">
            <span className="text-[13px] font-semibold">Judul</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={kind === "belajar" ? "Ajarin aku…" : "Beri nama karyamu"} className="mt-1.5 h-12 w-full rounded-[var(--radius-sm)] border border-line bg-surface px-4 text-[15px] outline-none focus:border-accent" />
          </label>
          <label className="block">
            <span className="text-[13px] font-semibold">Cerita di baliknya</span>
            <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={4} placeholder="Apa yang ingin kamu tangkap? Apa yang masih membuatmu bingung?" className="mt-1.5 w-full resize-none rounded-[var(--radius-sm)] border border-line bg-surface p-4 text-[15px] outline-none focus:border-accent" />
          </label>
          {file?.type.startsWith("image/") && (
            <label className="block">
              <span className="flex items-center gap-2 text-[13px] font-semibold">Alt text <span className="font-normal text-muted">· wajib untuk aksesibilitas</span> <Sparkles className="h-3.5 w-3.5 text-accent" /></span>
              <input value={alt} onChange={(e) => setAlt(e.target.value)} className="mt-1.5 h-11 w-full rounded-[var(--radius-sm)] border border-line bg-surface px-4 text-[14px] outline-none focus:border-accent" />
              <span className="mt-1 block text-[12px] text-faint">Saran otomatis · silakan sunting. Dirapikan dengan AI, disetujui kamu.</span>
            </label>
          )}
          <div>
            <p className="text-[13px] font-semibold">Craft</p>
            <div className="mt-2 flex flex-wrap gap-1.5">{CRAFT_CHIPS.map((c) => <Chip key={c.id} as="button" active={craft === c.id} onClick={() => setCraft(c.id)}>{c.label}</Chip>)}</div>
          </div>

          <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-5">
            <div className="flex items-center justify-between gap-4">
              <div><p className="font-semibold">Aku mau kritik</p><p className="text-[13px] text-muted">Karyamu masuk antrean kritik terstruktur Ruang.</p></div>
              <Switch on={wantsCritique} onChange={setWantsCritique} label="Aku mau kritik" />
            </div>
            <AnimatePresence>
              {wantsCritique && (
                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {(craft === "musik" ? ["Mixing", "Low end", "Aransemen", "Vokal"] : ["Komposisi", "Warna", "Anatomi", "Cahaya", "Cerita"]).map((f) => (
                      <Chip key={f} as="button" active={focus.includes(f)} onClick={() => setFocus((x) => (x.includes(f) ? x.filter((y) => y !== f) : [...x, f]))}>{f}</Chip>
                    ))}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          <div>
            <p className="text-[13px] font-semibold">Bagikan ke Ruang</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {ruang.slice(0, 6).map((r) => <Chip key={r.slug} as="button" active={rooms.includes(r.slug)} onClick={() => setRooms((x) => (x.includes(r.slug) ? x.filter((y) => y !== r.slug) : [...x, r.slug]))}>{r.name}</Chip>)}
            </div>
          </div>
          <div className="flex items-center justify-between rounded-[var(--radius-lg)] border border-line bg-surface p-5">
            <div><p className="font-semibold">Entri Jam #{jams[0].number} · {jams[0].theme}</p><p className="text-[13px] text-muted">Masuk galeri entri & bisa di-vote.</p></div>
            <Switch on={jam === jams[0].slug} onChange={(v) => setJam(v ? jams[0].slug : null)} label="Entri Jam" />
          </div>

          <fieldset className="rounded-[var(--radius-lg)] border border-line bg-surface p-5">
            <legend className="px-1 text-[13px] font-semibold">Label AI <span className="text-danger">*</span> <span className="font-normal text-muted">· wajib dijawab jujur</span></legend>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {([["none", "Tanpa AI generatif", "Dibuat sepenuhnya oleh manusia"], ["assisted", "Dibantu AI", "Mis. referensi, upscaling, atau kode dibantu"]] as const).map(([v, l, s]) => (
                <label key={v} className={cn("flex cursor-pointer items-start gap-3 rounded-2xl border p-3.5", ai === v ? "border-accent bg-tint" : "border-line")}>
                  <input type="radio" name="ai" checked={ai === v} onChange={() => setAi(v)} className="mt-1 accent-[var(--accent)]" />
                  <span><span className="block text-[14px] font-semibold">{l}</span><span className="text-[12.5px] text-muted">{s}</span></span>
                </label>
              ))}
            </div>
          </fieldset>
        </div>

        <aside className="lg:sticky lg:top-20 lg:h-fit">
          <p className="eyebrow text-muted">Pratinjau di feed · wajah {FORMAT_LABEL[format]}</p>
          <div className="mt-3 overflow-hidden rounded-[var(--radius-lg)] border border-line bg-surface">
            <div className="flex items-center gap-3 p-4">
              <Avatar handle={DEMO_HANDLE} size={34} />
              <div className="text-[13px]"><b>{user?.name ?? "Kamu"}</b> <span className="text-muted">· {CRAFT_LABEL[craft]} · baru saja</span></div>
              {jam && <span className="ml-auto rounded-full bg-tint px-2 py-0.5 text-[11px] font-semibold text-accent-soft-fg">Jam #47</span>}
            </div>
            <div className="px-4">
              {format === "cetak" ? (
                <div className="rounded-xl bg-deep p-4"><div className="border-[5px] border-white">{url ? <img src={url} alt={alt} className="block w-full" /> : <div className="aspect-[3/2] bg-white/10" />}</div></div>
              ) : format === "gelombang" ? (
                <div className="rounded-xl border border-line p-4">
                  <p className="font-semibold">{title || "Judul lagu"}</p>
                  {url && <audio src={url} controls className="mt-3 w-full" />}
                </div>
              ) : (
                <div className="rounded-xl bg-sunken p-3">{url && file?.type.startsWith("image/") ? <img src={url} alt={alt} className="block w-full rounded-[4px] shadow-md" /> : <div className="flex aspect-[4/5] items-center justify-center rounded-[4px] border border-dashed border-line-strong text-[13px] text-faint">Karyamu tampil di sini, rasio asli</div>}</div>
              )}
            </div>
            <div className="p-4">
              <p className="font-semibold">{title || "Judul karya"}</p>
              {wantsCritique && <p className="mt-1 text-[12.5px] font-semibold text-accent">Minta kritik: {focus.join(", ")}</p>}
              {ai === "assisted" && <span className="mt-2 inline-block rounded bg-sunken px-1.5 py-0.5 text-[11px] text-muted">dibantu AI</span>}
            </div>
          </div>
          <Button size="lg" className="mt-4 w-full" disabled={!ready} onClick={publish}>Tayangkan</Button>
          {!ready && <p className="mt-2 text-center text-[12px] text-faint">{!file && kind === "karya" ? "Unggah file dulu" : !title.trim() ? "Isi judul" : "Jawab label AI"}</p>}
        </aside>
      </div>
    </div>
  );
}

/** Setelah tayang: Vektor Rasa, rekomendasi Ruang, dan 3 manusia untuk menyapa (Sambutan Pintar). */
function Result({ phase, analysis, url, format, title, craft, rooms }: { phase: "analyzing" | "done"; analysis: { rasa: RasaVector; palette: string[] } | null; url: string | null; format: KaryaFormat; title: string; craft: Craft; rooms: string[] }) {
  const greeters = useMemo(() => {
    return creators
      .filter((c) => !c.isNew && c.handle !== DEMO_HANDLE)
      .map((c) => ({ c, s: (c.crafts.includes(craft) ? 3 : 0) + Math.min(2, c.signal.kritikBerguna / 40) + (c.signal.host ? 1 : 0) }))
      .sort((a, b) => b.s - a.s)
      .slice(0, 3)
      .map(({ c }, i) => ({ c, why: [c.crafts.includes(craft) ? `craft sama (${CRAFT_LABEL[craft]})` : "lintas disiplin", `${c.signal.kritikBerguna} kritik berguna`, i === 0 ? "beban sambutan minggu ini rendah" : "aktif hari ini"] }));
  }, [craft]);
  const matches = useMemo(() => {
    if (!analysis) return [];
    return karya
      .filter((k) => k.craft !== craft)
      .map((k) => ({ k, s: cosine(analysis.rasa, k.rasa) }))
      .sort((a, b) => b.s - a.s)
      .slice(0, 3);
  }, [analysis, craft]);
  const room = ruang.find((r) => r.slug === rooms[0]);

  return (
    <div className="mx-auto max-w-[900px]">
      <AnimatePresence mode="wait">
        {phase === "analyzing" ? (
          <motion.div key="a" exit={{ opacity: 0 }} className="flex min-h-[60vh] flex-col items-center justify-center text-center">
            <Loader2 className="h-8 w-8 animate-spin text-accent" />
            <p className="mt-4 heading-2">Karyamu sedang tayang…</p>
            <ul className="mt-4 space-y-1 text-[14px] text-muted">
              <li>Menghapus EXIF lokasi ✓</li>
              <li>Menghitung Spektrum Rasa di perangkatmu…</li>
              <li>Mencari 3 orang yang tepat untuk menyapa…</li>
            </ul>
          </motion.div>
        ) : (
          <motion.div key="d" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-full bg-accent text-on-accent"><Check className="h-5 w-5" /></span>
              <div>
                <h1 className="heading-2">Karyamu sudah tayang.</h1>
                <p className="text-[14px] text-muted">Ruang {room?.name} akan melihatnya. Dijamin dibalas manusia dalam 24 jam.</p>
              </div>
            </div>

            <div className="mt-8 grid gap-4 md:grid-cols-[240px_1fr]">
              <div className="overflow-hidden rounded-[var(--radius-lg)] bg-sunken p-3">
                {url && format !== "gelombang" ? <img src={url} alt={title} className="w-full rounded" /> : <Artwork scene="dusk-field" seed={7} palette={analysis?.palette ?? []} ratio={1} className="w-full rounded" />}
                <p className="mt-2 truncate text-[13px] font-semibold">{title}</p>
                <div className="mt-2 flex gap-1">{analysis?.palette.map((c) => <span key={c} className="h-4 w-4 rounded-full ring-1 ring-black/5" style={{ background: c }} />)}</div>
              </div>
              <div className="rounded-[var(--radius-lg)] border border-line bg-surface p-5">
                <p className="eyebrow text-muted">Vektor Rasa · dihitung di perangkatmu</p>
                <ul className="mt-4 grid gap-x-6 gap-y-2 sm:grid-cols-2">
                  {analysis &&
                    [...RASA_DIMS].sort((a, b) => analysis.rasa[b] - analysis.rasa[a]).slice(0, 8).map((d, i) => (
                      <li key={d} className="flex items-center gap-3 text-[13px]">
                        <span className="w-24 shrink-0">{rasaLabel(d)}</span>
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-sunken">
                          <motion.span className="block h-full rounded-full bg-accent" initial={{ width: 0 }} animate={{ width: `${Math.round(analysis.rasa[d] * 100)}%` }} transition={{ delay: i * 0.06, duration: 0.7 }} />
                        </span>
                        <span className="tabular w-8 text-right text-muted">{Math.round(analysis.rasa[d] * 100)}</span>
                      </li>
                    ))}
                </ul>
                <p className="mt-3 text-[11.5px] text-faint">Setiap dimensi bernama, jadi setiap rekomendasi bisa dijelaskan. Bisa dimatikan per karya.</p>
              </div>
            </div>

            <section className="mt-6 rounded-[var(--radius-lg)] border border-accent/25 bg-[linear-gradient(170deg,var(--surface-tint),var(--surface)_60%)] p-6">
              <p className="flex items-center gap-2 font-semibold"><Sparkles className="h-4 w-4 text-accent" /> Sambutan Pintar: AI tidak membalas. AI memilih manusia yang tepat.</p>
              <ul className="mt-4 grid gap-3 sm:grid-cols-3">
                {greeters.map(({ c, why }, i) => (
                  <motion.li key={c.handle} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.15 }} className="rounded-2xl border border-line bg-surface p-4">
                    <div className="flex items-center gap-3"><Avatar handle={c.handle} size={38} /><div><p className="font-semibold">{c.name}</p><p className="text-[12px] text-muted">{c.role} · {c.city}</p></div></div>
                    <ul className="mt-3 space-y-0.5 text-[12px] text-muted">{why.map((w) => <li key={w}>• {w}</li>)}</ul>
                    <p className="mt-3 text-[12px] font-semibold text-success">Notifikasi terkirim · akan menyapa</p>
                  </motion.li>
                ))}
              </ul>
            </section>

            {matches.length > 0 && (
              <section className="mt-6 rounded-[var(--radius-lg)] border border-line bg-surface p-6">
                <p className="font-semibold">Karyamu sudah bersilangan dengan…</p>
                <ul className="mt-4 grid gap-3 sm:grid-cols-3">
                  {matches.map(({ k, s }) => (
                    <li key={k.id}>
                      <Link href={`/k/${k.id}`} className="flex items-center gap-3 rounded-2xl border border-line p-3 hover:border-line-strong">
                        <span className="h-12 w-12 shrink-0 overflow-hidden rounded-lg"><KaryaArt karya={k} ratio={1} fit="cover" className="h-full w-full" grain={false} /></span>
                        <span className="min-w-0"><span className="block truncate text-[13.5px] font-semibold">{k.title}</span><span className="block truncate text-[12px] text-muted">{CRAFT_LABEL[k.craft]} · {findCreator(k.owner)?.name} · {Math.round(s * 100)}%</span></span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-[12px] text-muted">Rasa karyamu: {analysis ? topDims(analysis.rasa).map(rasaLabel).join(", ") : ""}</p>
              </section>
            )}
            <div className="mt-8 flex flex-wrap gap-2">
              <ButtonLink href="/beranda">Ke beranda</ButtonLink>
              <ButtonLink href={`/ruang/${rooms[0] ?? "ilustrasi-karakter"}`} variant="outline">Buka Ruang {room?.name}</ButtonLink>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
