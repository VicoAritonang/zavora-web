import { z } from "zod";
import { handle, HttpError, requireUser } from "@/lib/auth/session";
import { beliBarang } from "@/lib/db/toko";
import { perMinute } from "@/lib/ratelimit";

/** Beli satu barang. Harga, stok, dan nomor seri ditentukan fungsi SQL toko_beli. */
export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  if (!(await perMinute("act", user.id))) throw new HttpError(429, "Pelan-pelan dulu ya.");
  const { id } = z.object({ id: z.string().regex(/^[a-z]+-[a-z0-9-]{2,40}$/) }).parse(await req.json());
  try {
    const r = await beliBarang(user, id);
    return Response.json(r, { headers: { "cache-control": "private, no-store" } });
  } catch (e) {
    const kode = (e as { kode?: string }).kode;
    if (e instanceof HttpError && kode) return Response.json({ error: e.message, kode }, { status: e.status });
    throw e;
  }
});
