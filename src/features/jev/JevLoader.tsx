"use client";

import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { onIdle } from "@/lib/utils";
import { useJev } from "./store";

/**
 * Zavai dimuat sebagai progressive enhancement (ADR-005): registry Zod, parser,
 * dan executor (~50 KB gzip) tidak ikut JS awal. Bundel dimuat saat browser
 * idle, atau seketika saat pengguna menekan Ctrl+K / memanggil Zavai.
 * Permintaan yang datang sebelum bundel siap diantrikan, bukan dibuang.
 */
const JevLayer = dynamic(() => import("./JevLayer").then((m) => m.JevLayer), { ssr: false });

export function JevLoader() {
  const [ready, setReady] = useState(false);
  const queued = useRef<string[]>([]);

  useEffect(() => {
    if (ready) return;
    const load = () => setReady(true);
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        useJev.getState().setOpen(true);
        load();
      }
    };
    const onRun = (e: Event) => {
      queued.current.push((e as CustomEvent<string>).detail);
      load();
    };
    const unsub = useJev.subscribe((s) => s.open && load());
    window.addEventListener("keydown", onKey);
    window.addEventListener("jev:run", onRun);
    const cancelIdle = onIdle(load, 4000);
    return () => {
      unsub();
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("jev:run", onRun);
      cancelIdle();
    };
  }, [ready]);

  // Setelah JevLayer terpasang, kirim ulang permintaan yang sempat antre.
  useEffect(() => {
    if (!ready || !queued.current.length) return;
    const t = window.setTimeout(() => {
      for (const d of queued.current.splice(0)) window.dispatchEvent(new CustomEvent("jev:run", { detail: d }));
    }, 300);
    return () => window.clearTimeout(t);
  }, [ready]);

  return ready ? <JevLayer /> : null;
}
