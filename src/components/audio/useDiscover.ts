"use client";

import { useEffect, useRef } from "react";
import { usePlayer } from "@/lib/stores/player";

/** Catat lagu yang benar-benar dilihat saat scroll (±1 detik di layar), untuk Ruang Dengar. */
export function useDiscover<T extends HTMLElement>(id: string) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    let timer: number | null = null;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          timer ??= window.setTimeout(() => {
            usePlayer.getState().discover(id);
            io.disconnect();
          }, 900);
        } else if (timer != null) {
          window.clearTimeout(timer);
          timer = null;
        }
      },
      { threshold: 0.6 },
    );
    io.observe(el);
    return () => {
      if (timer != null) window.clearTimeout(timer);
      io.disconnect();
    };
  }, [id]);
  return ref;
}
