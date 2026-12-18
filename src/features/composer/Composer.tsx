"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, ArrowRight, Check, Clapperboard, FileAudio, FileText, ImagePlus, Loader2, Lock, Music2, ShieldCheck, Sparkles, UploadCloud, X } from "lucide-react";
import { Artwork } from "@/components/art/Artwork";
import { KaryaArt } from "@/components/art/KaryaArt";
import { Avatar, Chip, Eyebrow } from "@/components/ui/primitives";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { Burst } from "@/components/ui/motion";
import { jams, ruang } from "@/lib/data/community";
import { creators, findCreator } from "@/lib/data/creators";
import { karya } from "@/lib/data/karya";
import { registerKarya } from "@/lib/data/registry";
import { CRAFT_CHIPS, CRAFT_LABEL, FORMAT_LABEL } from "@/lib/core/labels";
import { cosine, rasaLabel, topDims } from "@/lib/core/rasa";
import { RASA_DIMS, type Craft, type Karya, type KaryaFormat, type Protection, type RasaVector } from "@/lib/core/types";
import { useAuthAction } from "@/lib/stores/intent";
import { useMyHandle, useSession } from "@/lib/stores/session";
import { cn } from "@/lib/utils";
import { detectFormat, fetchUploadStatus, loadDraftFile, prepareAudio, prepareImage, prepareVideo, saveDraftFile, titleFromFile, uploadBlob, uploadDirect, type Prepared, type UploadStatus } from "./process";

type Kind = "karya" | "jejak" | "catatan" | "crew" | "belajar" | "peluang";
/**
 * status = perjalanan berkas ke penyimpanan. Jalur langsung (S3) punya tahap
 * kedua di server: processing pending → ready | rejected | failed (Lambda).
 */
type Upload = { status: "idle" | "uploading" | "done" | "error"; progress: number; keys: Record<string, string>; error?: string; assetId?: string; processing?: UploadStatus["status"]; reason?: string | null };

/** Kode penolakan Lambda → kalimat untuk kreator. */
const REJECT_COPY: Record<string, string> = {
  "mime-mismatch": "Isi berkas tidak sesuai jenisnya. Coba ekspor ulang.",
  "too-long": "Durasinya terlalu panjang (video maks 10 menit).",
  corrupt: "Berkasnya rusak atau tidak bisa dibaca.",
  timeout: "Pemrosesan terlalu lama. Coba unggah lagi.",
};

const ACCEPT = "image/*,audio/*,video/*,.pdf,.cbz,.zip,.glb,.gltf,.fbx,.obj,.ifc,.txt,.md";
const CRAFT_FOR: Partial<Record<KaryaFormat, Craft>> = { gelombang: "musik", layar: "film", alas: "3d", dunia: "arsitektur", halaman: "tulisan", buku: "komik" };
const FIELD = "w-full rounded-sm border border-line bg-surface px-3.5 text-[14px] outline-none transition-[border-color,box-shadow] duration-200 placeholder:text-faint focus:border-accent focus:shadow-[0_0_0_3px_var(--focus-ring)]";

function Switch({ on, onChange, label }: { on: boolean; onChange: (v: boolean) => void; label: string }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} onClick={() => onChange(!on)} className={cn("relative h-6 w-10 shrink-0 rounded-full transition-colors duration-200", on ? "bg-accent" : "bg-line-strong")}>
      <motion.span layout transition={{ type: "spring", stiffness: 500, damping: 30 }} className={cn("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow", on ? "right-0.5" : "left-0.5")} />
    </button>
  );
}

/** Kalimat alt otomatis dari hasil analisis; kreator tinggal menyunting. */
function altFrom(craft: Craft, rasa: RasaVector) {
  return `${CRAFT_LABEL[craft]} bernuansa ${topDims(rasa).slice(0, 2).map(rasaLabel).join(" dan ").toLowerCase()}.`;
}

