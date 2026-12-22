import { z } from "zod";
import { safeLinkUrl } from "@/lib/core/links";
import { ROOMS } from "@/features/rumah/config";
import { naikkan } from "./naik";
import { AMBIEN, ANIMASI, BAHAN, COLS, EFEK_NAMA, FONTS, JENIS, KARTU, MAX_BLOK, MAX_ROWS, MOTIF, POLA, STATUS_BUKA, ZONA, type ProfilDoc } from "./types";

/**
 * Validasi dokumen Tata Profil (server + editor). Semua nilai yang masuk ke
 * CSS dibatasi ke enum atau hex #rrggbb, jadi isi dokumen tidak bisa
 * menyuntik CSS/HTML. Teks dibatasi panjangnya dan dirender sebagai teks.
 */

const hex = z.string().regex(/^#[0-9a-fA-F]{6}$/);
const enumOf = <T extends Record<string, unknown>>(o: T) => z.enum(Object.keys(o) as [keyof T & string, ...(keyof T & string)[]]);
const teks = (max: number) => z.string().max(max).transform((s) => s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ""));
const karyaId = z.string().regex(/^[a-z0-9-]{2,64}$/);
const handle = z.string().regex(/^[a-z0-9._]{2,30}$/);
const barangId = z.string().regex(/^[a-z]+-[a-z0-9-]{2,40}$/);

const Tema = z.object({
  preset: z.string().max(24),
  warna: z.object({ bg: hex, surface: hex, ink: hex, muted: hex, accent: hex, line: hex }),
  huruf: z.object({ judul: enumOf(FONTS), isi: enumOf(FONTS) }),
  radius: z.number().int().min(0).max(32),
  kartu: enumOf(KARTU),
  latar: z.object({ pola: enumOf(POLA), warna: hex, kuat: z.number().min(0).max(1) }),
  animasi: enumOf(ANIMASI),
  ambien: enumOf(AMBIEN),
  bingkai: barangId.nullable(),
  efekNama: enumOf(EFEK_NAMA),
  lebar: z.enum(["normal", "lebar"]),
});

const Gaya = z.object({
  latar: hex.nullable().optional(),
  tinta: hex.nullable().optional(),
  kartu: enumOf(KARTU).nullable().optional(),
  judul: teks(60).optional(),
  rata: z.enum(["kiri", "tengah"]).optional(),
});

const rect = { id: z.string().regex(/^[a-z0-9]{1,24}$/), x: z.number().int().min(0).max(COLS - 1), y: z.number().int().min(0).max(MAX_ROWS), w: z.number().int().min(1).max(COLS), h: z.number().int().min(1).max(MAX_ROWS), gaya: Gaya };

const url = z.string().max(500).refine((u) => u === "" || !!safeLinkUrl(u), "Alamat harus http(s)");

const Blok = z.discriminatedUnion("jenis", [
  z.object({ ...rect, jenis: z.literal("identitas"), isi: z.object({ varian: z.enum(["poster", "tengah", "ringkas"]), tagline: teks(160).optional() }) }),
  z.object({ ...rect, jenis: z.literal("kartunama"), isi: z.object({ peran: teks(60), keahlian: z.array(teks(28)).max(5), catatan: teks(120), bahan: enumOf(BAHAN) }) }),
  z.object({ ...rect, jenis: z.literal("proyek"), isi: z.object({ items: z.array(z.object({ judul: teks(60), ringkas: teks(180), peran: teks(48), tahun: teks(16), alat: z.array(teks(24)).max(6), url, warna: hex, motif: enumOf(MOTIF) })).max(8), tampilan: z.enum(["panggung", "daftar"]) }) }),
  z.object({ ...rect, jenis: z.literal("buka"), isi: z.object({ status: enumOf(STATUS_BUKA), untuk: z.array(teks(40)).max(5), catatan: teks(160), url, ajakan: teks(28) }) }),
  z.object({ ...rect, jenis: z.literal("angka"), isi: z.object({ items: z.array(z.object({ nilai: teks(14), label: teks(80) })).max(6) }) }),
  z.object({ ...rect, jenis: z.literal("alat"), isi: z.object({ items: z.array(teks(24)).max(30), tampilan: z.enum(["pita", "awan"]) }) }),
  z.object({ ...rect, jenis: z.literal("tanya"), isi: z.object({ items: z.array(z.object({ t: teks(90), j: teks(280) })).max(8) }) }),
  z.object({ ...rect, jenis: z.literal("waktu"), isi: z.object({ kota: teks(40), zona: enumOf(ZONA), catatan: teks(80) }) }),
  z.object({ ...rect, jenis: z.literal("tautan"), isi: z.object({ tampilan: z.enum(["ubin", "ikon", "daftar"]), halaman: z.boolean() }) }),
  z.object({ ...rect, jenis: z.literal("rumah"), isi: z.object({}) }),
  z.object({ ...rect, jenis: z.literal("karya"), isi: z.object({ sumber: z.enum(["semua", "pilihan", "jejak"]), ids: z.array(karyaId).max(24), tampilan: z.enum(["kisi", "masonry", "pita"]), kolom: z.number().int().min(1).max(5) }) }),
  z.object({ ...rect, jenis: z.literal("favorit"), isi: z.object({ ids: z.array(karyaId).max(8), jumlah: z.number().int().min(3).max(8) }) }),
  z.object({ ...rect, jenis: z.literal("pengaruh"), isi: z.object({ items: z.array(z.object({ handle, catatan: teks(100) })).max(8) }) }),
  z.object({ ...rect, jenis: z.literal("kurasi"), isi: z.object({ judul: teks(60), deskripsi: teks(200), ids: z.array(karyaId).max(24) }) }),
  z.object({ ...rect, jenis: z.literal("teks"), isi: z.object({ isi: teks(1200), ukuran: z.enum(["kecil", "sedang", "besar", "raksasa"]), gaya: z.enum(["biasa", "kutipan", "manifesto"]) }) }),
  z.object({ ...rect, jenis: z.literal("sedang"), isi: z.object({ mengerjakan: teks(80), mendengarkan: teks(80), membaca: teks(80), belajar: teks(80) }) }),
  z.object({ ...rect, jenis: z.literal("perjalanan"), isi: z.object({ items: z.array(z.object({ tahun: teks(12), teks: teks(140) })).max(12) }) }),
  z.object({ ...rect, jenis: z.literal("etalase"), isi: z.object({ ids: z.array(barangId).max(8) }) }),
  z.object({ ...rect, jenis: z.literal("pemutar"), isi: z.object({ url }) }),
  z.object({ ...rect, jenis: z.literal("hiasan"), isi: z.object({ bentuk: z.string().regex(/^[a-z0-9-]{2,40}$/), warna: hex, putar: z.number().int().min(-180).max(180), gerak: z.enum(["diam", "melayang", "berputar", "berdenyut"]), teks: teks(40) }) }),
  z.object({ ...rect, jenis: z.literal("signal"), isi: z.object({}) }),
  z.object({ ...rect, jenis: z.literal("crew"), isi: z.object({}) }),
]);

