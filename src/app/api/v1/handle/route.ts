import { z } from "zod";
import { changeHandle, checkHandle, handleQuota, HandleError } from "@/lib/auth/handle";
import { authMode, getSessionUser, handle, HttpError, requireUser } from "@/lib/auth/session";
import { HANDLE_MESSAGE, handleProblem, normalizeHandle, suggestHandles } from "@/lib/core/handle";
import { findCreator } from "@/lib/data/creators";
import { perMinute } from "@/lib/ratelimit";

/**
 * @handle: cek ketersediaan (GET ?h=) dan ganti (POST).
 * Mode demo tidak punya database, jadi cek dilakukan terhadap katalog seed
 * dan penggantian ditolak dengan pesan yang jelas.
 */

const PRIVATE = { "cache-control": "private, no-store" };

export const GET = handle(async (req: Request) => {
  const raw = new URL(req.url).searchParams.get("h") ?? "";
  if (authMode() !== "live") {
    const h = normalizeHandle(raw);
    const problem = handleProblem(h);
    const taken = !problem && !!findCreator(h);
    return Response.json(
      { handle: h, ok: !problem && !taken, reason: problem ?? (taken ? "taken" : undefined), suggestions: taken ? suggestHandles(h, (x) => !!findCreator(x)) : undefined, demo: true },
      { headers: PRIVATE },
    );
  }
  const user = await getSessionUser();
  if (!(await perMinute("act", user?.id ?? req.headers.get("cf-connecting-ip") ?? "anon"))) throw new HttpError(429, "Pelan-pelan dulu ya.");
  const [check, quota] = await Promise.all([checkHandle(raw, user?.id ?? null), user ? handleQuota(user.id) : null]);
  return Response.json({ ...check, quota }, { headers: PRIVATE });
});

const Body = z.object({ handle: z.string().min(1).max(40) });

export const POST = handle(async (req: Request) => {
  if (authMode() !== "live") throw new HttpError(409, "Di mode demo @ tidak bisa diganti.");
  const user = await requireUser();
  if (!(await perMinute("act", user.id))) throw new HttpError(429, "Pelan-pelan dulu ya.");
  const { handle: next } = Body.parse(await req.json());
  try {
    const old = await changeHandle(user.id, next);
    return Response.json({ ok: true, handle: normalizeHandle(next), old, quota: await handleQuota(user.id) }, { headers: PRIVATE });
  } catch (e) {
    if (e instanceof HandleError) return Response.json({ ok: false, reason: e.reason, error: HANDLE_MESSAGE[e.reason] }, { status: e.reason === "limit" ? 429 : 409, headers: PRIVATE });
    throw e;
  }
});
