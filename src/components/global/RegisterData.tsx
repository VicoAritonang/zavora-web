"use client";

import { useState } from "react";
import type { Creator, Karya } from "@/lib/core/types";
import { registerCreator, registerKarya } from "@/lib/data/registry";

/**
 * Daftarkan data dari database ke katalog klien SEBELUM saudara berikutnya
 * dirender, jadi komponen yang memakai `getKarya`/`findCreator` sinkron
 * langsung menemukannya (SSR maupun hidrasi). Letakkan sebelum view-nya.
 */
export function RegisterData({ karya = [], creators = [] }: { karya?: Karya[]; creators?: Creator[] }) {
  useState(() => {
    for (const c of creators) registerCreator(c);
    registerKarya(karya);
    return true;
  });
  return null;
}
