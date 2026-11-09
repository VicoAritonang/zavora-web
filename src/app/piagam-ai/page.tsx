import type { Metadata } from "next";
import { AppShell } from "@/components/shell/AppShell";
import { ZavoraSymbol } from "@/components/brand/Brand";
import { Eyebrow } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Piagam AI", description: "AI tidak berkarya untukmu. AI membantu karyamu ditemukan, dipahami, dan bertemu orang yang tepat." };

const PASAL = [
  ["AI melihat, manusia menilai.", "AI memberi observasi; kritik, kurasi akhir, dan keputusan tetap di tangan manusia."],
  ["AI menghubungkan, tidak menggantikan.", "Tidak ada fitur yang menghasilkan karya seni, musik, atau tulisan atas nama kreator."],
  ["Karyamu bukan data latih.", "Karya tidak dipakai untuk melatih model generatif, milik Zavora maupun pihak ketiga. Embedding hanya untuk pencarian dan pencocokan, dan bisa dimatikan."],
  ["Selalu bisa dijelaskan.", "Setiap rekomendasi menyertakan alasan: “Cocok karena: sama-sama melankolis, palet hangat, tempo lambat.”"],
  ["Selalu bisa dimatikan.", "Setiap lapisan AI punya sakelar, dan semua alur tetap berjalan tanpa AI."],
  ["Sebisa mungkin di perangkatmu.", "Lensa dan analisis rasa saat unggah berjalan di browser, jadi file tidak perlu dikirim untuk dianalisis."],
];

const PETA = [
  ["Lensa", "Alat bantu melihat", "Peta nilai, siluet, komposisi"],
  ["Peta", "Ruang yang bisa dijelajah", "Galaksi Karya, Mood Pad"],
  ["Jembatan", "Penghubung orang", "Titik Silang, Sambutan Pintar, Crew Blueprint"],
  ["Juru tulis", "Merapikan, bukan mengarang", "Alt text, ringkasan thread"],
  ["Penjaga", "Melindungi komunitas", "Deteksi repost, penipuan, toksisitas"],
];

export default function PiagamPage() {
  return (
    <AppShell>
      <article className="mx-auto max-w-3xl">
        <ZavoraSymbol className="h-12 w-12" />
        <Eyebrow className="mt-6">Piagam AI Zavora</Eyebrow>
        <h1 className="mt-4 font-display text-[clamp(2.2rem,5vw,3.4rem)] font-light leading-[1.05] tracking-[-0.03em]">AI tidak berkarya untukmu. AI membantu karyamu ditemukan, dipahami, dan bertemu orang yang tepat.</h1>
        <ol className="mt-12 divide-y divide-line border-y border-line">
          {PASAL.map(([t, b], i) => (
            <li key={t} className="grid gap-2 py-6 sm:grid-cols-[60px_1fr]">
              <span className="tabular font-display text-2xl text-accent">0{i + 1}</span>
              <div>
                <p className="heading-3">{t}</p>
                <p className="mt-1.5 text-[15.5px] leading-relaxed text-muted">{b}</p>
              </div>
            </li>
          ))}
        </ol>
        <h2 className="mt-14 heading-2">Lima peran, tanpa kotak chat</h2>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {PETA.map(([t, m, e]) => (
            <div key={t} className="rounded-[var(--radius-lg)] border border-line bg-surface p-5">
              <p className="font-semibold">{t}</p>
              <p className="text-[13px] text-muted">{m}</p>
              <p className="mt-3 text-[14px]">{e}</p>
            </div>
          ))}
          <div className="rounded-[var(--radius-lg)] border border-accent/25 bg-tint/50 p-5">
            <p className="font-semibold">Zavai</p>
            <p className="text-[13px] text-muted">Pemandu yang menggerakkan web</p>
            <p className="mt-3 text-[14px]">Hanya bisa memancarkan aksi terdaftar bertipe Zod. Aksi menulis selalu draf yang butuh konfirmasi.</p>
          </div>
        </div>
        <p className="mt-12 text-[13px] text-faint">Semua teks buatan AI yang tampil publik diberi tanda kecil &ldquo;dirapikan dengan AI · disetujui @kreator&rdquo;.</p>
      </article>
    </AppShell>
  );
}
