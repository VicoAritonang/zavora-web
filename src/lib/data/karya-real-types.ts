import type { Craft, KaryaFormat } from "@/lib/core/types";

/** Tambahan per format: video (v,d,a), lagu (u,s,b,k), situs (u,e). */
export interface RealExtra {
  v?: string;
  d?: string;
  a?: "2.39" | "16:9" | "9:16";
  u?: string;
  s?: number;
  b?: number;
  k?: string;
  e?: 0 | 1;
}

/** [id, judul, format, craft, sub, owner, jam lalu, deskripsi, tag, rasa, palet, rasio, kredit, tambahan] */
export type RealRow = [string, string, KaryaFormat, Craft, string, string, number, string, string, string, string, number, string, RealExtra];

/** Karya seed lama yang gambarnya diganti media nyata. */
export interface RealOverride {
  p: string;
  r: number;
  c: string;
  s: 0 | 1;
}
