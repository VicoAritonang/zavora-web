import { z } from "zod";
import { authMode, handle, HttpError, requireUser } from "@/lib/auth/session";
import { kenalkan, studioRepo, type Aktor, type RumahInfo } from "@/lib/db/studio";
import { perMinute } from "@/lib/ratelimit";
import { KODE_RE, rumahRoom, type Peran } from "@/lib/studio/protocol";
import { buatTiket, rahasiaTiket } from "@/lib/studio/tiket";

/**
 * Rumah Studio Hours: buat rumah, undang teman, ketuk pintu, putuskan
 * ketukan, dan ambil tiket masuk ruang (Durable Object). Satu route dengan
 * `aksi` supaya Worker tetap ramping.
 */

const PRIVATE = { "cache-control": "private, no-store" };
const HANDLE = z.string().regex(/^[a-z0-9][a-z0-9._]{1,28}[a-z0-9]$/);
const KODE = z.string().regex(KODE_RE);
const NAMA = z.string().trim().min(1).max(40);
const MAX_UNDANGAN_PER_JAM = 30;

/** Mode live: sesi cookie. Mode demo (tanpa database): identitas dari peramban, hanya untuk mencoba. */
async function aktor(req: Request): Promise<Aktor> {
  if (authMode() === "live") {
    const u = await requireUser();
    return { id: u.id, handle: u.handle, name: u.name };
  }
  try {
    const v = JSON.parse(req.headers.get("x-zv-demo") ?? "null") as { handle?: string; name?: string } | null;
    const h = HANDLE.parse(v?.handle);
    return { id: h, handle: h, name: (v?.name ?? h).slice(0, 40) };
  } catch {
    throw new HttpError(401, "Masuk dulu untuk membuka rumah.");
  }
}

async function milikku(kode: string, a: Aktor): Promise<RumahInfo> {
  const r = await studioRepo().info(kode);
  if (!r) throw new HttpError(404, "Rumah tidak ditemukan.");
  if (r.pemilik.handle !== a.handle) throw new HttpError(403, "Hanya tuan rumah yang bisa melakukan ini.");
  return r;
}

function secret() {
  const s = rahasiaTiket(process.env as Record<string, string | undefined>);
  if (!s) throw new HttpError(503, "Rumah belum bisa dibuka (rahasia tiket belum diatur).");
  return s;
}

/** Rumahku, undangan untukku, dan teman untuk diundang. */
export const GET = handle(async (req: Request) => {
  const a = await aktor(req);
  const repo = studioRepo();
  const [rumah, undangan, teman] = await Promise.all([repo.rumahSaya(a), repo.untukku(a), repo.teman(a)]);
  const anggota = rumah ? await repo.anggota(rumah.kode) : [];
  return Response.json({ rumah, anggota, undangan, teman }, { headers: PRIVATE });
});

const Aksi = z.discriminatedUnion("aksi", [
  z.object({ aksi: z.literal("buat"), nama: NAMA.optional() }),
  z.object({ aksi: z.literal("tiket"), kode: KODE }),
  z.object({ aksi: z.literal("undang"), kode: KODE, handle: HANDLE }),
  z.object({ aksi: z.literal("putuskan"), kode: KODE, handle: HANDLE, terima: z.boolean() }),
  z.object({ aksi: z.literal("atur"), kode: KODE, nama: NAMA.optional(), kunci: z.boolean().optional() }),
  z.object({ aksi: z.literal("keluar"), kode: KODE }),
  z.object({ aksi: z.literal("anggota"), kode: KODE }),
]);

