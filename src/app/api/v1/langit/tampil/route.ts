import { z } from "zod";
import { handle, requireUser } from "@/lib/auth/session";
import { aturTampil, tampilSaya } from "@/lib/langit/repo";

/** Apakah karyaku yang terbit di sebuah Ruang ikut menyala di langitnya. */

const PRIVATE = { "cache-control": "private, no-store" };

export const GET = handle(async () => Response.json({ rooms: await tampilSaya((await requireUser()).id) }, { headers: PRIVATE }));

const Body = z.object({ ruang: z.string().min(1).max(60), visible: z.boolean() });

export const PATCH = handle(async (req: Request) => {
  const user = await requireUser();
  const { ruang, visible } = Body.parse(await req.json());
  await aturTampil(user.id, ruang, visible);
  return Response.json({ ok: true }, { headers: PRIVATE });
});
