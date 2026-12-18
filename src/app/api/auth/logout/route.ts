import { destroySession, handle } from "@/lib/auth/session";

export const POST = handle(async () => {
  await destroySession();
  return Response.json({ ok: true }, { headers: { "cache-control": "private, no-store" } });
});
