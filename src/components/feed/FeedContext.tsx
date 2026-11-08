"use client";

import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Fokus tengah / Spotlight (plan/15 §5.1): kartu terdekat dengan tengah
 * layar menjadi kartu aktif. Hanya satu aktif, sehingga preview video,
 * model 3D, dan maket rumah tidak berjalan bersamaan.
 */
const Ctx = createContext<{ active: string | null; register: (id: string, el: HTMLElement | null) => void }>({
  active: null,
  register: () => {},
});

export function FeedProvider({ children }: { children: ReactNode }) {
  const [active, setActive] = useState<string | null>(null);
  const els = useRef(new Map<string, HTMLElement>());
  const visible = useRef(new Set<string>());
  const io = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    const pick = () => {
      const mid = window.innerHeight / 2;
      let best: string | null = null;
      let bestD = Infinity;
      for (const id of visible.current) {
        const el = els.current.get(id);
        if (!el) continue;
        const r = el.getBoundingClientRect();
        const d = Math.abs(r.top + r.height / 2 - mid);
        if (d < bestD) {
          bestD = d;
          best = id;
        }
      }
      setActive(best);
    };
    io.current = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = (e.target as HTMLElement).dataset.feedId!;
          if (e.isIntersecting) visible.current.add(id);
          else visible.current.delete(id);
        }
        pick();
      },
      { rootMargin: "-30% 0px -30% 0px" },
    );
    for (const el of els.current.values()) io.current.observe(el);
    let raf = 0;
    const onScroll = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(pick);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io.current?.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  const register = (id: string, el: HTMLElement | null) => {
    const prev = els.current.get(id);
    if (prev && io.current) io.current.unobserve(prev);
    if (el) {
      el.dataset.feedId = id;
      els.current.set(id, el);
      io.current?.observe(el);
    } else els.current.delete(id);
  };

  return <Ctx.Provider value={{ active, register }}>{children}</Ctx.Provider>;
}

export function useFeedItem(id: string) {
  const { active, register } = useContext(Ctx);
  return { isActive: active === id, ref: (el: HTMLElement | null) => register(id, el) };
}
