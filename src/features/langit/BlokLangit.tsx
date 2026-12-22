"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { Sparkles } from "lucide-react";
import { bintangHariIni, hariWib, rasiBerjalan, sinyalAktif, tawaranUntuk } from "@/lib/langit/aturan";
import type { Langit } from "@/lib/langit/types";
import { useSession } from "@/lib/stores/session";
import { MiniLangit } from "./MiniLangit";
import { useLangitTampil } from "./useLangit";

/** Jendela ke langit komunitas di halaman Ruang: keadaan hari ini dan satu ajakan. */
export function BlokLangit({ langit }: { langit: Langit }) {
  const daftar = useMemo(() => [langit], [langit]);
  const daftarKu = useLangitTampil(daftar);
  const [l] = daftarKu;
  const user = useSession((s) => s.user);
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => setNow(Date.now()), []);
  const jalan = rasiBerjalan(l);
  const hari = now === null ? 0 : l.bintang.filter((b) => b.hari === hariWib(now)).length;
  const sinyal = now === null ? 0 : l.bintang.filter((b) => sinyalAktif(b, now)).length;
  const sudah = now !== null && user ? bintangHariIni(l, user.handle, now) : undefined;
  const tawaran = now === null ? [] : tawaranUntuk(daftarKu, user?.handle, now);
  const kabar = [tawaran.length ? `${tawaran[0].b.bantu.length} orang menawarkan bantuan untukmu` : "", hari ? `${hari} bintang menyala hari ini` : `${l.bintang.length} bintang di langit ini`, sinyal ? `${sinyal} orang butuh bantuan` : "", jalan ? `rasi “${jalan.judul}” menunggu titik ke-${jalan.titik.length + 1}` : ""].filter(Boolean);
  return (
    <section data-tur="langit" data-theme="dark" aria-label={`Langit ${l.ruangNama}`} className="relative isolate mt-5 overflow-hidden rounded-xl bg-[#07050f] text-white">
      <div className="absolute inset-y-0 right-0 -z-10 w-full sm:w-3/4">
        <MiniLangit langit={l} zoom={0.9} />
      </div>
      <span aria-hidden className="absolute inset-0 -z-10 bg-gradient-to-t from-black/85 via-black/40 to-transparent sm:bg-gradient-to-r sm:from-[#07050f] sm:via-[#07050f]/80" />
      <div className="flex min-h-[300px] flex-col justify-end p-5 sm:min-h-[220px] sm:max-w-[60%] sm:justify-center sm:p-7">
        <h2 className="font-display text-[30px] italic leading-tight">{l.nama}</h2>
        <p className="mt-1.5 text-[14px] text-white/75">{kabar.join(", ").replace(/^./, (c) => c.toUpperCase())}.</p>
        <div className="mt-4 flex flex-wrap gap-2">
          <Link href={tawaran.length ? `/galaksi/${l.ruang}?bintang=${tawaran[0].b.id}` : sudah ? `/galaksi/${l.ruang}?bintang=${sudah.id}` : `/galaksi/${l.ruang}?tulis=1`} className="inline-flex h-10 items-center gap-2 rounded-full bg-white px-4 text-[14px] font-semibold text-[#14101f] transition hover:bg-white/90">
            <Sparkles className="h-4 w-4" /> {tawaran.length ? "Lihat tawarannya" : sudah ? "Lihat bintangmu" : "Nyalakan bintang"}
          </Link>
          <Link href={jalan ? `/galaksi/${l.ruang}?rasi=${jalan.id}` : `/galaksi/${l.ruang}`} className="inline-flex h-10 items-center rounded-full bg-white/15 px-4 text-[14px] font-semibold transition hover:bg-white/25">
            {jalan ? "Isi titik rasi" : "Buka langit"}
          </Link>
        </div>
      </div>
    </section>
  );
}
