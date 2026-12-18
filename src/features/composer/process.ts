import { rasaFromPixels } from "@/lib/core/rasa";
import { RASA_DIMS, type KaryaFormat, type RasaVector } from "@/lib/core/types";

/**
 * Pengolahan karya di perangkat, sebelum apa pun dikirim:
 *  • gambar diperkecil ke turunan tampilan (≤1600 px) & sampul (480 px), WebP
 *  • encode ulang lewat canvas → EXIF (termasuk lokasi GPS) hilang
 *  • tanda air opsional ditanam di turunan tampilan
 *  • sha256 + dHash dari berkas asli untuk bukti karya & deteksi unggah ulang
 *  • Vektor Rasa & palet
 *
 * Dengan pipeline S3 (produksi), berkas ASLI diunggah ke S3 privat sebagai
 * bukti kepemilikan dan turunan/tanda air dibuat ulang di server (Lambda);
 * hasil di atas tetap dipakai untuk pratinjau instan dan peringatan duplikat awal.
 * Tanpa pipeline (mode lokal), turunan dari browser inilah yang diunggah.
 */

export interface Prepared {
  format: KaryaFormat;
  rasa: RasaVector;
  palette: string[];
  ratio: number;
  width?: number;
  height?: number;
  durationSec?: number;
  sha256?: string;
  phash?: string;
  /** turunan siap unggah */
  display?: Blob;
  thumb?: Blob;
  /** URL lokal untuk pratinjau */
  previewUrl?: string;
  /** bingkai sampul video (URL lokal) */
  posterUrl?: string;
}

export function detectFormat(f: File): KaryaFormat {
  if (f.type.startsWith("audio/")) return "gelombang";
  if (f.type.startsWith("video/")) return "layar";
  if (f.type === "application/pdf" || /\.(cbz|cbr|zip|epub)$/i.test(f.name)) return "buku";
  if (/\.(glb|gltf|fbx|obj|ifc)$/i.test(f.name)) return /\.ifc$/i.test(f.name) ? "dunia" : "alas";
  if (f.type.startsWith("text/") || /\.(md|txt)$/i.test(f.name)) return "halaman";
  return "kanvas";
}

/** "IMG_2041-final_v2.png" → "Img 2041 final v2". Nama kamera mentah tidak dipakai. */
export function titleFromFile(name: string) {
  const base = name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
  if (/^(img|dsc|pxl|screenshot|photo|vid|rec)\s?\d/i.test(base)) return "";
  return base;
}

export async function sha256File(file: Blob) {
  const d = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  let s = "";
  for (const x of new Uint8Array(d)) s += String.fromCharCode(x);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

const blob = (c: HTMLCanvasElement, q = 0.86) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error("encode"))), "image/webp", q));

function fit(w: number, h: number, max: number) {
  const s = Math.min(1, max / Math.max(w, h));
  return [Math.max(1, Math.round(w * s)), Math.max(1, Math.round(h * s))] as const;
}

/** dHash 64-bit: tahan terhadap perubahan ukuran, kompresi, dan sedikit warna. */
function dHash(src: CanvasImageSource) {
  const c = document.createElement("canvas");
  c.width = 9;
  c.height = 8;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(src, 0, 0, 9, 8);
  const d = g.getImageData(0, 0, 9, 8).data;
  let hex = "";
  for (let y = 0; y < 8; y++) {
    let nib = 0;
    for (let x = 0; x < 8; x++) {
      const i = (y * 9 + x) * 4;
      const a = d[i] * 0.3 + d[i + 1] * 0.59 + d[i + 2] * 0.11;
      const b = d[i + 4] * 0.3 + d[i + 5] * 0.59 + d[i + 6] * 0.11;
      nib = (nib << 1) | (a > b ? 1 : 0);
      if (x % 4 === 3) {
        hex += nib.toString(16);
        nib = 0;
      }
    }
  }
  return hex;
}

function stamp(g: CanvasRenderingContext2D, w: number, h: number, handle: string) {
  const size = Math.max(11, Math.round(Math.min(w, h) * 0.022));
  g.save();
  g.font = `600 ${size}px system-ui, sans-serif`;
  g.textAlign = "right";
  g.textBaseline = "bottom";
  const text = `© @${handle} · zavora`;
  g.shadowColor = "rgba(0,0,0,0.35)";
  g.shadowBlur = size * 0.4;
  g.fillStyle = "rgba(255,255,255,0.72)";
  g.fillText(text, w - size, h - size * 0.8);
  g.restore();
}

