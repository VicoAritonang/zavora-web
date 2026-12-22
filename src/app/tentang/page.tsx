import type { Metadata } from "next";
import Link from "next/link";
import { AppShell } from "@/components/shell/AppShell";
import { Eyebrow } from "@/components/ui/primitives";

export const metadata: Metadata = { title: "Tentang showcase ini", description: "Apa yang nyata, apa yang disimulasikan, dan keputusan arsitektur Zavora showcase." };

const NYATA = [
  ["Feed polimorfik", "14 wajah format dalam satu aliran, fokus-tengah (IntersectionObserver), ritme aturan (tidak ada format sama berturut-turut), feed punya akhir."],
  ["Spektrum Rasa & Titik Silang", "Vektor 12 dimensi bernama, cosine similarity lintas media, alasan yang bisa dijelaskan. Analisis gambar & audio saat unggah berjalan di browser."],
  ["Logo Hidup", "Piksel asli logo dipisah menjadi dua bentuk, digerakkan approach → cross → settle sepenuhnya di compositor, tanpa WebGL."],
  ["Galaksi", "Setiap komunitas punya satu langit 3D: anggota menyalakan satu bintang sehari, mengirim sinyal bantuan, dan mengisi rasi bergiliran. Ratusan bintang digambar dalam satu panggilan GPU, dengan padanan daftar tanpa WebGL."],
  ["Engine Buku", "Lembar yang bisa ditarik (CSS 3D), shading lipatan, ketebalan tepi dinamis, spread/tunggal/vertikal, komentar berjangkar per halaman."],
  ["Zavora Adventure", "Model glTF denah CAD sungguhan (Rapid 3D, CC BY 4.0) dengan manifest ZEM: tabrakan, navigasi graf pintu, matahari nyata (algoritma NOAA, lintang Bandung), Jalan/Dollhouse/Denah/Tur, hotspot, pin kritik."],
  ["Zavai", "Registry aksi Zod, schema dinamis dari manifest (tidak bisa mengarang ruangan), executor lengkap secara compile-time, kursor cahaya, Jejak Zavai + undo, input suara (Web Speech), /api/jev ke OpenRouter bila kunci tersedia."],
  ["Audio", "Rekaman nyata lewat WebAudio dengan analyser yang sama; mesin prosedural tetap ada untuk demo solo/mute stem dan sebagai cadangan bila rekaman gagal dimuat."],
  ["Studio Hours", "Timer bersama dari jam dinding, kehadiran dan sapaan lintas perangkat (Durable Object per ruang), obrolan yang hanya terbuka saat istirahat, mode monitor kedua yang sinkron antar jendela."],
  ["Soft-gate & akun demo", "Niat visitor disimpan, lalu dijalankan otomatis begitu masuk sebagai Zavora Demo."],
];

const SIMULASI = [
  ["Data", "Kreator dan Ruang adalah seed showcase. Karya memakai media open-license (Wikimedia Commons) dan tautan ke karya web dari showcase three.js sebagai data uji, dengan kredit di halaman detail. Di produksi: Founding Creators mengunggah lewat composer asli."],
  ["Penghuni Studio Hours", "Selain orang yang benar-benar tersambung, meja-meja contoh dihitung dari jam dinding supaya ruang terasa hidup saat sepi."],
  ["Auth", "Semua cara masuk langsung menjadi akun Zavora Demo; antarmuka store sama dengan versi Supabase Auth."],
  ["Model AI", "SigLIP/CLAP di worker GPU diganti vektor tersimpan + analisis sinyal di browser. Zavai memilih suasana langit dari bobot Rasa tiap tema."],
  ["3D import", "Model glTF dikompres manual, ruangan diukur dari denahnya. Belum melewati pipeline FBX/IFC otomatis."],
];

const TIDAK = ["Pembayaran & escrow (Midtrans/Xendit)", "DM & notifikasi realtime", "Moderasi penuh & dashboard admin", "i18n (English)", "Engine Objek lengkap, Kanvas Dalam, Waktu, Sandbox iframe origin terpisah, Cerita"];

export default function TentangPage() {
  return (
    <AppShell>
      <article className="mx-auto max-w-3xl">
        <Eyebrow>Tentang showcase ini</Eyebrow>
        <h1 className="mt-4 heading-1">Kedalaman mengalahkan keluasan.</h1>
        <p className="mt-3 text-[16px] leading-relaxed text-muted">Satu jalur emas yang sungguhan, empat momen wow, dan detail Quiet Precision. Halaman ini jujur soal apa yang nyata, apa yang disimulasikan, dan apa yang sengaja belum dibangun.</p>

        <h2 className="mt-12 heading-2">Nyata dan berjalan</h2>
        <dl className="mt-4 divide-y divide-line rounded-lg border border-line bg-surface">
          {NYATA.map(([t, d]) => (
            <div key={t} className="grid gap-1 p-5 sm:grid-cols-[200px_1fr]"><dt className="font-semibold">{t}</dt><dd className="text-[14px] text-muted">{d}</dd></div>
          ))}
        </dl>

        <h2 className="mt-12 heading-2">Disimulasikan (dan kenapa)</h2>
        <dl className="mt-4 divide-y divide-line rounded-lg border border-line bg-surface">
          {SIMULASI.map(([t, d]) => (
            <div key={t} className="grid gap-1 p-5 sm:grid-cols-[200px_1fr]"><dt className="font-semibold">{t}</dt><dd className="text-[14px] text-muted">{d}</dd></div>
          ))}
        </dl>

        <h2 className="mt-12 heading-2">Sengaja belum dibangun</h2>
        <ul className="mt-4 space-y-2 text-[15px]">{TIDAK.map((t) => <li key={t} className="flex gap-3"><span className="text-accent">·</span>{t}</li>)}</ul>

        <h2 className="mt-12 heading-2">Coba jalur demonya</h2>
        <ol className="mt-4 space-y-2 text-[15px]">
          <li>1. <Link href="/" className="font-semibold text-accent">Landing</Link>: geser Mood Pad, pilih craft.</li>
          <li>2. <Link href="/k/k-gadis-payung" className="font-semibold text-accent">Gadis Payung</Link>: Titik Silang, Lensa, kritik.</li>
          <li>3. Tekan Apresiasi sebagai tamu → pilih cara masuk → apresiasi terkirim otomatis.</li>
          <li>4. <Link href="/galaksi" className="font-semibold text-accent">Galaksi</Link>, <Link href="/imersif/buku/b-kos-angker" className="font-semibold text-accent">Buku</Link>, <Link href="/imersif/dunia/rumah-dago" className="font-semibold text-accent">Rumah Kompak Dago</Link>.</li>
          <li>5. Ctrl+K → &ldquo;aku mau lihat-lihat rumah&rdquo;, lalu di dalam rumah: &ldquo;bawa aku ke dapur, jam 5 sore&rdquo;.</li>
        </ol>
      </article>
    </AppShell>
  );
}
