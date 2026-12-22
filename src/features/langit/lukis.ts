import { themePreview } from "@/features/galaksi/themes";
import { hashString, rng } from "@/lib/utils";
import { LENGKUNG, sinyalAktif, titikDunia, urutRasi, warnaAcak } from "@/lib/langit/aturan";
import { bentukDari } from "@/lib/langit/bentuk";
import { EMAS, warnaRasa } from "@/lib/langit/warna";
import type { Langit } from "@/lib/langit/types";

/**
 * Pelukis langit 2D. Satu fungsi untuk kartu di /galaksi, blok di halaman
 * Ruang, dan poster yang diunduh: letak dan warna bintangnya sama persis
 * dengan langit 3D, jadi kartu kecil pun menunjukkan keadaan sebenarnya.
 */

export const warnaTema = (tema: string) => (themePreview(tema).bg.match(/#[0-9a-f]{6}/gi) ?? ["#333333", "#111111", "#000000"]) as [string, string, string];

const alfa = (hex: string, a: number) => `${hex}${Math.round(Math.max(0, Math.min(1, a)) * 255).toString(16).padStart(2, "0")}`;

function cahaya(g: CanvasRenderingContext2D, x: number, y: number, r: number, warna: string, a: number) {
  const grd = g.createRadialGradient(x, y, 0, x, y, r);
  grd.addColorStop(0, alfa(warna, a));
  grd.addColorStop(0.35, alfa(warna, a * 0.28));
  grd.addColorStop(1, alfa(warna, 0));
  g.fillStyle = grd;
  g.fillRect(x - r, y - r, r * 2, r * 2);
}

function planet(g: CanvasRenderingContext2D, l: Langit, x: number, y: number, r: number) {
  const { colors: [a, b, c], atmo, ring } = l.look;
  cahaya(g, x, y, r * 3.4, atmo, 0.55);
  const cincin = (awal: number, akhir: number) => {
    if (ring === "none") return;
    g.save();
    g.translate(x, y);
    g.rotate(-0.24);
    g.beginPath();
    g.ellipse(0, 0, r * 1.75, r * 0.46, 0, awal, akhir);
    g.lineWidth = Math.max(1, r * (ring === "listrik" ? 0.07 : 0.16));
    g.strokeStyle = alfa(ring === "listrik" ? atmo : c, 0.75);
    g.stroke();
    g.restore();
  };
  cincin(Math.PI, Math.PI * 2);
  const grd = g.createRadialGradient(x - r * 0.36, y - r * 0.42, r * 0.05, x, y, r);
  grd.addColorStop(0, c);
  grd.addColorStop(0.42, b);
  grd.addColorStop(1, a);
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = grd;
  g.fill();
  cincin(0, Math.PI);
}

export interface OpsiLukis {
  /** kotak tempat dunia −1000..1000 dilukis */
  cx: number;
  cy: number;
  skala: number;
  now: number;
  /** poster: garis dan bintang lebih tebal */
  tebal?: number;
  latar?: boolean;
}

export function lukisLangit(g: CanvasRenderingContext2D, l: Langit, w: number, h: number, o: OpsiLukis) {
  const { cx, cy, skala: s, now } = o;
  const k = (o.tebal ?? 1) * Math.max(0.55, Math.min(2.6, s * 5.2));
  const X = (x: number) => cx + x * s;
  const Y = (y: number) => cy + y * s;
  if (o.latar !== false) {
    const [a, b, c] = warnaTema(l.tema);
    const grd = g.createRadialGradient(cx - w * 0.12, cy - h * 0.2, 0, cx, cy, Math.hypot(w, h) * 0.62);
    grd.addColorStop(0, a);
    grd.addColorStop(0.5, b);
    grd.addColorStop(1, c);
    g.fillStyle = grd;
    g.fillRect(0, 0, w, h);
  }
  g.save();
  g.globalCompositeOperation = "lighter";
  // debu lengan spiral, mengikuti rumus yang sama dengan letak bintang
  const r = rng(hashString(l.ruang));
  const { glow, accent } = themePreview(l.tema);
  const n = Math.min(1500, Math.round((w * h) / 260));
  for (let i = 0; i < n; i++) {
    const jauh = 90 + Math.pow(r(), 0.8) * 1150;
    const sudut = (r() < 0.5 ? 0 : Math.PI) + jauh * LENGKUNG + (r() + r() - 1) * 0.85;
    g.fillStyle = alfa(i % 3 ? glow : accent, 0.05 + r() * 0.22);
    const u = (0.35 + Math.pow(r(), 3) * 1.1) * k;
    g.fillRect(X(Math.cos(sudut) * jauh), Y(Math.sin(sudut) * jauh), u, u);
  }
  // cahaya bersama pekan ini: makin dekat target, makin terang pusatnya
  cahaya(g, cx, cy, 620 * s, glow, 0.1 + 0.3 * Math.min(1, l.pekan.cahaya / l.pekan.target));

  urutRasi(l.rasi).forEach((ras, i) => {
    const t = titikDunia(ras, i);
    for (const [a, b] of bentukDari(ras.bentuk).garis) {
      const nyala = a < ras.titik.length && b < ras.titik.length;
      g.strokeStyle = nyala ? alfa("#ffffff", 0.6) : alfa("#ffffff", 0.13);
      g.lineWidth = nyala ? k * 0.9 : k * 0.55;
      g.setLineDash(nyala ? [] : [k * 2, k * 2.4]);
      g.beginPath();
      g.moveTo(X(t[a].x), Y(t[a].y));
      g.lineTo(X(t[b].x), Y(t[b].y));
      g.stroke();
    }
    g.setLineDash([]);
    ras.titik.forEach((p, j) => {
      cahaya(g, X(t[j].x), Y(t[j].y), k * 8, warnaRasa(warnaAcak(p.handle)), 0.9);
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(X(t[j].x), Y(t[j].y), k * 1.25, 0, 7);
      g.fill();
    });
  });
  for (const b of l.bintang) {
    const warna = b.sematan ? EMAS : warnaRasa(b.warna);
    const u = k * (1 + Math.min(2.4, Math.sqrt(b.sinar) * 0.4) + (b.jenis === "karya" ? 0.4 : 0));
    cahaya(g, X(b.x), Y(b.y), u * 6, warna, 0.85);
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(X(b.x), Y(b.y), u * 0.72, 0, 7);
    g.fill();
    if (sinyalAktif(b, now)) {
      g.strokeStyle = alfa("#ffffff", 0.8);
      g.lineWidth = Math.max(1, k * 0.6);
      g.beginPath();
      g.arc(X(b.x), Y(b.y), k * 6.5, 0, 7);
      g.stroke();
    }
  }
  g.restore();
  planet(g, l, cx, cy, 105 * s);
}

/** Poster 1080×1350 siap unggah: langit hari ini, namanya, dan apa yang dikerjakan bersama. */
export async function buatPoster(l: Langit, now: number): Promise<Blob> {
  const W = 1080;
  const H = 1350;
  const c = document.createElement("canvas");
  c.width = W;
  c.height = H;
  const g = c.getContext("2d")!;
  await document.fonts.ready;
  lukisLangit(g, l, W, H, { cx: W / 2, cy: 560, skala: 0.5, now, tebal: 1.1 });
  const bawah = g.createLinearGradient(0, 900, 0, H);
  bawah.addColorStop(0, "rgba(0,0,0,0)");
  bawah.addColorStop(0.55, "rgba(0,0,0,0.72)");
  bawah.addColorStop(1, "rgba(0,0,0,0.9)");
  g.fillStyle = bawah;
  g.fillRect(0, 900, W, H - 900);
  const akar = getComputedStyle(document.documentElement);
  const keluarga = (v: string, cadangan: string) => akar.getPropertyValue(v).trim() || cadangan;
  const judul = keluarga("--font-display", "Georgia, serif");
  const teks = getComputedStyle(document.body).fontFamily;
  g.textBaseline = "alphabetic";
  g.fillStyle = "#fff";
  let u = 92;
  do g.font = `italic ${u}px ${judul}`;
  while (g.measureText(l.nama).width > W - 144 && (u -= 4) > 40);
  g.fillText(l.nama, 72, 1140);
  g.font = `500 30px ${teks}`;
  g.fillStyle = "rgba(255,255,255,0.72)";
  g.fillText(`Langit komunitas ${l.ruangNama}`, 72, 1192);
  const orang = new Set([...l.bintang.map((b) => b.handle), ...l.rasi.flatMap((r) => r.titik.map((t) => t.handle))]).size;
  const selesai = l.rasi.filter((r) => r.selesai).length;
  g.font = `600 28px ${teks}`;
  g.fillStyle = "#fff";
  g.fillText([`${l.bintang.length} bintang`, `${orang} orang`, selesai ? `${selesai} rasi selesai` : ""].filter(Boolean).join("   ·   "), 72, 1268);
  g.textAlign = "right";
  g.fillStyle = "rgba(255,255,255,0.6)";
  g.font = `500 26px ${teks}`;
  g.fillText(new Date(now).toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }), W - 72, 1268);
  return new Promise((ok, gagal) => c.toBlob((b) => (b ? ok(b) : gagal(new Error("Poster gagal dibuat"))), "image/png"));
}
