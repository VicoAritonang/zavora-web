import { handle, requireUser } from "@/lib/auth/session";
import { listKaryaByHandle } from "@/lib/db/repo";
import { myLinkPages } from "@/lib/db/links";

/** Halaman tautan milik sendiri (termasuk yang nonaktif, kunjungan, klik) + karya yang bisa disematkan. */
export const GET = handle(async () => {
  const user = await requireUser();
  const [pages, karya] = await Promise.all([myLinkPages(user.id), listKaryaByHandle(user.handle, 48)]);
  return Response.json({ pages, karya }, { headers: { "cache-control": "private, no-store" } });
});
