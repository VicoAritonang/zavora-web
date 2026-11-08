import Link from "next/link";
import { ZavoraSymbol } from "@/components/brand/Brand";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center px-6 text-center">
      <ZavoraSymbol className="h-14 w-14 opacity-80" />
      <p className="mt-8 font-display text-4xl font-light">Dua bentuk ini belum bertemu di sini.</p>
      <p className="mt-3 max-w-sm text-muted">Halaman yang kamu cari tidak ada, atau sudah pindah ke Ruang lain.</p>
      <div className="mt-8 flex gap-2">
        <Link href="/jelajah" className="inline-flex h-11 items-center rounded-full bg-accent px-5 text-sm font-semibold text-on-accent">Jelajah karya</Link>
        <Link href="/" className="inline-flex h-11 items-center rounded-full border border-line-strong px-5 text-sm font-semibold">Ke awal</Link>
      </div>
    </main>
  );
}
