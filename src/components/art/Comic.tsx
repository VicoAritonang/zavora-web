import type { ArtScene } from "@/lib/core/types";
import { rng } from "@/lib/utils";
import { Artwork } from "./Artwork";

/**
 * Halaman komik generatif untuk engine Buku dan wajah Panel.
 * Panel memakai karya generatif yang dirender sebagai tinta (filter line art),
 * ditambah balon kata. Di produksi, halaman berasal dari PDF/CBZ kreator.
 */

const SCENES: ArtScene[] = ["night-window", "rain-city", "street", "cat", "portrait", "dusk-field", "pixel", "house", "sea"];

const DIALOG = [
  ["Kamar 13? Murah banget, Bu.", "Murah karena ada yang nemenin, Nak."],
  ["Siapa yang nyalain lampu?", "…bukan aku."],
  ["Uang kos bulan ini sudah?", "Hantu juga bayar kos?"],
  ["Ssst. Dengar itu?", "Cuma kucing tetangga."],
  ["Aku cuma mau tidur!", "Kami juga, sudah 40 tahun."],
  ["Listriknya telat bayar lagi.", "Pantas gelap terus."],
  ["Mie instan terakhir…", "Bagi dua, ya?"],
  ["Besok aku pindah.", "Kamu bilang itu tiap malam."],
];

type Layout = { x: number; y: number; w: number; h: number }[];

const LAYOUTS: Layout[] = [
  [{ x: 0, y: 0, w: 1, h: 0.38 }, { x: 0, y: 0.4, w: 0.48, h: 0.28 }, { x: 0.52, y: 0.4, w: 0.48, h: 0.28 }, { x: 0, y: 0.7, w: 1, h: 0.3 }],
  [{ x: 0, y: 0, w: 0.58, h: 0.48 }, { x: 0.62, y: 0, w: 0.38, h: 0.48 }, { x: 0, y: 0.52, w: 1, h: 0.48 }],
  [{ x: 0, y: 0, w: 1, h: 0.3 }, { x: 0, y: 0.33, w: 1, h: 0.3 }, { x: 0, y: 0.66, w: 0.4, h: 0.34 }, { x: 0.44, y: 0.66, w: 0.56, h: 0.34 }],
  [{ x: 0, y: 0, w: 0.48, h: 1 }, { x: 0.52, y: 0, w: 0.48, h: 0.48 }, { x: 0.52, y: 0.52, w: 0.48, h: 0.48 }],
];

export function ComicPanel({ seed, ratio, palette, className, dialog = true }: { seed: number; ratio: number; palette: string[]; className?: string; dialog?: boolean }) {
  const r = rng(seed);
  const scene = SCENES[Math.floor(r() * SCENES.length)];
  const line = DIALOG[seed % DIALOG.length];
  const bubble = r() > 0.25 && dialog;
  return (
    <div className={`relative overflow-hidden border-[2.5px] border-[#12131a] bg-white ${className ?? ""}`}>
      <Artwork scene={scene} seed={seed * 7 + 3} palette={palette} ratio={ratio} stage={0.45} grain={false} fit="cover" className="h-full w-full" />
      {/* screentone */}
      <div className="pointer-events-none absolute inset-0 opacity-[0.16] [background-image:radial-gradient(#12131a_1px,transparent_1.2px)] [background-size:6px_6px]" />
      {bubble && (
        <div className="absolute left-[6%] top-[7%] max-w-[62%] rounded-[50%] border-2 border-[#12131a] bg-white px-[9%] py-[5%] text-center font-[family-name:var(--font-manrope)] text-[clamp(7px,1.4cqw,13px)] font-bold uppercase leading-tight text-[#12131a] shadow-[2px_2px_0_#12131a]">
          {line[0]}
        </div>
      )}
      {bubble && r() > 0.4 && (
        <div className="absolute bottom-[8%] right-[6%] max-w-[55%] rounded-[50%] border-2 border-[#12131a] bg-white px-[8%] py-[4%] text-center text-[clamp(7px,1.3cqw,12px)] font-bold uppercase leading-tight text-[#12131a]">
          {line[1]}
        </div>
      )}
    </div>
  );
}

export function ComicPage({ page, seed, palette, title, className }: { page: number; seed: number; palette: string[]; title?: string; className?: string }) {
  const layout = LAYOUTS[(page + seed) % LAYOUTS.length];
  const pw = 600;
  const ph = 900;
  if (page === 0) {
    return (
      <div className={`relative h-full w-full overflow-hidden bg-[#12131a] ${className ?? ""}`} style={{ containerType: "inline-size" }}>
        <Artwork scene="night-window" seed={seed} palette={["#0b0817", "#2f2750", "#f2c46d", "#ef8354", "#c9b8ff"]} ratio={2 / 3} fit="cover" className="absolute inset-0 h-full w-full opacity-90" />
        <div className="absolute inset-x-0 top-[8%] text-center">
          <p className="text-[4cqw] font-bold uppercase tracking-[0.3em] text-white/70">Galih Ramadhan</p>
          <p className="mt-[2cqw] font-display text-[14cqw] font-black uppercase leading-none tracking-tight text-[#f2c46d] drop-shadow-[0_4px_0_#000]">{title ?? "Kos Angker"}</p>
          <p className="mt-[3cqw] text-[3.6cqw] font-semibold uppercase tracking-[0.25em] text-white/80">Bab 1–3</p>
        </div>
      </div>
    );
  }
  return (
    <div className={`relative h-full w-full bg-[#fbfaf7] ${className ?? ""}`} style={{ containerType: "inline-size" }}>
      <div className="absolute inset-[5%]">
        {layout.map((p, i) => (
          <div
            key={i}
            className="absolute"
            style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%`, width: `${p.w * 100}%`, height: `${p.h * 100}%` }}
          >
            <ComicPanel seed={seed * 100 + page * 10 + i} ratio={(p.w * pw) / (p.h * ph)} palette={palette} className="h-full w-full" />
          </div>
        ))}
      </div>
      <span className="tabular absolute bottom-[1.6%] left-1/2 -translate-x-1/2 text-[2.4cqw] font-semibold text-[#71737d]">{page}</span>
    </div>
  );
}
