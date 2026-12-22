"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, LifeBuoy, Waypoints } from "lucide-react";
import { Avatar } from "@/components/ui/primitives";
import { themePreview } from "@/features/galaksi/themes";
import { rasiBerjalan, sinyalAktif, tawaranUntuk } from "@/lib/langit/aturan";
import type { Langit } from "@/lib/langit/types";
import { lalu } from "@/lib/langit/warna";
import { seedGalaxies } from "@/lib/galaksi/catalog";
import { useSession } from "@/lib/stores/session";
import { cn } from "@/lib/utils";
import { MiniLangit } from "./MiniLangit";
import { namaOrang } from "./Panel";
import { useLangitTampil } from "./useLangit";

function KartuLangit({ l, besar, milikku }: { l: Langit; besar: boolean; milikku: boolean }) {
  const look = themePreview(l.tema);
  const jalan = rasiBerjalan(l);
  const maju = Math.min(1, l.pekan.cahaya / l.pekan.target);
  return (
    <Link href={`/galaksi/${l.ruang}`} data-theme="dark" className="group relative isolate flex h-full flex-col justify-end overflow-hidden rounded-[24px] text-white outline-offset-4" style={{ background: "#07050f" }}>
      <MiniLangit langit={l} cy={besar ? 0.44 : 0.4} zoom={besar ? 1 : 1.12} className="absolute inset-0 -z-10 transition-transform duration-[1.4s] ease-[var(--ease-emphasized)] motion-safe:group-hover:scale-[1.06]" />
      <span aria-hidden className="absolute inset-x-0 bottom-0 -z-10 h-3/5 bg-gradient-to-t from-black/85 via-black/45 to-transparent" />
      <span className={cn("block", besar ? "p-6 sm:p-7" : "p-5")}>
        <span className="block text-[13px] text-white/70">{l.ruangNama}{milikku && " · Ruangmu"}</span>
        <span className={cn("block truncate font-display italic leading-tight", besar ? "text-[34px] sm:text-[44px]" : "text-[26px]")}>{l.nama}</span>
        {besar && l.kalimat && <span className="mt-1.5 line-clamp-2 block max-w-lg text-[15px] text-white/75">{l.kalimat}</span>}
        <span className="mt-3 flex items-center gap-3 text-[12px] text-white/70">
          <span aria-hidden className="h-1 w-20 overflow-hidden rounded-full bg-white/20">
            <span className="block h-full rounded-full" style={{ width: `${maju * 100}%`, background: look.glow }} />
          </span>
          <span className="tabular">{l.pekan.cahaya >= l.pekan.target ? "Aurora menyala" : `${l.pekan.cahaya} dari ${l.pekan.target} cahaya pekan ini`}</span>
        </span>
        {jalan && (
          <span className="mt-2 flex items-center gap-1.5 truncate text-[13px] font-semibold text-white/90">
            <Waypoints className="h-3.5 w-3.5 shrink-0" /> <span className="truncate">{jalan.judul}</span> <span className="tabular shrink-0 font-normal text-white/60">titik {jalan.titik.length + 1}/{jalan.jumlah}</span>
          </span>
        )}
      </span>
    </Link>
  );
}

/** Kartu utama memakan empat petak; kartu terakhir melebar supaya baris penutup selalu penuh. */
const PENUTUP = (n: number) => cn((n + 3) % 2 === 1 && "sm:col-span-2", ["lg:col-span-1", "lg:col-span-3", "lg:col-span-2"][(n + 3) % 3]);

