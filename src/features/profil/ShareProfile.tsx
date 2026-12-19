"use client";

import dynamic from "next/dynamic";
import { useCallback, useMemo, useState } from "react";
import { Share2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Sheet } from "@/components/ui/Sheet";
import { CRAFT_LABEL } from "@/lib/core/labels";
import { getCreator } from "@/lib/data/creators";
import { karyaBy } from "@/lib/data/karya";
import { rasaOf } from "./art";

/**
 * Tombol Bagikan profil. Isi lembarnya (kartu Story di canvas, kode QR,
 * tautan bagikan) baru dimuat saat dibuka, jadi tidak ikut bundel server.
 */
const ShareBody = dynamic(() => import("./ShareBody"), { ssr: false, loading: () => <div className="h-[420px] animate-pulse bg-sunken" /> });

export function ShareProfile({ handle, isOwn, className }: { handle: string; isOwn: boolean; className?: string }) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const card = useMemo(() => {
    const c = getCreator(handle);
    return { handle, name: c.name, hue: c.hue, crafts: `${c.crafts.map((cr) => CRAFT_LABEL[cr]).join(" · ")} · ${c.city}`, rasa: rasaOf(handle, karyaBy(handle)) };
  }, [handle]);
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
