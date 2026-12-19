"use client";

import Link from "next/link";
import { Avatar, Eyebrow } from "@/components/ui/primitives";
import { Stagger, StaggerItem } from "@/components/ui/motion";
import { getCreator } from "@/lib/data/creators";
import { MiniPapan } from "./MiniPapan";
import { PRESETS } from "./presets";
import { TiruButton } from "./ProfilTata";
import { FONTS, type ProfilDoc } from "./types";

export interface KartuGaya {
  handle: string;
  doc: ProfilDoc;
  jumlah: number;
}

/**
 * Galeri Gaya: tata letak profil yang bisa ditiru, seperti berbagi denah
 * base. Diurutkan dari yang paling sering ditiru.
 */
export function GayaView({ list }: { list: KartuGaya[] }) {
  return (
    <div className="mx-auto max-w-[1100px]">
      <Eyebrow>Galeri Gaya</Eyebrow>
      <h1 className="mt-3 heading-1">Tiru, ubah, jadikan milikmu.</h1>
      <p className="mt-2 max-w-2xl text-[15px] text-muted">Tata letak profil dari kreator lain. Tiru susunan dan gayanya dengan satu klik, lalu isi dengan karyamu sendiri. Pembuat aslinya selalu dicantumkan.</p>
      <Stagger className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {list.map(({ handle, doc, jumlah }) => {
          const c = getCreator(handle);
          const t = doc.tema;
          return (
            <StaggerItem key={handle} className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface">
              <Link href={`/@${handle}`} className="block border-b border-line" aria-label={`Profil ${c.name}`}>
                <div className="max-h-64 overflow-hidden">
                  <MiniPapan doc={doc} />
                </div>
              </Link>
              <div className="flex flex-1 flex-col p-4">
                <div className="flex items-center gap-2.5">
                  <Avatar handle={handle} size={32} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold">{c.name}</p>
                    <p className="text-[12px] text-muted">{PRESETS[t.preset]?.label ?? "Gaya kustom"} · {doc.blok.length} blok</p>
                  </div>
                  {jumlah > 0 && <span className="tabular text-[12px] font-semibold text-accent">Ditiru {jumlah}×</span>}
                </div>
                <div className="mt-3 flex items-center gap-1.5" aria-hidden>
                  {(["bg", "surface", "accent", "ink", "line"] as const).map((k) => <span key={k} className="h-5 w-5 rounded-full border border-line" style={{ background: t.warna[k] }} />)}
                  <span className="ml-2 truncate text-[13px]" style={{ fontFamily: FONTS[t.huruf.judul].css }}>{FONTS[t.huruf.judul].label}</span>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  <TiruButton handle={handle} doc={doc} />
                  <Link href={`/@${handle}`} className="inline-flex h-8 items-center rounded-full px-3 text-[13px] font-semibold text-accent hover:bg-tint">Lihat profil →</Link>
                </div>
              </div>
            </StaggerItem>
          );
        })}
      </Stagger>
    </div>
  );
}
