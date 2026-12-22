import { z } from "zod";
import { GALAXY_THEMES, RINGS, type RingKind } from "@/lib/galaksi/types";
import { BENTUK } from "./bentuk";
import { BATAS } from "./types";

const hex = z.string().regex(/^#[0-9a-f]{6}$/i, "Warna harus hex #rrggbb");
const kalimat = z.string().trim().max(BATAS.kalimat);
const karya = z.string().min(1).max(120).optional();
const idBintang = z.string().regex(/^b_[a-z2-7]{12}$/);
const idRasi = z.string().regex(/^r_[a-z2-7]{12}$/);
const koordinat = z.number().int().min(-1000).max(1000);

export const AksiInput = z.discriminatedUnion("aksi", [
  z.object({ aksi: z.literal("nyala"), jenis: z.enum(["kabar", "sinyal"]), kalimat, karya, x: koordinat, y: koordinat, warna: z.number().int().min(0).max(11) }),
  z.object({ aksi: z.literal("padam"), bintang: idBintang }),
  z.object({ aksi: z.literal("sinar"), bintang: idBintang, on: z.boolean(), bantu: z.boolean().optional() }),
  z.object({ aksi: z.literal("terjawab"), bintang: idBintang }),
  z.object({ aksi: z.literal("rasi-buka"), bentuk: z.enum(Object.keys(BENTUK) as [string, ...string[]]), judul: z.string().trim().min(1).max(60), ajakan: z.string().trim().max(200) }),
  z.object({ aksi: z.literal("rasi-isi"), rasi: idRasi, urut: z.number().int().min(0).max(15), kalimat, karya }),
  z.object({ aksi: z.literal("rasi-tutup"), rasi: idRasi }),
]);

export const LangitInput = z.object({
  nama: z.string().trim().min(1, "Nama langit wajib diisi").max(40),
  kalimat: z.string().trim().max(140),
  tema: z.enum(GALAXY_THEMES),
  look: z.object({
    style: z.union([z.literal(0), z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5)]),
    colors: z.tuple([hex, hex, hex]),
    atmo: hex,
    ring: z.enum(Object.keys(RINGS) as [RingKind, ...RingKind[]]),
  }),
  sematan: z.array(z.string().min(1).max(120)).max(BATAS.sematan),
});
export type LangitInput = z.infer<typeof LangitInput>;