async function draw(src: CanvasImageSource, w: number, h: number, max: number, mark?: string) {
  const [cw, ch] = fit(w, h, max);
  const c = document.createElement("canvas");
  c.width = cw;
  c.height = ch;
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  g.drawImage(src, 0, 0, cw, ch);
  if (mark) stamp(g, cw, ch, mark);
  return c;
}

export async function prepareImage(file: File, opts: { watermark?: string }): Promise<Prepared> {
  const bmp = await createImageBitmap(file);
  const { width, height } = bmp;
  const small = await draw(bmp, width, height, 96);
  const { rasa, palette } = rasaFromPixels(small.getContext("2d")!.getImageData(0, 0, small.width, small.height).data);
  const [display, thumb, sha, phash] = await Promise.all([
    draw(bmp, width, height, 1600, opts.watermark).then((c) => blob(c, 0.86)),
    draw(bmp, width, height, 480).then((c) => blob(c, 0.8)),
    sha256File(file),
    Promise.resolve(dHash(bmp)),
  ]);
  bmp.close();
  return { format: "kanvas", rasa, palette, ratio: width / height, width, height, sha256: sha, phash, display, thumb, previewUrl: URL.createObjectURL(file) };
}

/** Energi (RMS) & kecerahan (zero-crossing) 30 detik pertama → Rasa. */
export async function prepareAudio(file: File): Promise<Prepared> {
  const buf = await file.arrayBuffer();
  const ctx = new OfflineAudioContext(1, 44100, 44100);
  const v = {} as RasaVector;
  for (const k of RASA_DIMS) v[k] = 0.15;
  let duration = 0;
  try {
    const audio = await ctx.decodeAudioData(buf.slice(0));
    duration = audio.duration;
    const d = audio.getChannelData(0);
    const n = Math.min(d.length, audio.sampleRate * 30);
    let sum = 0;
    let zc = 0;
    for (let i = 1; i < n; i++) {
      sum += d[i] * d[i];
      if (d[i - 1] < 0 !== d[i] < 0) zc++;
    }
    const energy = Math.min(1, Math.sqrt(sum / n) * 5);
    const bright = zc / n;
    v.riuh = energy;
    v.tegang = Math.min(1, bright * 8);
    v.tenang = 1 - energy;
    v.sunyi = Math.max(0, 0.8 - energy * 1.2);
    v.lembut = Math.max(0, 0.9 - bright * 10);
    v.hangat = Math.max(0, 0.7 - bright * 6);
    v.melankolis = Math.max(0, 0.75 - energy);
    v.urban = Math.min(1, bright * 6);
  } catch {
    // Format yang tidak bisa didekode browser tetap boleh tayang.
  }
  return {
    format: "gelombang",
    rasa: v,
    palette: ["#2b1d3a", "#c46b5a", "#f2b880", "#f6e3c7", "#6b4e8a"],
    ratio: 1,
    durationSec: duration || undefined,
    sha256: await sha256File(new Blob([buf])),
    previewUrl: URL.createObjectURL(file),
  };
}

/** Video: ambil bingkai di detik ke-1 sebagai sampul, lalu olah seperti gambar. */
export async function prepareVideo(file: File, opts: { watermark?: string }): Promise<Prepared> {
  const url = URL.createObjectURL(file);
  const v = document.createElement("video");
  v.muted = true;
  v.playsInline = true;
  v.preload = "auto";
  v.src = url;
  await new Promise<void>((res, rej) => {
    v.onloadeddata = () => res();
    v.onerror = () => rej(new Error("video"));
  });
  v.currentTime = Math.min(1, v.duration / 3 || 0);
  await new Promise<void>((res) => (v.onseeked = () => res()));
  const w = v.videoWidth || 1280;
  const h = v.videoHeight || 720;
  const small = await draw(v, w, h, 96);
  const { rasa, palette } = rasaFromPixels(small.getContext("2d")!.getImageData(0, 0, small.width, small.height).data);
  const [display, thumb, sha] = await Promise.all([draw(v, w, h, 1600, opts.watermark).then((c) => blob(c)), draw(v, w, h, 480).then((c) => blob(c, 0.8)), sha256File(file)]);
  return { format: "layar", rasa, palette, ratio: w / h, width: w, height: h, durationSec: v.duration, sha256: sha, phash: dHash(v), display, thumb, previewUrl: url, posterUrl: URL.createObjectURL(thumb) };
}