export function Composer() {
  const sp = useSearchParams();
  const user = useSession((s) => s.user);
  const mode = useSession((s) => s.mode);
  const me = useMyHandle();
  const completeStep = useSession((s) => s.completeStep);
  const addPost = useSession((s) => s.addPost);
  const run = useAuthAction();
  const live = mode === "live";
  const direct = useSession((s) => !!s.providers.directUpload);

  const [kind, setKind] = useState<Kind>("karya");
  const [file, setFile] = useState<File | null>(null);
  const [prep, setPrep] = useState<Prepared | null>(null);
  const [preparing, setPreparing] = useState(false);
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
  const [protection, setProtection] = useState<Protection>({ watermark: true, allowDownload: false, aiTraining: false });
  const [saved, setSaved] = useState<"idle" | "saving" | "saved">("idle");
  const [phase, setPhase] = useState<"edit" | "publishing" | "done">("edit");
  const [upload, setUpload] = useState<Upload>({ status: "idle", progress: 0, keys: {} });
  const uploadRef = useRef(upload);
  useEffect(() => {
    uploadRef.current = upload;
  }, [upload]);
  const [published, setPublished] = useState<Karya | null>(null);
  // Karya sudah disimpan, media masih diproses Lambda: tayang otomatis saat siap.
  const [waitingMedia, setWaitingMedia] = useState(false);
  const [dup, setDup] = useState<{ id: string; title: string; owner: string; message: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);
  const titleTouched = useRef(false);

  // Draf teks otomatis tersimpan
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

  const onFile = useCallback(
    (f: File, opts?: { restored?: boolean }) => {
      setFile(f);
      setError(null);
      setDup(null);
      const fmt = detectFormat(f);
      setFormat(fmt);
      if (!titleTouched.current) setTitle(titleFromFile(f.name));
      const auto = CRAFT_FOR[fmt];
      if (auto) setCraft(auto);
      if (!opts?.restored) void saveDraftFile(f);
      window.setTimeout(() => titleRef.current?.focus({ preventScroll: true }), 300);
    },
    [],
  );

  // Kembali dari login atau muat ulang: berkas draf dipulihkan.
  useEffect(() => {
    let alive = true;
    loadDraftFile().then((f) => {
      if (alive && f && !file) onFile(f, { restored: true });
    });
    try {
      const d = JSON.parse(localStorage.getItem("zavora-draft") ?? "null") as { title?: string; desc?: string } | null;
      if (d?.title) {
        titleTouched.current = true;
        setTitle(d.title);
      }
      if (d?.desc) setDesc(d.desc);
    } catch {}
    return () => {
      alive = false;
    };
    // sekali saat dibuka
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Analisis di perangkat: langsung saat berkas dipilih, tidak menunggu tombol tayang.
  const mark = protection.watermark ? me : undefined;
  useEffect(() => {
    if (!file) return;
    let alive = true;
    setPreparing(true);
    const fmt = detectFormat(file);
    const job = fmt === "kanvas" ? prepareImage(file, { watermark: mark }) : fmt === "gelombang" ? prepareAudio(file) : fmt === "layar" ? prepareVideo(file, { watermark: mark }) : Promise.resolve<Prepared | null>(null);
    job
      .catch(() => null)
      .then((p) => {
        if (!alive) return;
        setPrep((old) => {
          if (old?.previewUrl && old.previewUrl !== p?.previewUrl) URL.revokeObjectURL(old.previewUrl);
          return p ?? { format: fmt, rasa: karya[0].rasa, palette: karya[0].palette, ratio: 1, previewUrl: URL.createObjectURL(file) };
        });
        if (p && fmt === "kanvas") setAlt((a) => a || altFrom(CRAFT_FOR[fmt] ?? craft, p.rasa));
        setPreparing(false);
      });
    return () => {
      alive = false;
    };
    // craft hanya dipakai untuk kalimat alt awal
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file, mark]);

  // Unggah langsung ke S3 (pipeline Lambda): berkas asli, tanda air dibuat di server.
  // Mengubah pilihan tanda air mengulang unggahan (metadata ikut ditandatangani).
  const watermark = protection.watermark;
  useEffect(() => {
    if (!live || !user || !file || !direct) return;
    const ctrl = new AbortController();
    setUpload({ status: "uploading", progress: 0, keys: {} });
    uploadDirect(file, { watermark }, (p) => setUpload((u) => ({ ...u, progress: p })), ctrl.signal)
      .then(({ assetId }) => setUpload({ status: "done", progress: 1, keys: {}, assetId, processing: "pending" }))
      .catch((e: unknown) => {
        if (!ctrl.signal.aborted) setUpload({ status: "error", progress: 0, keys: {}, error: e instanceof Error ? e.message : "Unggah gagal" });
      });
    return () => ctrl.abort();
  }, [live, user, file, direct, watermark]);

  // Tahap server: pantau sampai Lambda selesai (±2 dtk sekali).
  const assetId = upload.assetId;
  const processing = upload.processing;
  useEffect(() => {
    if (!assetId || processing !== "pending") return;
    const ctrl = new AbortController();
    const t = window.setInterval(async () => {
      const st = await fetchUploadStatus(assetId, ctrl.signal);
      if (!st || st.status === "pending") return;
      setUpload((u) => (u.assetId === assetId ? { ...u, processing: st.status, reason: st.reason } : u));
      if (st.dup && st.status === "ready" && !st.karyaId) setDup({ ...st.dup, message: "Karya ini sangat mirip dengan karya yang sudah tayang." });
    }, 2000);
    return () => {
      window.clearInterval(t);
      ctrl.abort();
    };
  }, [assetId, processing]);

  // Unggah di latar belakang (akun sungguhan, tanpa AWS): turunan dari browser ke /api/v1/upload.
  useEffect(() => {
    if (!live || !user || !file || !prep || direct) return;
    const ctrl = new AbortController();
    const parts: [string, Blob][] = [];
    if (prep.display) parts.push(["display", prep.display]);
    if (prep.thumb) parts.push(["thumb", prep.thumb]);
    if (prep.format === "gelombang") parts.push(["audio", file]);
    else if (prep.format === "layar") parts.push(["video", file]);
    else if (!prep.display) parts.push(["file", file]);
    const total = parts.reduce((n, [, b]) => n + b.size, 0) || 1;
    setUpload({ status: "uploading", progress: 0, keys: {} });
    (async () => {
      let batch: string | null = null;
      let sent = 0;
      const keys: Record<string, string> = {};
      for (const [variant, data] of parts) {
        const res = await uploadBlob(data, variant, batch, (p) => setUpload((u) => ({ ...u, progress: (sent + p * data.size) / total })), ctrl.signal);
        batch = res.batch;
        keys[variant] = res.key;
        sent += data.size;
      }
      setUpload({ status: "done", progress: 1, keys });
    })().catch((e: unknown) => {
      if (!ctrl.signal.aborted) setUpload({ status: "error", progress: 0, keys: {}, error: e instanceof Error ? e.message : "Unggah gagal" });
    });
    return () => ctrl.abort();
  }, [live, user, file, prep, direct]);

  // Seret ke mana saja di halaman & tempel gambar dari clipboard.
  useEffect(() => {
    if (kind !== "karya" && kind !== "jejak") return;
    let depth = 0;
    const hasFiles = (e: DragEvent) => !!e.dataTransfer && [...e.dataTransfer.types].includes("Files");
    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth++;
      setDragging(true);
    };
    const leave = () => {
      depth = Math.max(0, depth - 1);
      if (!depth) setDragging(false);
    };
    const over = (e: DragEvent) => hasFiles(e) && e.preventDefault();
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragging(false);
      const f = e.dataTransfer?.files[0];
      if (f) onFile(f);
    };
    const paste = (e: ClipboardEvent) => {
      const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith("image/"));
      if (!f) return;
      e.preventDefault();
      onFile(new File([f], f.name === "image.png" ? "Tempelan.png" : f.name, { type: f.type }));
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragleave", leave);
    window.addEventListener("dragover", over);
    window.addEventListener("drop", drop);
    window.addEventListener("paste", paste);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("dragover", over);
      window.removeEventListener("drop", drop);
      window.removeEventListener("paste", paste);
    };
  }, [kind, onFile]);

  const clearFile = () => {
    if (prep?.previewUrl) URL.revokeObjectURL(prep.previewUrl);
    setFile(null);
    setPrep(null);
    setUpload({ status: "idle", progress: 0, keys: {} });
    void saveDraftFile(null);
  };

  const needsFile = kind === "karya";
  const steps = [!!file || !needsFile, !!title.trim(), !!ai];
  const ready = steps.every(Boolean);
  const current = steps.findIndex((s) => !s);

  const finishLocal = (thumb: string | null, palette: string[]) => {
    completeStep("karya");
    addPost({ id: `p-${Date.now()}`, title: title.trim() || "Tanpa judul", format, craft, thumb, palette, at: Date.now() });
    try {
      localStorage.removeItem("zavora-draft");
    } catch {}
    void saveDraftFile(null);
  };

  const publishLive = async (confirmOriginal = false) => {
    setPhase("publishing");
    setError(null);
    // Unggahan latar belakang mungkin belum selesai: tunggu sebentar.
    let keys: Record<string, string> = {};
    if (file) {
      const start = Date.now();
      while (Date.now() - start < 120_000) {
        const u = uploadRef.current;
        if (u.status === "done") {
          keys = u.keys;
          break;
        }
        if (u.status === "error") {
          setPhase("edit");
          setError(u.error ?? "Unggah gagal. Coba pilih berkas lagi.");
          return;
        }
        if (u.processing === "rejected" || u.processing === "failed") {
          setPhase("edit");
          setError(REJECT_COPY[u.reason ?? ""] ?? "Berkas ini tidak bisa diproses. Coba berkas lain.");
          return;
        }
        await new Promise((r) => setTimeout(r, 250));
      }
    }
    const res = await fetch("/api/v1/karya", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        title: title.trim(),
        description: desc.trim(),
        format,
        craft,
        ruang: rooms[0] ?? null,
        jam,
        wantsCritique,
        critiqueFocus: wantsCritique ? focus : [],
        aiLabel: ai,
        rasa: RASA_DIMS.map((d) => Number((prep?.rasa[d] ?? 0.1).toFixed(4))),
        palette: prep?.palette ?? [],
        ratio: prep?.ratio ?? 1,
        alt,
        durationSec: prep?.durationSec,
        ...(uploadRef.current.assetId ? { assetId: uploadRef.current.assetId } : { media: keys }),
        sha256: prep?.sha256,
        phash: prep?.phash,
        width: prep?.width,
        height: prep?.height,
        protection,
        confirmOriginal,
      }),
    }).catch(() => null);
    const data = (await res?.json().catch(() => ({}))) as { karya?: Karya; status?: "processing" | "published"; error?: string; match?: { id: string; title: string; owner: string }; message?: string };
    if (res?.status === 409 && data.match) {
      setPhase("edit");
      setDup({ ...data.match, message: data.message ?? "" });
      return;
    }
    if (!res?.ok || !data.karya) {
      setPhase("edit");
      setError(data.error ?? "Belum bisa menayangkan. Coba lagi sebentar.");
      return;
    }
    registerKarya([data.karya]);
    setPublished(data.karya);
    setWaitingMedia(data.status === "processing");
    finishLocal(data.karya.media?.src?.thumb ?? null, data.karya.palette);
    setPhase("done");
  };

  const publishDemo = async () => {
    setPhase("publishing");
    let thumb: string | null = null;
    if (prep?.thumb) {
      thumb = await new Promise<string>((r) => {
        const fr = new FileReader();
        fr.onload = () => r(String(fr.result));
        fr.readAsDataURL(prep.thumb!);
      });
    }
    await new Promise((r) => setTimeout(r, 1200));
    finishLocal(thumb, prep?.palette ?? karya[0].palette);
    setPhase("done");
  };

  const publish = () => {
    if (!ready) return;
    const room = ruang.find((r) => r.slug === rooms[0]);
    run({ type: "gabung-ruang", slug: rooms[0] ?? "ilustrasi-karakter", name: room?.name ?? "Ilustrasi Karakter" }, () => void (live ? publishLive() : publishDemo()));
  };

  // ⌘/Ctrl + Enter untuk tayang
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "Enter" && phase === "edit") publish();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  useEffect(() => () => {
    if (prep?.posterUrl) URL.revokeObjectURL(prep.posterUrl);
  }, [prep]);

  if (phase !== "edit")
    return <Result phase={phase === "publishing" ? "analyzing" : "done"} prep={prep} format={format} title={title} craft={craft} rooms={rooms} published={published} uploading={upload.status === "uploading" ? upload.progress : null} serverMedia={waitingMedia ? (upload.processing ?? "pending") : null} />;

  const previewUrl = prep?.previewUrl ?? null;
  const isImage = !!file?.type.startsWith("image/");
  const hint = !steps[0] ? "Mulai dengan menyeret karyamu ke halaman ini" : !steps[1] ? "Beri judul. Kami sudah coba isi dari nama berkas" : !steps[2] ? "Satu pertanyaan jujur: pakai AI generatif?" : "Siap tayang. Tekan Tayangkan atau Ctrl + Enter";

  return (
    <div className="mx-auto max-w-[1080px]">
      <AnimatePresence>{dragging && <DropOverlay />}</AnimatePresence>
      <AnimatePresence>{dup && <DupDialog match={dup} onClose={() => setDup(null)} onConfirm={() => { setDup(null); void publishLive(true); }} />}</AnimatePresence>

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <Eyebrow>Buat</Eyebrow>
          <h1 className="heading-1 mt-2">Bagikan yang kamu buat</h1>
        </div>
        <span className="text-[12px] text-muted" aria-live="polite">{saved === "saving" ? "Menyimpan…" : saved === "saved" ? "Tersimpan ✓" : "Draf otomatis tersimpan"}</span>
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="max-w-full overflow-x-auto no-scrollbar">
          <Segmented size="sm" label="Jenis posting" value={kind} onChange={setKind} options={[{ value: "karya", label: "Karya" }, { value: "jejak", label: "Jejak" }, { value: "catatan", label: "Catatan" }, { value: "crew", label: "Crew" }, { value: "belajar", label: "Minta belajar" }, { value: "peluang", label: "Peluang" }]} />
        </div>
        <StepRail steps={steps} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-4">
          {/* 1 · Karya */}
          <Section n={1} title="Karyamu" done={steps[0]} active={current === 0}>
            {kind === "karya" || kind === "jejak" ? (
              <>
                <input ref={inputRef} type="file" className="sr-only" accept={ACCEPT} onChange={(e) => e.target.files?.[0] && onFile(e.target.files[0])} />
                <AnimatePresence mode="wait" initial={false}>
                  {file ? (
                    <motion.div key="file" initial={{ opacity: 0, scale: 0.98 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.98 }} transition={{ duration: 0.25 }} className="flex items-center gap-3.5">
                      <div className="relative h-[72px] w-[72px] shrink-0 overflow-hidden rounded-sm bg-tint">
                        {isImage && previewUrl ? (
                          <img src={previewUrl} alt="" className="h-full w-full object-cover" />
                        ) : (
                          <span className="flex h-full w-full items-center justify-center text-accent">{format === "gelombang" ? <FileAudio className="h-7 w-7" /> : format === "layar" ? <Clapperboard className="h-7 w-7" /> : <FileText className="h-7 w-7" />}</span>
                        )}
                        {preparing && <ScanLine />}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[14px] font-semibold">{file.name}</p>
                        <p className="tabular text-[12px] text-muted">
                          {(file.size / 1048576).toFixed(1)} MB · terdeteksi: <b className="text-accent">{FORMAT_LABEL[format]}</b>
                        </p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                          {(format === "kanvas" || format === "cetak" ? (["kanvas", "cetak"] as KaryaFormat[]) : [format]).map((f) => (
                            <Chip key={f} as="button" active={format === f} onClick={() => setFormat(f)}>Wajah {FORMAT_LABEL[f]}</Chip>
                          ))}
                          {prep && <Palette colors={prep.palette} />}
                        </div>
                        {live && user && <UploadBar upload={upload} />}
                      </div>
                      <div className="flex shrink-0 flex-col gap-1">
                        <Button variant="ghost" size="sm" onClick={() => inputRef.current?.click()}>Ganti</Button>
                        <button type="button" onClick={clearFile} className="text-[12px] font-semibold text-muted hover:text-danger">Hapus</button>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.button
                      key="empty"
                      type="button"
                      onClick={() => inputRef.current?.click()}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      className="group relative flex w-full flex-col items-center justify-center overflow-hidden rounded-md px-4 py-8 text-center"
                    >
                      <MarchingBorder />
                      <DropArt />
                      <span className="mt-4 text-[15px] font-semibold">Seret karyamu ke mana saja</span>
                      <span className="mt-1 text-[13px] text-muted">atau <span className="font-semibold text-accent">pilih berkas</span> · tempel gambar dengan Ctrl + V</span>
                      <span className="mt-3 text-[11px] text-faint">Gambar, audio, video, PDF/CBZ, GLB/IFC · formatnya kami kenali</span>
                    </motion.button>
                  )}
                </AnimatePresence>
                {error && (
                  <p role="alert" className="mt-3 flex items-center gap-2 rounded-sm bg-danger/10 px-3 py-2 text-[12px] font-medium text-danger">
                    <AlertTriangle className="h-3.5 w-3.5 shrink-0" /> {error}
                  </p>
                )}
              </>
            ) : (
              <p className="text-[13px] text-muted">
                {kind === "crew" ? "Tulis satu kalimat niat; Zavai bisa memecahnya jadi slot peran." : kind === "belajar" ? "Mulai dengan “Ajarin aku …”. Orang lain bisa menandai “aku juga mau”." : kind === "peluang" ? "Akun Organisasi bisa memposting peluang dengan alur Challenge → Trial → Kerja Bareng." : "Catatan ringan untuk Ruang atau profilmu."}
              </p>
            )}
          </Section>

          {/* 2 · Cerita */}
          <Section n={2} title="Ceritanya" done={steps[1]} active={current === 1}>
            <div className="space-y-3">
              <label className="block">
                <span className="text-[12px] font-semibold">Judul</span>
                <input
                  ref={titleRef}
                  value={title}
                  onChange={(e) => {
                    titleTouched.current = true;
                    setTitle(e.target.value);
                  }}
                  maxLength={140}
                  placeholder={kind === "belajar" ? "Ajarin aku…" : "Beri nama karyamu"}
                  className={cn(FIELD, "mt-1 h-10")}
                />
              </label>
              <label className="block">
                <span className="text-[12px] font-semibold">Cerita di baliknya <span className="font-normal text-faint">· opsional</span></span>
                <textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} placeholder="Apa yang ingin kamu tangkap? Apa yang masih membuatmu bingung?" className={cn(FIELD, "mt-1 resize-none py-2.5")} />
              </label>
              {isImage && (
                <label className="block">
                  <span className="flex items-center gap-1.5 text-[12px] font-semibold">Alt text <Sparkles className="h-3 w-3 text-accent" /> <span className="font-normal text-faint">· saran otomatis, silakan sunting</span></span>
                  <input value={alt} onChange={(e) => setAlt(e.target.value)} className={cn(FIELD, "mt-1 h-10")} />
                </label>
              )}
              <div>
                <p className="text-[12px] font-semibold">Craft</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">{CRAFT_CHIPS.map((c) => <Chip key={c.id} as="button" active={craft === c.id} onClick={() => setCraft(c.id)}>{c.label}</Chip>)}</div>
              </div>
            </div>
          </Section>

          {/* 3 · Tayang */}
          <Section n={3} title="Atur & tayang" done={steps[2]} active={current === 2}>
            <div className="space-y-3">
              <fieldset>
                <legend className="text-[12px] font-semibold">Label AI <span className="text-danger">*</span> <span className="font-normal text-faint">· wajib dijawab jujur</span></legend>
                <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                  {([["none", "Tanpa AI generatif", "Dibuat sepenuhnya oleh manusia"], ["assisted", "Dibantu AI", "Referensi, upscaling, atau kode dibantu"]] as const).map(([v, l, s]) => (
                    <label key={v} className={cn("flex cursor-pointer items-start gap-2.5 rounded-sm border p-3 transition-colors", ai === v ? "border-accent bg-tint" : "border-line hover:border-line-strong")}>
                      <input type="radio" name="ai" checked={ai === v} onChange={() => setAi(v)} className="mt-0.5 accent-[var(--accent)]" />
                      <span><span className="block text-[13px] font-semibold">{l}</span><span className="text-[12px] text-muted">{s}</span></span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <Row title="Aku mau kritik" body="Masuk antrean kritik terstruktur di Ruang." control={<Switch on={wantsCritique} onChange={setWantsCritique} label="Aku mau kritik" />}>
                <AnimatePresence initial={false}>
                  {wantsCritique && (
                    <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                      <div className="flex flex-wrap gap-1.5 pt-2.5">
                        {(craft === "musik" ? ["Mixing", "Low end", "Aransemen", "Vokal"] : ["Komposisi", "Warna", "Anatomi", "Cahaya", "Cerita"]).map((f) => (
                          <Chip key={f} as="button" active={focus.includes(f)} onClick={() => setFocus((x) => (x.includes(f) ? x.filter((y) => y !== f) : [...x, f]))}>{f}</Chip>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </Row>

              <div>
                <p className="text-[12px] font-semibold">Bagikan ke Ruang</p>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {ruang.slice(0, 6).map((r) => <Chip key={r.slug} as="button" active={rooms.includes(r.slug)} onClick={() => setRooms((x) => (x.includes(r.slug) ? x.filter((y) => y !== r.slug) : [...x, r.slug]))}>{r.name}</Chip>)}
                </div>
              </div>

              <Row title={`Entri Trend #${jams[0].number} · ${jams[0].theme}`} body="Masuk galeri entri dan bisa di-vote." control={<Switch on={jam === jams[0].slug} onChange={(v) => setJam(v ? jams[0].slug : null)} label="Entri Trend" />} />

              <ProtectionCard value={protection} onChange={setProtection} handle={me} />
            </div>
          </Section>
        </div>

        <aside className="lg:sticky lg:top-20 lg:h-fit">
          <Coach text={hint} done={ready} />
          <p className="eyebrow mt-4 text-muted">Pratinjau di feed · wajah {FORMAT_LABEL[format]}</p>
          <div className="mt-2 overflow-hidden rounded-lg border border-line bg-surface">
            <div className="flex items-center gap-2.5 px-3.5 py-3">
              <Avatar handle={me} size={28} />
              <div className="min-w-0 truncate text-[12px]"><b>{user?.name ?? "Kamu"}</b> <span className="text-muted">· {CRAFT_LABEL[craft]} · baru saja</span></div>
              {jam && <span className="ml-auto shrink-0 rounded-full bg-tint px-2 py-0.5 text-[11px] font-semibold text-accent-soft-fg">Trend #{jams[0].number}</span>}
            </div>
            <div className="px-3.5">
              {format === "cetak" ? (
                <div className="rounded-sm bg-deep p-3"><div className="border-[5px] border-white">{previewUrl && isImage ? <img src={previewUrl} alt={alt} className="block w-full" /> : <div className="aspect-[3/2] bg-white/10" />}</div></div>
              ) : format === "gelombang" ? (
                <div className="rounded-sm border border-line p-3">
                  <p className="flex items-center gap-2 text-[13px] font-semibold"><Music2 className="h-4 w-4 text-accent" /> {title || "Judul lagu"}</p>
                  {previewUrl && <audio src={previewUrl} controls controlsList="nodownload" className="mt-2.5 h-9 w-full" />}
                </div>
              ) : (
                <div className="relative overflow-hidden rounded-sm bg-sunken p-2.5">
                  {prep?.posterUrl ? (
                    <img src={prep.posterUrl} alt={alt} className="block w-full rounded-[4px] shadow-md" />
                  ) : previewUrl && isImage ? (
                    <img src={previewUrl} alt={alt} className="block w-full rounded-[4px] shadow-md" />
                  ) : (
                    <div className="flex aspect-[4/5] items-center justify-center rounded-[4px] border border-dashed border-line-strong text-[12px] text-faint">Karyamu tampil di sini, rasio asli</div>
                  )}
                  {preparing && <ScanLine />}
                </div>
              )}
            </div>
            <div className="px-3.5 py-3">
              <p className="truncate text-[14px] font-semibold">{title || "Judul karya"}</p>
              {wantsCritique && <p className="mt-0.5 text-[12px] font-semibold text-accent">Minta kritik: {focus.join(", ")}</p>}
              <div className="mt-1.5 flex flex-wrap gap-1">
                {ai === "assisted" && <span className="rounded bg-sunken px-1.5 py-0.5 text-[11px] text-muted">dibantu AI</span>}
                {protection.watermark && <span className="inline-flex items-center gap-1 rounded bg-sunken px-1.5 py-0.5 text-[11px] text-muted"><ShieldCheck className="h-3 w-3" /> terlindungi</span>}
              </div>
            </div>
          </div>
          <Button size="lg" glow={ready} className={cn("mt-3 w-full", ready && "animate-[zv-ready_2.4s_ease-in-out_infinite]")} disabled={!ready} onClick={publish}>
            Tayangkan
          </Button>
          <p className="mt-2 text-center text-[12px] text-faint">
            {!ready ? (!steps[0] ? "Unggah file dulu" : !steps[1] ? "Isi judul" : "Jawab label AI") : live && upload.status === "uploading" ? `Mengunggah di latar belakang · ${Math.round(upload.progress * 100)}%` : "Ctrl + Enter juga bisa"}
          </p>
        </aside>
      </div>
    </div>
  );
}

// ── bagian kecil ────────────────────────────────────────────────────

function Section({ n, title, done, active, children }: { n: number; title: string; done: boolean; active: boolean; children: React.ReactNode }) {
  return (
    <section className={cn("rounded-lg border bg-surface p-4 transition-[border-color,box-shadow] duration-300 sm:p-5", active ? "border-accent/45 shadow-[var(--shadow-md)]" : "border-line")}>
      <header className="mb-3 flex items-center gap-2.5">
        <span className={cn("relative flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-bold transition-colors duration-300", done ? "bg-accent text-on-accent" : active ? "bg-tint text-accent-soft-fg" : "bg-sunken text-muted")}>
          <AnimatePresence mode="wait" initial={false}>
            {done ? (
              <motion.span key="ok" initial={{ scale: 0, rotate: -45 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={{ type: "spring", stiffness: 500, damping: 22 }}><Check className="h-3.5 w-3.5" /></motion.span>
            ) : (
              <motion.span key="n" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0 }}>{n}</motion.span>
            )}
          </AnimatePresence>
          {active && <motion.span aria-hidden className="absolute inset-0 rounded-full border border-accent" animate={{ scale: [1, 1.6], opacity: [0.6, 0] }} transition={{ duration: 1.6, repeat: Infinity, ease: "easeOut" }} />}
        </span>
        <h2 className="text-[14px] font-semibold">{title}</h2>
      </header>
      {children}
    </section>
  );
}

function StepRail({ steps }: { steps: boolean[] }) {
  const count = steps.filter(Boolean).length;
  return (
    <div className="flex items-center gap-2" aria-label={`Langkah ${count} dari ${steps.length} selesai`}>
      <div className="relative h-1.5 w-32 overflow-hidden rounded-full bg-line-strong/60">
        <motion.span className="absolute inset-y-0 left-0 rounded-full bg-accent" animate={{ width: `${(count / steps.length) * 100}%` }} transition={{ type: "spring", stiffness: 180, damping: 26 }} />
      </div>
      <span className="tabular text-[12px] font-semibold text-muted">{count}/{steps.length}</span>
    </div>
  );
}

function Row({ title, body, control, children }: { title: string; body: string; control: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="rounded-md border border-line px-3.5 py-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0"><p className="text-[13px] font-semibold">{title}</p><p className="text-[12px] text-muted">{body}</p></div>
        {control}
      </div>
      {children}
    </div>
  );
}

function ProtectionCard({ value, onChange, handle }: { value: Protection; onChange: (p: Protection) => void; handle: string }) {
  return (
    <div className="rounded-md border border-line bg-[linear-gradient(170deg,var(--surface-tint),var(--surface)_70%)] px-3.5 py-3">
      <p className="flex items-center gap-1.5 text-[13px] font-semibold"><ShieldCheck className="h-4 w-4 text-accent" /> Perlindungan karya</p>
      <ul className="mt-2 space-y-2 text-[12px]">
        <li className="flex items-center justify-between gap-3">
          <span><b className="font-semibold">Tanda air</b> <span className="text-muted">· “© @{handle}” di sudut, plus nama penonton saat dilihat penuh</span></span>
          <Switch on={value.watermark} onChange={(watermark) => onChange({ ...value, watermark })} label="Tanda air" />
        </li>
        <li className="flex items-center justify-between gap-3">
          <span><b className="font-semibold">Izinkan unduh</b> <span className="text-muted">· resolusi tampilan saja, tidak pernah file asli</span></span>
          <Switch on={value.allowDownload} onChange={(allowDownload) => onChange({ ...value, allowDownload })} label="Izinkan unduh" />
        </li>
        <li className="flex items-center gap-2 text-muted"><Lock className="h-3.5 w-3.5 shrink-0" /> Tidak dipakai melatih AI, dan crawler AI kami tolak.</li>
      </ul>
    </div>
  );
}

function Coach({ text, done }: { text: string; done: boolean }) {
  return (
    <div className={cn("relative overflow-hidden rounded-md border px-3.5 py-3", done ? "border-success/30 bg-success/8" : "border-accent/25 bg-tint/60")} aria-live="polite">
      <AnimatePresence mode="wait" initial={false}>
        <motion.p key={text} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }} className="flex items-start gap-2 text-[13px] font-medium">
          <motion.span animate={done ? { rotate: [0, 18, -12, 0], scale: [1, 1.2, 1] } : { x: [0, 3, 0] }} transition={{ duration: done ? 0.7 : 1.4, repeat: done ? 0 : Infinity }} className={cn("mt-px shrink-0", done ? "text-success" : "text-accent")}>
            {done ? <Sparkles className="h-4 w-4" /> : <ArrowRight className="h-4 w-4" />}
          </motion.span>
          {text}
        </motion.p>
      </AnimatePresence>
    </div>
  );
}

function Palette({ colors }: { colors: string[] }) {
  return (
    <span className="ml-1 flex items-center" aria-label="Palet terdeteksi">
      {colors.slice(0, 5).map((c, i) => (
        <motion.span key={c + i} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.08 * i, type: "spring", stiffness: 500, damping: 20 }} className="-ml-1 h-4 w-4 rounded-full ring-2 ring-surface first:ml-0" style={{ background: c }} />
      ))}
    </span>
  );
}

function UploadBar({ upload }: { upload: Upload }) {
  if (upload.status === "idle") return null;
  const bad = upload.status === "error" || upload.processing === "rejected" || upload.processing === "failed";
  const label =
    upload.status === "error"
      ? "Gagal"
      : upload.processing === "pending"
        ? "Memproses…"
        : upload.processing === "ready"
          ? "Siap ✓"
          : bad
            ? "Ditolak"
            : upload.status === "done"
              ? "Tersimpan aman ✓"
              : `${Math.round(upload.progress * 100)}%`;
  return (
    <div className="mt-2 flex items-center gap-2 text-[11px] font-semibold">
      <div className="h-1 flex-1 overflow-hidden rounded-full bg-sunken">
        <motion.span className={cn("block h-full rounded-full", bad ? "bg-danger" : upload.processing === "pending" ? "animate-pulse bg-accent" : upload.status === "done" ? "bg-success" : "bg-accent")} animate={{ width: `${Math.max(4, upload.progress * 100)}%` }} transition={{ ease: "easeOut" }} />
      </div>
      <span className={cn("tabular w-24 text-right", bad ? "text-danger" : upload.status === "done" && upload.processing !== "pending" ? "text-success" : "text-muted")}>{label}</span>
    </div>
  );
}

/** Garis pindai yang menyapu pratinjau selama analisis berjalan. */
function ScanLine() {
  return (
    <motion.span aria-hidden className="pointer-events-none absolute inset-x-0 h-10 bg-[linear-gradient(180deg,transparent,rgb(201_184_255/0.55),transparent)]" initial={{ top: "-20%" }} animate={{ top: ["-20%", "100%"] }} transition={{ duration: 1.1, repeat: Infinity, ease: "easeInOut" }} />
  );
}

function MarchingBorder() {
  return (
    <svg aria-hidden className="pointer-events-none absolute inset-0 h-full w-full text-line-strong transition-colors group-hover:text-accent">
      <rect x="1" y="1" width="calc(100% - 2px)" height="calc(100% - 2px)" rx="13" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="7 6" className="animate-[zv-march_1.2s_linear_infinite]" />
    </svg>
  );
}

/** Panduan bergerak: tiga jenis karya melayang, satu berkas jatuh ke baki. */
function DropArt() {
  const tiles = [
    { Icon: ImagePlus, x: -64, r: -10, d: 0 },
    { Icon: Music2, x: 0, r: 0, d: 0.25 },
    { Icon: Clapperboard, x: 64, r: 10, d: 0.5 },
  ];
  return (
    <span aria-hidden className="relative block h-[92px] w-[200px]">
      {tiles.map(({ Icon, x, r, d }) => (
        <motion.span
          key={x}
          className="absolute left-1/2 top-2 flex h-11 w-11 -ml-[22px] items-center justify-center rounded-md border border-line bg-surface text-accent shadow-[var(--shadow-md)]"
          style={{ x, rotate: r }}
          animate={{ y: [0, -6, 0] }}
          transition={{ duration: 2.6, delay: d, repeat: Infinity, ease: "easeInOut" }}
        >
          <Icon className="h-5 w-5" />
        </motion.span>
      ))}
      <motion.span
        className="absolute left-1/2 top-0 -ml-[10px] flex h-6 w-5 items-center justify-center rounded-[4px] bg-accent text-on-accent shadow-glow"
        animate={{ y: [-6, 56, 56], opacity: [0, 1, 0], scale: [0.9, 1, 0.6] }}
        transition={{ duration: 2.2, repeat: Infinity, repeatDelay: 0.6, times: [0, 0.7, 1], ease: "easeIn" }}
      >
        <UploadCloud className="h-3 w-3" />
      </motion.span>
      <span className="absolute bottom-0 left-1/2 h-3 w-24 -translate-x-1/2 rounded-full bg-[radial-gradient(closest-side,var(--orb-b),transparent)]" />
    </span>
  );
}

function DropOverlay() {
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="pointer-events-none fixed inset-0 z-[80] flex items-center justify-center bg-[var(--scrim)] backdrop-blur-sm">
      <motion.div initial={{ scale: 0.9, y: 10 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95 }} transition={{ type: "spring", stiffness: 380, damping: 26 }} className="flex flex-col items-center rounded-xl border-2 border-dashed border-accent bg-surface px-12 py-10 shadow-[var(--shadow-lg)]">
        <motion.span animate={{ y: [0, -8, 0] }} transition={{ duration: 1, repeat: Infinity }} className="flex h-14 w-14 items-center justify-center rounded-full bg-accent text-on-accent shadow-glow">
          <UploadCloud className="h-7 w-7" />
        </motion.span>
        <p className="mt-4 text-[16px] font-semibold">Lepaskan untuk mengunggah</p>
        <p className="mt-1 text-[12px] text-muted">Analisis berjalan di perangkatmu</p>
      </motion.div>
    </motion.div>
  );
}

function DupDialog({ match, onClose, onConfirm }: { match: { id: string; title: string; owner: string; message: string }; onClose: () => void; onConfirm: () => void }) {
  const owner = findCreator(match.owner);
  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-[85] flex items-center justify-center bg-[var(--scrim)] p-4" role="dialog" aria-modal aria-labelledby="dup-title">
      <motion.div initial={{ scale: 0.95, y: 8 }} animate={{ scale: 1, y: 0 }} className="w-full max-w-sm rounded-lg bg-surface p-5 shadow-[var(--shadow-lg)]">
        <div className="flex items-start justify-between gap-3">
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-warning/15 text-warning"><AlertTriangle className="h-4.5 w-4.5" /></span>
          <button type="button" onClick={onClose} aria-label="Tutup" className="text-muted hover:text-ink"><X className="h-4 w-4" /></button>
        </div>
        <h2 id="dup-title" className="mt-3 text-[16px] font-semibold">{match.message}</h2>
        <p className="mt-1.5 text-[13px] text-muted">
          Mirip “<Link href={`/k/${match.id}`} className="font-semibold text-ink underline">{match.title}</Link>” oleh {owner?.name ?? `@${match.owner}`}. Zavora melindungi kreator dari unggah ulang tanpa izin.
        </p>
        <div className="mt-4 space-y-2">
          <Button className="w-full" variant="outline" onClick={onClose}>Batal</Button>
          <button type="button" onClick={onConfirm} className="w-full text-center text-[12px] font-semibold text-muted hover:text-ink">Ini karyaku sendiri, tetap tayangkan (akan ditinjau)</button>
        </div>
      </motion.div>
    </motion.div>
  );
}

/** Setelah tayang: Vektor Rasa, rekomendasi Ruang, dan 3 manusia untuk menyapa (Sambutan Pintar). */
function Result({ phase, prep, format, title, craft, rooms, published, uploading, serverMedia }: { phase: "analyzing" | "done"; prep: Prepared | null; format: KaryaFormat; title: string; craft: Craft; rooms: string[]; published: Karya | null; uploading: number | null; serverMedia: UploadStatus["status"] | null }) {
  const me = useMyHandle();
  const greeters = useMemo(() => {
    return creators
      .filter((c) => !c.isNew && c.handle !== me)
      .map((c) => ({ c, s: (c.crafts.includes(craft) ? 3 : 0) + Math.min(2, c.signal.kritikBerguna / 40) + (c.signal.host ? 1 : 0) }))
      .sort((a, b) => b.s - a.s)
      .slice(0, 3)
      .map(({ c }, i) => ({ c, why: [c.crafts.includes(craft) ? `craft sama (${CRAFT_LABEL[craft]})` : "lintas disiplin", `${c.signal.kritikBerguna} kritik berguna`, i === 0 ? "beban sambutan minggu ini rendah" : "aktif hari ini"] }));
  }, [craft, me]);
  const matches = useMemo(() => {
    if (!prep) return [];
    return karya
      .filter((k) => k.craft !== craft)
      .map((k) => ({ k, s: cosine(prep.rasa, k.rasa) }))
      .sort((a, b) => b.s - a.s)
      .slice(0, 3);
  }, [prep, craft]);
  const room = ruang.find((r) => r.slug === rooms[0]);
  const img = published?.media?.src?.display ?? (prep?.previewUrl && format !== "gelombang" && prep.display ? prep.previewUrl : null);

  return (
    <div className="mx-auto max-w-[880px]">
      <AnimatePresence mode="wait">
        {phase === "analyzing" ? (
          <motion.div key="a" exit={{ opacity: 0 }} className="flex min-h-[60vh] flex-col items-center justify-center text-center">
            <Loader2 className="h-7 w-7 animate-spin text-accent" />
            <p className="mt-4 heading-2">Karyamu sedang tayang…</p>
            <ul className="mt-4 space-y-1 text-[13px] text-muted">
              <li>Menghapus EXIF lokasi ✓</li>
              <li>{uploading !== null ? `Menyelesaikan unggahan · ${Math.round(uploading * 100)}%` : "Menghitung Spektrum Rasa di perangkatmu ✓"}</li>
              <li>Mencari 3 orang yang tepat untuk menyapa…</li>
            </ul>
          </motion.div>
        ) : (
          <motion.div key="d" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
            <div className="flex items-center gap-3">
              <span className="relative flex h-10 w-10 items-center justify-center rounded-full bg-accent text-on-accent">
                <Check className="h-5 w-5" />
                <Burst fire={1} />
              </span>
              <div>
                <h1 className="heading-2">{serverMedia === "pending" ? "Karyamu tersimpan, sedang diproses." : "Karyamu sudah tayang."}</h1>
                <p className="text-[13px] text-muted">
                  {serverMedia === "pending"
                    ? "Server sedang menyiapkan versi web dan tanda airnya. Karyamu tayang otomatis saat siap, biasanya kurang dari semenit."
                    : serverMedia === "rejected" || serverMedia === "failed"
                      ? "Berkasnya tidak bisa diproses, jadi karya ini kembali ke draf. Coba unggah ulang."
                      : `Ruang ${room?.name ?? ""} akan melihatnya. Dijamin dibalas manusia dalam 24 jam.`}
                </p>
              </div>
            </div>

            <div className="mt-6 grid gap-4 md:grid-cols-[220px_1fr]">
              <div className="overflow-hidden rounded-lg bg-sunken p-3">
                                {img ? <img src={img} alt={title} className="w-full rounded" /> : <Artwork scene="dusk-field" seed={7} palette={prep?.palette ?? []} ratio={1} className="w-full rounded" />}
                <p className="mt-2 truncate text-[13px] font-semibold">{title}</p>
                <div className="mt-2 flex gap-1">{prep?.palette.map((c) => <span key={c} className="h-4 w-4 rounded-full ring-1 ring-black/5" style={{ background: c }} />)}</div>
              </div>
              <div className="rounded-lg border border-line bg-surface p-4">
                <p className="eyebrow text-muted">Vektor Rasa · dihitung di perangkatmu</p>
                <ul className="mt-3 grid gap-x-6 gap-y-2 sm:grid-cols-2">
                  {prep &&
                    [...RASA_DIMS].sort((a, b) => prep.rasa[b] - prep.rasa[a]).slice(0, 8).map((d, i) => (
                      <li key={d} className="flex items-center gap-3 text-[12px]">
                        <span className="w-24 shrink-0">{rasaLabel(d)}</span>
                        <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-sunken">
                          <motion.span className="block h-full rounded-full bg-accent" initial={{ width: 0 }} animate={{ width: `${Math.round(prep.rasa[d] * 100)}%` }} transition={{ delay: i * 0.06, duration: 0.7 }} />
                        </span>
                        <span className="tabular w-8 text-right text-muted">{Math.round(prep.rasa[d] * 100)}</span>
                      </li>
                    ))}
                </ul>
                <p className="mt-3 text-[11px] text-faint">Setiap dimensi bernama, jadi setiap rekomendasi bisa dijelaskan.</p>
              </div>
            </div>

            <section className="mt-4 rounded-lg border border-accent/25 bg-[linear-gradient(170deg,var(--surface-tint),var(--surface)_60%)] p-5">
              <p className="flex items-center gap-2 text-[14px] font-semibold"><Sparkles className="h-4 w-4 text-accent" /> Sambutan Pintar: AI tidak membalas. AI memilih manusia yang tepat.</p>
              <ul className="mt-3 grid gap-3 sm:grid-cols-3">
                {greeters.map(({ c, why }, i) => (
                  <motion.li key={c.handle} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 + i * 0.15 }} className="rounded-md border border-line bg-surface p-3.5">
                    <div className="flex items-center gap-2.5"><Avatar handle={c.handle} size={34} /><div><p className="text-[13px] font-semibold">{c.name}</p><p className="text-[11px] text-muted">{c.role} · {c.city}</p></div></div>
                    <ul className="mt-2.5 space-y-0.5 text-[11px] text-muted">{why.map((w) => <li key={w}>• {w}</li>)}</ul>
                    <p className="mt-2.5 text-[11px] font-semibold text-success">Notifikasi terkirim · akan menyapa</p>
                  </motion.li>
                ))}
              </ul>
            </section>

            {matches.length > 0 && (
              <section className="mt-4 rounded-lg border border-line bg-surface p-5">
                <p className="text-[14px] font-semibold">Karyamu sudah bersilangan dengan…</p>
                <ul className="mt-3 grid gap-3 sm:grid-cols-3">
                  {matches.map(({ k, s }) => (
                    <li key={k.id}>
                      <Link href={`/k/${k.id}`} className="flex items-center gap-3 rounded-md border border-line p-2.5 hover:border-line-strong">
                        <span className="h-11 w-11 shrink-0 overflow-hidden rounded-sm"><KaryaArt karya={k} ratio={1} fit="cover" className="h-full w-full" grain={false} /></span>
                        <span className="min-w-0"><span className="block truncate text-[13px] font-semibold">{k.title}</span><span className="block truncate text-[11px] text-muted">{CRAFT_LABEL[k.craft]} · {findCreator(k.owner)?.name} · {Math.round(s * 100)}%</span></span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <p className="mt-3 text-[12px] text-muted">Rasa karyamu: {prep ? topDims(prep.rasa).map(rasaLabel).join(", ") : ""}</p>
              </section>
            )}
            <div className="mt-6 flex flex-wrap gap-2">
              {published ? <ButtonLink href={`/k/${published.id}`}>Lihat karyamu</ButtonLink> : <ButtonLink href="/beranda">Ke beranda</ButtonLink>}
              <ButtonLink href={`/ruang/${rooms[0] ?? "ilustrasi-karakter"}`} variant="outline">Buka Ruang {room?.name}</ButtonLink>
              <Button variant="ghost" onClick={() => window.location.reload()}>Tayangkan lagi</Button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
