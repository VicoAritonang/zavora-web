import { RASA_DIMS, type FeedItem, type Karya, type KaryaFormat, type RasaVector } from "@/lib/core/types";

/**
 * Pabrik mock data untuk unit test. Tidak bergantung pada seed showcase,
 * jadi tes tetap stabil walau isi lib/data berubah.
 */

let n = 0;

export function mockRasa(scores: Partial<RasaVector> = {}): RasaVector {
  const v = {} as RasaVector;
  for (const d of RASA_DIMS) v[d] = scores[d] ?? 0.1;
  return v;
}

export function mockKarya(overrides: Partial<Karya> = {}): Karya {
  n++;
  return {
    id: `mock-${n}`,
    slug: `mock-${n}`,
    title: `Karya Mock ${n}`,
    format: "kanvas",
    craft: "ilustrasi",
    sub: "Mock",
    owner: "raka",
    hoursAgo: 1,
    description: "Karya untuk pengujian.",
    tools: [],
    tags: [],
    rasa: mockRasa(),
    palette: ["#111111", "#222222", "#333333", "#444444", "#555555"],
    art: { scene: "blobs", seed: n, ratio: 1 },
    aiLabel: "none",
    appreciations: 0,
    critiques: [],
    comments: [],
    ...overrides,
  };
}

export const karyaItem = (format: KaryaFormat, extra: Partial<Karya> = {}): FeedItem => ({
  kind: "karya",
  karya: mockKarya({ format, ...extra }),
});

export function formatOf(item: FeedItem): string {
  return item.kind === "karya" || item.kind === "tunas" || item.kind === "jejak" ? item.karya.format : item.kind;
}
