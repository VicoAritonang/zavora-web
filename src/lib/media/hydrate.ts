import "server-only";
import type { Karya } from "@/lib/core/types";
import { signMedia } from "./sign";

/**
 * Database menyimpan KUNCI objek, bukan URL. URL bertanda tangan dibuat saat
 * dibaca, jadi tidak ada URL abadi yang bisa disebar. Dipanggil setelah
 * mapping baris → Karya.
 */

export interface MediaKeys {
  display?: string;
  /** 960 px (srcset), hasil Lambda */
  md?: string;
  thumb?: string;
  /** bingkai sampul video, hasil Lambda */
  poster?: string;
  /** kartu pratinjau tautan 1200×630, disajikan publik lewat opengraph-image (tidak ditandatangani) */
  og?: string;
  audio?: string;
  video?: string;
  file?: string;
  /** playlist HLS (audio atau video); segmen ditandatangani saat playlist disajikan */
  hls?: string;
}

export async function withSignedMedia(k: Karya, keys: MediaKeys | undefined): Promise<Karya> {
  if (!keys) return k;
  const [display, md, thumb, audio, video, hls] = await Promise.all([keys.display ?? keys.poster, keys.md, keys.thumb, keys.audio, keys.video, keys.hls].map((x) => (x ? signMedia(x) : undefined)));
  const media = { ...(k.media ?? { img: false }) };
  if (display) media.src = { display, thumb: thumb ?? display, md, audio };
  else if (audio) media.src = { display: "", thumb: "", audio };
  if (video) media.video = video;
  if (hls) media.hls = hls;
  const out: Karya = { ...k, media };
  if (audio && out.audio) out.audio = { ...out.audio, src: audio };
  return out;
}