/** Unggah satu turunan dengan progres (fetch belum punya progres unggah). */
export function uploadBlob(data: Blob, variant: string, batch: string | null, onProgress: (p: number) => void, signal: AbortSignal) {
  return new Promise<{ key: string; batch: string }>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const form = new FormData();
    const ext = data.type.split("/")[1]?.replace("mpeg", "mp3") ?? "bin";
    form.append("file", data, `${variant}.${ext}`);
    form.append("variant", variant);
    if (batch) form.append("batch", batch);
    xhr.open("POST", "/api/v1/upload");
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      const body = (() => {
        try {
          return JSON.parse(xhr.responseText);
        } catch {
          return {};
        }
      })();
      if (xhr.status >= 200 && xhr.status < 300) resolve(body);
      else reject(new Error(body.error ?? "Unggah gagal"));
    };
    xhr.onerror = () => reject(new Error("Koneksi terputus saat mengunggah"));
    signal.addEventListener("abort", () => xhr.abort());
    xhr.send(form);
  });
}

export type UploadKind = "image" | "audio" | "video" | "file";

export function uploadKindOf(f: File): UploadKind {
  if (f.type.startsWith("image/")) return "image";
  if (f.type.startsWith("audio/")) return "audio";
  if (f.type.startsWith("video/")) return "video";
  return "file";
}

/**
 * Unggah berkas ASLI langsung ke S3 (presigned POST dari /api/v1/upload/init).
 * Turunan, tanda air, dan EXIF dibereskan Lambda di server, jadi tanda air
 * tidak bisa dilewati dengan memanggil API langsung.
 */
export async function uploadDirect(file: File, opts: { watermark: boolean }, onProgress: (p: number) => void, signal: AbortSignal): Promise<{ assetId: string }> {
  const init = await fetch("/api/v1/upload/init", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ kind: uploadKindOf(file), mime: file.type || "application/octet-stream", bytes: file.size, filename: file.name, watermark: opts.watermark }),
    signal,
  });
  const body = (await init.json().catch(() => ({}))) as { assetId?: string; upload?: { url: string; fields: Record<string, string> }; error?: string };
  if (!init.ok || !body.assetId || !body.upload) throw new Error(body.error ?? "Belum bisa mengunggah. Coba lagi.");
  const { url, fields } = body.upload;
  await new Promise<void>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    const form = new FormData();
    for (const [k, v] of Object.entries(fields)) form.append(k, v);
    // Berkas wajib field terakhir (aturan POST S3).
    form.append("file", file);
    xhr.open("POST", url);
    xhr.upload.onprogress = (e) => e.lengthComputable && onProgress(e.loaded / e.total);
    xhr.onload = () => {
      if (xhr.status >= 200 && xhr.status < 300) return resolve();
      const tooBig = /EntityTooLarge/.test(xhr.responseText);
      reject(new Error(tooBig ? "Berkas melebihi batas ukuran." : "Unggah ke penyimpanan gagal. Coba lagi."));
    };
    xhr.onerror = () => reject(new Error("Koneksi terputus saat mengunggah"));
    signal.addEventListener("abort", () => xhr.abort());
    xhr.send(form);
  });
  return { assetId: body.assetId };
}

export interface UploadStatus {
  status: "pending" | "ready" | "rejected" | "failed";
  reason: string | null;
  karyaId: string | null;
  dup: { id: string; title: string; owner: string } | null;
}

export async function fetchUploadStatus(assetId: string, signal?: AbortSignal): Promise<UploadStatus | null> {
  const r = await fetch(`/api/v1/upload/${assetId}`, { signal, cache: "no-store" }).catch(() => null);
  return r?.ok ? ((await r.json()) as UploadStatus) : null;
}

// ── draf berkas di IndexedDB: bertahan saat muat ulang / kembali dari login ──

const DB = "zavora-composer";
function idb() {
  return new Promise<IDBDatabase>((res, rej) => {
    const r = indexedDB.open(DB, 1);
    r.onupgradeneeded = () => r.result.createObjectStore("files");
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
}
export async function saveDraftFile(file: File | null) {
  try {
    const db = await idb();
    const tx = db.transaction("files", "readwrite");
    if (file) tx.objectStore("files").put(file, "draft");
    else tx.objectStore("files").delete("draft");
  } catch {}
}
export async function loadDraftFile(): Promise<File | null> {
  try {
    const db = await idb();
    return await new Promise((res) => {
      const r = db.transaction("files").objectStore("files").get("draft");
      r.onsuccess = () => res((r.result as File) ?? null);
      r.onerror = () => res(null);
    });
  } catch {
    return null;
  }
}