/** Daftar langit komunitas. 2D dan ringan: tiap kartu melukis letak bintang yang sebenarnya, tanpa Three.js. */
export function PetaLangit({ data, dibuat }: { data: Langit[]; dibuat: number }) {
  const semua = useLangitTampil(data);
  const gabung = useSession((s) => s.joinedRooms);
  const user = useSession((s) => s.user);
  const router = useRouter();
  const tema = useSearchParams().get("tema");
  const suasana = seedGalaxies.find((g) => g.slug === tema);
  const [now, setNow] = useState(dibuat);
  const [siap, setSiap] = useState(false);
  useEffect(() => {
    setNow(Date.now());
    setSiap(true);
  }, []);
  const tawaran = siap ? tawaranUntuk(semua, user?.handle, now) : [];
  const milik = useMemo(() => new Set(siap ? gabung : []), [siap, gabung]);
  // Ruangku dulu, lalu yang paling ramai pekan ini.
  const urut = useMemo(
    () => [...semua].sort((a, b) => Number(milik.has(b.ruang)) - Number(milik.has(a.ruang)) || b.pekan.cahaya - a.pekan.cahaya).filter((l) => !suasana || l.tema === suasana.theme),
    [semua, milik, suasana],
  );
  const sinyal = useMemo(
    () => semua.flatMap((l) => l.bintang.filter((b) => sinyalAktif(b, now)).map((b) => ({ l, b }))).sort((a, b) => Number(milik.has(b.l.ruang)) - Number(milik.has(a.l.ruang)) || Date.parse(b.b.dibuat) - Date.parse(a.b.dibuat)).slice(0, 6),
    [semua, now, milik],
  );
  return (
    <>
      <div data-tur="galaksi-suasana" role="group" aria-label="Saring menurut suasana" className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
        {[{ slug: "", name: "Semua suasana" }, ...seedGalaxies].map((g) => {
          const aktif = (suasana?.slug ?? "") === g.slug;
          return (
            <button key={g.slug} type="button" aria-pressed={aktif} onClick={() => router.replace(g.slug ? `/galaksi?tema=${g.slug}` : "/galaksi", { scroll: false })} className={cn("inline-flex h-9 shrink-0 items-center gap-2 rounded-full border px-3.5 text-[13px] font-semibold transition-colors", aktif ? "border-ink bg-ink text-bg" : "border-line bg-surface text-muted hover:border-line-strong hover:text-ink")}>
              {g.slug && <span aria-hidden className="h-3 w-3 rounded-full" style={{ background: themePreview(g.slug).glow }} />}
              {g.name}
            </button>
          );
        })}
      </div>
      {suasana && <p className="mt-4 max-w-2xl text-[15px] text-muted">{suasana.description}</p>}

      {tawaran.map(({ l, b }) => (
        <Link key={b.id} href={`/galaksi/${l.ruang}?bintang=${b.id}`} className="group mt-6 flex items-center gap-3 rounded-2xl bg-accent-soft p-4">
          <Avatar handle={b.bantu[0]} size={40} />
          <span className="min-w-0 flex-1">
            <span className="block text-[15px] font-semibold">{namaOrang(b.bantu[0])}{b.bantu.length > 1 && ` dan ${b.bantu.length - 1} orang lain`} mau membantumu</span>
            <span className="block truncate text-[13px] text-muted">Untuk sinyalmu di {l.ruangNama}: {b.kalimat}</span>
          </span>
          <ArrowRight aria-hidden className="h-4 w-4 shrink-0 text-accent transition-transform group-hover:translate-x-0.5" />
        </Link>
      ))}

      <ul className="mt-6 grid auto-rows-[minmax(300px,auto)] grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {urut.map((l, i) => (
          <li key={l.ruang} data-tur={i === 0 ? "galaksi-pertama" : undefined} className={cn(i === 0 && urut.length > 2 && "max-sm:min-h-[420px] sm:col-span-2 sm:row-span-2", i > 0 && i === urut.length - 1 && urut.length > 2 && PENUTUP(urut.length))}>
            <KartuLangit l={l} besar={i === 0 && urut.length > 2} milikku={milik.has(l.ruang)} />
          </li>
        ))}
      </ul>
      {!urut.length && <p className="mt-2 text-[15px] text-muted">Belum ada komunitas yang memakai suasana ini. Host bisa memilihnya dari halaman Tata langit di Ruang.</p>}

      {sinyal.length > 0 && !suasana && (
        <section data-tur="galaksi-sinyal" className="mt-12">
          <h2 className="heading-2">Ada yang butuh bantuan</h2>
          <p className="mt-1 text-[15px] text-muted">Sinyal dari semua langit. Tawarkan bantuan, dan namamu tampil di sinyalnya.</p>
          <ul className="mt-5 grid gap-x-8 sm:grid-cols-2">
            {sinyal.map(({ l, b }) => (
              <li key={b.id} className="border-t border-line">
                <Link href={`/galaksi/${l.ruang}?bintang=${b.id}`} className="group flex items-start gap-3 py-4">
                  <Avatar handle={b.handle} size={36} />
                  <span className="min-w-0 flex-1">
                    <span className="block text-[15px] font-semibold leading-snug group-hover:text-accent">{b.kalimat}</span>
                    <span className="mt-0.5 block text-[13px] text-muted">{namaOrang(b.handle)} di {l.ruangNama} · {lalu(b.dibuat, now)}</span>
                  </span>
                  <LifeBuoy aria-hidden className="mt-1 h-4 w-4 shrink-0 text-faint transition-colors group-hover:text-accent" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      <p className="mt-10 text-[14px] text-muted">
        Belum punya komunitas?{" "}
        <Link href="/ruang" data-tur="ke-ruang" className="inline-flex items-center gap-1 font-semibold text-accent">
          Cari Ruang yang cocok <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </p>
    </>
  );
}
