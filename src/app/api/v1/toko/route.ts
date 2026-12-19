import { handle, requireUser } from "@/lib/auth/session";
import { tokoSaya } from "@/lib/db/toko";

/** Dompet, koleksi, dan stok terjual untuk akun yang sedang masuk. */
export const GET = handle(async () => {
  const user = await requireUser();
  return Response.json(await tokoSaya(user.id), { headers: { "cache-control": "private, no-store" } });
});