const Elemen = z.object({
  id: z.string().regex(/^[a-z0-9]{1,24}$/),
  ruang: z.enum(ROOMS.map((r) => r.id) as ["studio", "galeri", "piala", "tamu"]),
  benda: z.string().regex(/^[a-z0-9-]{2,40}$/),
  x: z.number().min(-100).max(1100),
  y: z.number().min(-100).max(725),
  s: z.number().min(0.3).max(2.5),
  flip: z.boolean(),
  hue: z.number().int().min(0).max(360),
  varian: z.number().int().min(0).max(8),
  lapis: z.enum(["belakang", "depan"]),
  teks: teks(24).optional(),
});

// Tatanan rumah lama (dinding, lantai, jendela, ...) divalidasi longgar per kunci; nilai yang tidak dikenal dibuang di klien.
const Rumah = z
  .object({
    dinding: z.string().max(20),
    lantai: z.string().max(20),
    jendela: z.string().max(20),
    cahaya: z.string().max(20),
    bingkai: z.string().max(20),
    meja: z.string().max(20),
    galeri: z.array(z.string().max(64)).max(6),
    motto: teks(40),
    penghuni: z.object({ kulit: z.number().int().min(0).max(4), rambut: z.string().max(12), warnaRambut: hex, baju: z.number().int().min(0).max(360), aksesori: z.string().max(12) }),
    ruangan: z.array(z.string().max(10)).max(4),
    posisi: z.enum(["meja", "sofa"]),
    elemen: z.array(Elemen).max(80),
  })
  .partial();

export const ProfilDocSchema = z.object({
  v: z.literal(1),
  tema: Tema,
  blok: z.array(Blok).min(1).max(MAX_BLOK),
  rumah: Rumah,
  tiruDari: handle.nullable().optional(),
});

/** Validasi + cek kunci jenis blok yang dikenal; lempar ZodError bila tidak sah. */
export function parseDoc(input: unknown): ProfilDoc {
  const doc = ProfilDocSchema.parse(naikkan(input)) as ProfilDoc;
  for (const b of doc.blok) if (!(b.jenis in JENIS)) throw new Error("jenis blok tidak dikenal");
  return doc;
}

/** Barang toko yang dipakai dokumen (bingkai, efek, latar, stiker, etalase, benda rumah): harus dimiliki. */
export function barangDipakai(doc: ProfilDoc): string[] {
  const out = new Set<string>();
  if (doc.tema.bingkai) out.add(doc.tema.bingkai);
  if (EFEK_NAMA[doc.tema.efekNama].toko) out.add(EFEK_NAMA[doc.tema.efekNama].toko!);
  if (POLA[doc.tema.latar.pola].toko) out.add(POLA[doc.tema.latar.pola].toko!);
  for (const b of doc.blok) {
    if (b.jenis === "etalase") b.isi.ids.forEach((id) => out.add(id));
    if (b.jenis === "hiasan" && b.isi.bentuk.startsWith("stiker-")) out.add(b.isi.bentuk);
  }
  for (const e of doc.rumah.elemen ?? []) if (e.benda.startsWith("benda-")) out.add(e.benda);
  return [...out];
}
