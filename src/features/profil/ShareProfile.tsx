"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Check, Copy, Download, Mail, Share2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { rasaLabel } from "@/lib/core/rasa";
import { qrMatrix, qrPath } from "@/lib/core/qr";
import { RASA_DIMS } from "@/lib/core/types";
import { useUI } from "@/lib/stores/ui";
import { hashString } from "@/lib/utils";
import { CRAFT_LABEL } from "@/lib/core/labels";
import { getCreator } from "@/lib/data/creators";
import { karyaBy } from "@/lib/data/karya";
import { facetField, facetFill, layerFill, rasaOf, signatureLayers, type Rasa12 } from "./art";
import { SocialIcon } from "./SocialLinks";

/**
 * Bagikan profil: tautan bio, kartu Story 9:16 (PNG, dibuat di browser),
 * kode QR, dan tombol bagikan ke aplikasi lain. Instagram tidak punya
 * tautan "bagikan" untuk web, jadi jalurnya: tautan di bio, atau unggah
 * kartu ke Story lalu tambah stiker Tautan.
 */

interface Card {
  handle: string;
  name: string;
  hue: number;
  crafts: string;
  rasa: Rasa12;
  url: string;
}

const SW = 1080;
const SH = 1920;

function fontOf(cls: string) {
  const el = document.createElement("span");
  el.className = cls;
  el.style.position = "absolute";
  el.style.visibility = "hidden";
  document.body.appendChild(el);
  const f = getComputedStyle(el).fontFamily;
  el.remove();
  return f;
}

