import { z } from "zod";
import { handle, HttpError, requireUser } from "@/lib/auth/session";
import { profilSendiri, simpanProfil } from "@/lib/db/profil";
import { perMinute } from "@/lib/ratelimit";

const PRIVATE = { "cache-control": "private, no-store" };

/** Dokumen Tata Profil milik sendiri, tanpa cache (null bila belum pernah disimpan). */
export const GET = handle(async () => {
  const user = await requireUser();
  return Response.json({ doc: await profilSendiri(user.id) }, { headers: PRIVATE });
});

/** Simpan dokumen Tata Profil milik sendiri (autosave editor, maks ~96 KB). */
export const PUT = handle(async (req: Request) => {
  const user = await requireUser();
  if (!(await perMinute("act", user.id))) throw new HttpError(429, "Pelan-pelan dulu ya.");
  const raw = await req.text();
  if (raw.length > 98_000) throw new HttpError(413, "Tata profil terlalu besar.");
  const { doc } = z.object({ doc: z.unknown() }).parse(JSON.parse(raw));
  await simpanProfil(user, doc);
  return Response.json({ ok: true }, { headers: PRIVATE });
});
