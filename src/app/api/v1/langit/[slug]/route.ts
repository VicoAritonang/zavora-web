import { authMode, handle, HttpError, requireUser } from "@/lib/auth/session";
import { getLangit, jalankanAksi, simpanLangit } from "@/lib/langit/repo";
import { AksiInput, LangitInput } from "@/lib/langit/schema";
import { perMinute } from "@/lib/ratelimit";

/**
 * Langit satu Ruang.
 *   GET   siapa saja; halaman yang terbuka menanyakan ini berkala
 *   POST  satu aksi (nyalakan bintang, menyinari, mengisi rasi, …)
 *   PUT   host menata nama, suasana, planet, dan karya sematan
 */

const PRIVATE = { "cache-control": "private, no-store" };
type Ctx = RouteContext<"/api/v1/langit/[slug]">;

export const GET = handle(async (_req: Request, ctx: Ctx) => {
  const l = await getLangit((await ctx.params).slug);
  if (!l) throw new HttpError(404, "Langit ini tidak ada.");
  return Response.json(l, { headers: { "cache-control": "public, s-maxage=10, stale-while-revalidate=60" } });
});

async function masuk(kind: "act" | "comment", kunci: string) {
  if (authMode() !== "live") throw new HttpError(409, "Mode demo menyimpan langit di perangkat ini saja.");
  const user = await requireUser();
  if (!(await perMinute(kind, `${kunci}${user.id}`))) throw new HttpError(429, "Pelan-pelan dulu ya.");
  return user;
}

export const POST = handle(async (req: Request, ctx: Ctx) => {
  const a = AksiInput.parse(await req.json());
  // menyinari itu ringan; yang menulis kalimat dibatasi seperti komentar
  const user = await masuk(a.aksi === "sinar" ? "act" : "comment", "langit:");
  return Response.json(await jalankanAksi(user, (await ctx.params).slug, a), { headers: PRIVATE });
});

export const PUT = handle(async (req: Request, ctx: Ctx) => {
  const user = await masuk("act", "");
  await simpanLangit(user.id, (await ctx.params).slug, LangitInput.parse(await req.json()));
  return Response.json({ ok: true }, { headers: PRIVATE });
});
