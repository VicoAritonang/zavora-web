"use client";

import { createContext, useCallback, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from "react";

/**
 * Fokus tengah / Spotlight (plan/15 §5.1): kartu terdekat dengan tengah
 * layar menjadi kartu aktif. Hanya satu aktif, sehingga preview video,
 * model 3D, dan maket rumah tidak berjalan bersamaan.
 *
 * Disimpan di luar React: saat kartu aktif berganti, hanya dua kartu yang
 * dirender ulang, bukan seluruh feed.
 */
class FeedStore {
  active: string | null = null;
  private els = new Map<string, HTMLElement>();
  private visible = new Set<string>();
  private io: IntersectionObserver | null = null;
  private listeners = new Map<string, Set<() => void>>();

  private setActive(next: string | null) {
    if (next === this.active) return;
    const prev = this.active;
    this.active = next;
    if (prev) this.listeners.get(prev)?.forEach((l) => l());
    if (next) this.listeners.get(next)?.forEach((l) => l());
  }

  private pick = () => {
    const mid = window.innerHeight / 2;
    let best: string | null = null;
    let bestD = Infinity;
    for (const id of this.visible) {
      const el = this.els.get(id);
      if (!el) continue;
      const r = el.getBoundingClientRect();
      const d = Math.abs(r.top + r.height / 2 - mid);
      if (d < bestD) {
        bestD = d;
        best = id;
      }
    }
    this.setActive(best);
  };

  start() {
    this.io = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          const id = (e.target as HTMLElement).dataset.feedId!;
          if (e.isIntersecting) this.visible.add(id);
          else this.visible.delete(id);
        }
        this.pick();
      },
      { rootMargin: "-30% 0px -30% 0px" },
    );
    for (const el of this.els.values()) this.io.observe(el);
    let raf = 0;
    const onScroll = () => {
      if (!raf)
        raf = requestAnimationFrame(() => {
          raf = 0;
          this.pick();
        });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(raf);
      this.io?.disconnect();
      this.io = null;
      window.removeEventListener("scroll", onScroll);
    };
  }

  register(id: string, el: HTMLElement | null) {
    const prev = this.els.get(id);
    if (prev === el) return;
    if (prev) this.io?.unobserve(prev);
    if (el) {
      el.dataset.feedId = id;
      this.els.set(id, el);
      this.io?.observe(el);
    } else {
      this.els.delete(id);
      this.visible.delete(id);
    }
  }

  subscribe(id: string, cb: () => void) {
    let set = this.listeners.get(id);
    if (!set) this.listeners.set(id, (set = new Set()));
    set.add(cb);
    return () => {
      set.delete(cb);
    };
  }
}

const Ctx = createContext<FeedStore>(new FeedStore());

export function FeedProvider({ children }: { children: ReactNode }) {
  const [store] = useState(() => new FeedStore());
  useEffect(() => store.start(), [store]);
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}

export function useFeedItem(id: string) {
  const store = useContext(Ctx);
  const subscribe = useCallback((cb: () => void) => store.subscribe(id, cb), [store, id]);
  const isActive = useSyncExternalStore(subscribe, () => store.active === id, () => false);
  const ref = useCallback((el: HTMLElement | null) => store.register(id, el), [store, id]);
  return { isActive, ref };
}