function wrap(g: CanvasRenderingContext2D, text: string, max: number) {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const next = line ? `${line} ${w}` : w;
    if (g.measureText(next).width > max && line) {
      lines.push(line);
      line = w;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines.slice(0, 2);
}

/** Gambar kartu Story ke canvas 1080×1920. */
async function drawStory(canvas: HTMLCanvasElement, c: Card) {
  canvas.width = SW;
  canvas.height = SH;
  const g = canvas.getContext("2d");
  if (!g) return;
  const display = fontOf("font-display");
  const sans = fontOf("font-sans");
  await Promise.all([document.fonts.load(`300 96px ${display}`), document.fonts.load(`700 40px ${sans}`)]).catch(() => {});

  const tri = (pts: readonly (readonly [number, number])[]) => {
    g.beginPath();
    pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
    g.closePath();
  };

  // latar faset malam
  for (const f of facetField(hashString(c.handle), SW, SH, 7, 12)) {
    tri(f.pts);
    g.fillStyle = facetFill(c.hue, f.shade, true);
    g.fill();
    g.strokeStyle = g.fillStyle;
    g.lineWidth = 1.5;
    g.stroke();
  }

  // Sidik Rasa
  const cx = SW / 2;
  const cy = 700;
  const R = 330;
  g.save();
  g.strokeStyle = "rgba(255,255,255,0.14)";
  g.lineWidth = 2;
  for (const k of [1, 0.66, 0.33]) {
    tri(Array.from({ length: 12 }, (_, i) => {
      const a = -Math.PI / 2 + (i / 12) * Math.PI * 2;
      return [cx + Math.cos(a) * R * k, cy + Math.sin(a) * R * k] as const;
    }));
    g.stroke();
  }
  g.globalCompositeOperation = "screen";
  signatureLayers(c.rasa.values, cx, cy, R).forEach((poly, i) => {
    tri(poly);
    g.globalAlpha = i === 0 ? 0.92 : 0.85;
    g.fillStyle = layerFill(c.hue, i, true);
    g.fill();
  });
  g.restore();

  g.fillStyle = "#ffffff";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.font = `700 30px ${sans}`;
  g.globalAlpha = 0.72;
  g.letterSpacing = "12px";
  g.fillText("ZAVORA", cx + 6, 150);
  g.letterSpacing = "0px";
  // label rasa terkuat
  g.font = `700 30px ${sans}`;
  g.globalAlpha = 0.9;
  for (const d of c.rasa.top) {
    const i = RASA_DIMS.indexOf(d);
    const a = -Math.PI / 2 + (i / 12) * Math.PI * 2;
    const rr = R * c.rasa.values[i] + 44;
    g.textAlign = Math.cos(a) > 0.3 ? "left" : Math.cos(a) < -0.3 ? "right" : "center";
    g.fillText(rasaLabel(d), cx + Math.cos(a) * rr, cy + Math.sin(a) * rr);
  }

  g.globalAlpha = 1;
  g.textAlign = "center";
  g.font = `300 108px ${display}`;
  const lines = wrap(g, c.name, SW - 160);
  lines.forEach((l, i) => g.fillText(l, cx, 1170 + i * 112));
  const after = 1170 + (lines.length - 1) * 112;
  g.font = `600 44px ${sans}`;
  g.globalAlpha = 0.75;
  g.fillText(`@${c.handle}`, cx, after + 100);
  g.font = `500 34px ${sans}`;
  g.globalAlpha = 0.55;
  g.fillText(c.crafts, cx, after + 158);

  // kartu QR
  g.globalAlpha = 1;
  const q = qrMatrix(c.url);
  const box = 300;
  const qx = cx - box / 2;
  const qy = 1490;
  g.fillStyle = "#ffffff";
  g.beginPath();
  g.roundRect(qx - 26, qy - 26, box + 52, box + 52, 36);
  g.fill();
  const cell = box / q.length;
  g.fillStyle = "#12131a";
  q.forEach((row, y) => row.forEach((dark, x) => dark && g.fillRect(qx + x * cell, qy + y * cell, Math.ceil(cell), Math.ceil(cell))));
  g.fillStyle = "#ffffff";
  g.font = `700 38px ${sans}`;
  g.fillText(c.url.replace(/^https?:\/\//, ""), cx, qy + box + 82);
}

function QrSvg({ url, className }: { url: string; className?: string }) {
  const { d, size } = useMemo(() => qrPath(qrMatrix(url), 2), [url]);
  return (
    <svg viewBox={`0 0 ${size} ${size}`} className={className} role="img" aria-label={`Kode QR untuk ${url}`} shapeRendering="crispEdges">
      <rect width={size} height={size} fill="#fff" />
      <path d={d} fill="#12131a" />
    </svg>
  );
}

const TARGETS = [
  { id: "whatsapp", label: "WhatsApp", color: "#25D366", href: (u: string, t: string) => `https://wa.me/?text=${encodeURIComponent(`${t} ${u}`)}` },
  { id: "x", label: "X", color: "#111111", href: (u: string, t: string) => `https://x.com/intent/post?text=${encodeURIComponent(t)}&url=${encodeURIComponent(u)}` },
  { id: "facebook", label: "Facebook", color: "#0866FF", href: (u: string) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(u)}` },
  { id: "threads", label: "Threads", color: "#111111", href: (u: string, t: string) => `https://www.threads.net/intent/post?text=${encodeURIComponent(`${t} ${u}`)}` },
  { id: "telegram", label: "Telegram", color: "#229ED9", href: (u: string, t: string) => `https://t.me/share/url?url=${encodeURIComponent(u)}&text=${encodeURIComponent(t)}` },
  { id: "linkedin", label: "LinkedIn", color: "#0A66C2", href: (u: string) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(u)}` },
] as const;

export function ShareProfile({ handle, isOwn, className }: { handle: string; isOwn: boolean; className?: string }) {
  const [open, setOpen] = useState(false);
  const card = useMemo(() => {
    const c = getCreator(handle);
    return { handle, name: c.name, hue: c.hue, crafts: `${c.crafts.map((cr) => CRAFT_LABEL[cr]).join(" · ")} · ${c.city}`, rasa: rasaOf(handle, karyaBy(handle)) };
  }, [handle]);
  const close = useCallback(() => setOpen(false), []);
  return (
    <>
      <Button variant="outline" icon={<Share2 className="h-4 w-4" />} onClick={() => setOpen(true)} className={className}>
        Bagikan
      </Button>
      <Sheet open={open} onClose={close} label="Bagikan profil" className="sm:!max-w-2xl">
        {open && <ShareBody card={card} isOwn={isOwn} />}
      </Sheet>
    </>
  );
}

function ShareBody({ card, isOwn }: { card: Omit<Card, "url">; isOwn: boolean }) {
  const toast = useUI((s) => s.toast);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [url, setUrl] = useState(`https://zavora.id/@${card.handle}`);
  const [copied, setCopied] = useState(false);
  const [ready, setReady] = useState(false);
  const first = card.name.split(" ")[0];
  const text = isOwn ? `Karya dan semua tautanku ada di Zavora:` : `Lihat karya ${first} di Zavora:`;

  useEffect(() => {
    const t = window.setTimeout(() => setUrl(`${location.origin}/@${card.handle}`), 0);
    return () => window.clearTimeout(t);
  }, [card.handle]);
  useEffect(() => {
    if (!canvas.current) return;
    let live = true;
    void drawStory(canvas.current, { ...card, url }).then(() => live && setReady(true));
    return () => {
      live = false;
    };
  }, [card, url]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast({ title: "Tidak bisa menyalin", body: url });
    }
  };

  const storyFile = () =>
    new Promise<File | null>((resolve) => canvas.current?.toBlob((b) => resolve(b ? new File([b], `zavora-${card.handle}-story.png`, { type: "image/png" }) : null), "image/png") ?? resolve(null));

  const download = async () => {
    const f = await storyFile();
    if (!f) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(f);
    a.download = f.name;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    toast({ title: "Kartu Story tersimpan", body: "Unggah ke Story Instagram, lalu tambahkan stiker Tautan berisi alamat profilmu.", tone: "success" });
  };

  const nativeShare = async () => {
    const f = await storyFile();
    const data: ShareData = { title: `${card.name} di Zavora`, text, url };
    try {
      // di HP, berbagi berkas membuka Instagram, WhatsApp, dll. langsung dengan gambarnya
      if (f && navigator.canShare?.({ files: [f] })) await navigator.share({ ...data, files: [f] });
      else if (navigator.share) await navigator.share(data);
      else await copy();
    } catch {}
  };

  return (
    <div className="grid gap-6 p-6 sm:grid-cols-[220px_1fr]">
      <div className="mx-auto w-[200px] sm:w-full">
        <div className="relative overflow-hidden rounded-[22px] bg-night shadow-lg ring-1 ring-line">
          <canvas ref={canvas} className="block aspect-[9/16] h-auto w-full" aria-label={`Pratinjau kartu Story ${card.name}`} />
          {!ready && <span className="absolute inset-0 animate-pulse bg-night" aria-hidden />}
        </div>
        <Button variant="secondary" size="sm" className="mt-3 w-full" icon={<Download className="h-4 w-4" />} onClick={download}>
          Unduh kartu Story
        </Button>
      </div>
      <div className="min-w-0">
        <p className="eyebrow pr-10 text-accent">Bagikan profil</p>
        <h2 className="mt-1 heading-2">{isOwn ? "Satu tautan untuk semua karyamu" : `Ajak orang mampir ke rumah ${first}`}</h2>
        <div className="mt-4 flex items-center gap-2 rounded-full border border-line bg-bg p-1 pl-4">
          <span className="min-w-0 flex-1 truncate text-[14px] font-semibold">{url.replace(/^https?:\/\//, "")}</span>
          <Button size="sm" onClick={copy} icon={copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}>
            {copied ? "Tersalin" : "Salin"}
          </Button>
        </div>
        <Button className="mt-3 w-full" variant="primary" icon={<Share2 className="h-4 w-4" />} onClick={nativeShare}>
          Bagikan ke aplikasi…
        </Button>
        <ul className="mt-4 grid grid-cols-3 gap-2">
          {TARGETS.map((t) => (
            <li key={t.id}>
              <a href={t.href(url, text)} target="_blank" rel="noopener noreferrer" className="flex h-10 items-center justify-center gap-1.5 rounded-full border border-line text-[12px] font-semibold transition-colors hover:border-line-strong hover:bg-sunken">
                <span className="h-2 w-2 rounded-full" style={{ background: t.color }} /> {t.label}
              </a>
            </li>
          ))}
          <li className="col-span-3">
            <a href={`mailto:?subject=${encodeURIComponent(`${card.name} di Zavora`)}&body=${encodeURIComponent(`${text} ${url}`)}`} className="flex h-10 items-center justify-center gap-1.5 rounded-full border border-line text-[12px] font-semibold hover:bg-sunken">
              <Mail className="h-3.5 w-3.5" /> Email
            </a>
          </li>
        </ul>
        <div className="mt-5 grid gap-4 rounded-lg bg-sunken p-4 sm:grid-cols-[1fr_auto]">
          <div className="text-[13px] leading-relaxed text-muted">
            <p className="flex items-center gap-1.5 font-semibold text-ink">
              <SocialIcon platform="instagram" className="h-4 w-4" /> Di Instagram
            </p>
            <ol className="mt-1.5 list-decimal space-y-0.5 pl-4">
              <li>Bio: Edit profil → Tautan → tempel alamat di atas.</li>
              <li>Story: unggah kartu ini, lalu tambahkan stiker Tautan.</li>
            </ol>
          </div>
          <div className="text-center">
            <QrSvg url={url} className="mx-auto h-24 w-24 rounded-md" />
            <p className="mt-1 text-[11px] text-faint">Pindai untuk membuka</p>
          </div>
        </div>
      </div>
    </div>
  );
}
