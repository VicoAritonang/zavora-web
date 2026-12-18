import { z } from "zod";
import { LIMITS, RINGS, type RingKind } from "./types";

/** Validasi planet dari pengelola Ruang (API, dan editor untuk pesan galat lebih awal). */
const hex = z.string().regex(/^#[0-9a-f]{6}$/i, "Warna harus hex #rrggbb");

export const PlanetInput = z.object({
  galaxy: z.string().regex(/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/),
  name: z.string().trim().min(1, "Nama planet wajib diisi").max(40),
  line: z.string().trim().max(200),
  look: z.object({
    style: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
    colors: z.tuple([hex, hex, hex]),
    atmo: hex,
    ring: z.enum(Object.keys(RINGS) as [RingKind, ...RingKind[]]),
  }),
  showcase: z.array(z.string().min(1).max(120)).max(LIMITS.showcase),
  status: z.enum(["draft", "live"]),
});
