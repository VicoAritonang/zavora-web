import { cookies } from "next/headers";
import { appOrigin, safeNext, startGoogle } from "@/lib/auth/google";
import { authMode } from "@/lib/auth/session";

/** Langkah 1: arahkan ke layar pilih akun Google. State + PKCE disimpan di cookie 10 menit. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const next = safeNext(url.searchParams.get("next"));
  if (authMode() !== "live") return Response.redirect(new URL(`${next}${next.includes("?") ? "&" : "?"}masuk=demo`, url), 303);

  const redirectUri = `${appOrigin(req)}/api/auth/google/callback`;
  const { url: to, cookie } = await startGoogle(redirectUri, next);
  (await cookies()).set("zv_oauth", JSON.stringify(cookie), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/api/auth",
    maxAge: 600,
  });
  return Response.redirect(to, 303);
}
