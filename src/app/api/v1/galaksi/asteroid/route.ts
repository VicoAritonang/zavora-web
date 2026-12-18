import { z } from "zod";
import { handle, requireUser } from "@/lib/auth/session";
import { myAsteroidPrefs, setAsteroidVisible } from "@/lib/galaksi/repo";

/** Tampil sebagai asteroid atau tidak, per Ruang yang diikuti. */

const PRIVATE = { "cache-control": "private, no-store" };

export const GET = handle(async () => {
  const user = await requireUser();
  return Response.json({ rooms: await myAsteroidPrefs(user.id) }, { headers: PRIVATE });
});

const Body = z.object({ ruang: z.string().min(1).max(60), visible: z.boolean() });

export const PATCH = handle(async (req: Request) => {
  const user = await requireUser();
  const { ruang, visible } = Body.parse(await req.json());
  await setAsteroidVisible(user.id, ruang, visible);
  return Response.json({ ok: true }, { headers: PRIVATE });
});