export const POST = handle(async (req: Request) => {
  const a = await aktor(req);
  if (!(await perMinute("act", a.id))) throw new HttpError(429, "Pelan-pelan dulu ya.");
  const body = Aksi.parse(await req.json());
  const repo = studioRepo();

  switch (body.aksi) {
    case "buat": {
      const rumah = await repo.buat(a, body.nama ?? `Rumah ${a.name.split(" ")[0]}`.slice(0, 40));
      return Response.json({ rumah }, { headers: PRIVATE });
    }

    case "tiket": {
      const rumah = await repo.info(body.kode);
      if (!rumah) throw new HttpError(404, "Rumah tidak ditemukan. Mungkin tautannya salah.");
      let peran: Peran;
      if (rumah.pemilik.handle === a.handle) peran = "tuan";
      else {
        const st = await repo.status(body.kode, a.handle);
        if (st === "ditolak") throw new HttpError(403, "Tuan rumah belum membukakan pintu untukmu.");
        if (st === "anggota") peran = "anggota";
        else if (st === "diundang" || !rumah.kunci) {
          // Undangan diterima dengan masuk; rumah terbuka menerima siapa pun yang punya tautannya.
          await repo.setStatus(body.kode, a.handle, "anggota", null);
          peran = "anggota";
        } else {
          if (st !== "mengetuk") {
            await repo.setStatus(body.kode, a.handle, "mengetuk", a);
            await repo.kabari(rumah.pemilik.handle, "rumah_ketuk", a, { kode: rumah.kode, nama: rumah.nama });
          }
          peran = "ketuk";
        }
      }
      kenalkan(body.kode, a);
      const room = rumahRoom(rumah.kode);
      const tiket = await buatTiket(secret(), room, { handle: a.handle, name: a.name, peran });
      return Response.json({ rumah, room, peran, tiket, aku: { handle: a.handle, name: a.name } }, { headers: PRIVATE });
    }

    case "undang": {
      const rumah = await milikku(body.kode, a);
      if (body.handle === a.handle) throw new HttpError(400, "Itu rumahmu sendiri.");
      if ((await repo.undanganSejamTerakhir(a)) >= MAX_UNDANGAN_PER_JAM) throw new HttpError(429, "Sudah banyak undangan dalam sejam. Coba lagi nanti.");
      const st = await repo.status(body.kode, body.handle);
      if (st !== "anggota") {
        const ok = await repo.setStatus(body.kode, body.handle, st === "mengetuk" ? "anggota" : "diundang", a);
        if (!ok) throw new HttpError(404, `@${body.handle} tidak ditemukan.`);
        await repo.kabari(body.handle, "rumah_undangan", a, { kode: rumah.kode, nama: rumah.nama });
      }
      return Response.json({ ok: true, anggota: await repo.anggota(body.kode) }, { headers: PRIVATE });
    }

    case "putuskan": {
      await milikku(body.kode, a);
      if (body.handle === a.handle) throw new HttpError(400, "Itu kamu sendiri.");
      await repo.setStatus(body.kode, body.handle, body.terima ? "anggota" : "ditolak", a);
      return Response.json({ ok: true, anggota: await repo.anggota(body.kode) }, { headers: PRIVATE });
    }

    case "atur": {
      await milikku(body.kode, a);
      await repo.atur(body.kode, { nama: body.nama, kunci: body.kunci });
      return Response.json({ rumah: await repo.info(body.kode) }, { headers: PRIVATE });
    }

    case "keluar": {
      const rumah = await repo.info(body.kode);
      if (rumah && rumah.pemilik.handle !== a.handle) await repo.hapus(body.kode, a.handle);
      return Response.json({ ok: true }, { headers: PRIVATE });
    }

    case "anggota": {
      const rumah = await repo.info(body.kode);
      if (!rumah) throw new HttpError(404, "Rumah tidak ditemukan.");
      const list = await repo.anggota(body.kode);
      const tuan = rumah.pemilik.handle === a.handle;
      if (!tuan && (await repo.status(body.kode, a.handle)) !== "anggota") throw new HttpError(403, "Belum jadi penghuni rumah ini.");
      return Response.json({ anggota: tuan ? list : list.filter((m) => m.status === "anggota") }, { headers: PRIVATE });
    }
  }
});
