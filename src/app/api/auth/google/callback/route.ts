import { cookies } from "next/headers";
import { after } from "next/server";
import { sendWelcome } from "@/lib/auth/email";
import { appOrigin, finishGoogle, safeNext, type OAuthState } from "@/lib/auth/google";
import { createSession } from "@/lib/auth/session";
import { upsertUser } from "@/lib/auth/users";

/** Langkah 2: Google kembali membawa `code`. Tukar, buat/temukan pengguna, buat sesi. */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const jar = await cookies();
  const raw = jar.get("zv_oauth")?.value;
  jar.set("zv_oauth", "", { path: "/api/auth", maxAge: 0 });

  const fail = (reason: string) => Response.redirect(new URL(`/?masuk=gagal&alasan=${reason}`, appOrigin(req)), 303);

  if (url.searchParams.get("error")) return fail("dibatalkan");
  const code = url.searchParams.get("code");
  if (!raw || !code) return fail("sesi-kedaluwarsa");

  let saved: OAuthState;
  try {
    saved = JSON.parse(raw) as OAuthState;
  } catch {
    return fail("sesi-kedaluwarsa");
  }
  if (url.searchParams.get("state") !== saved.state) return fail("state");

  try {
    const redirectUri = `${appOrigin(req)}/api/auth/google/callback`;
    const g = await finishGoogle(code, redirectUri, saved);
    const { userId, isNew } = await upsertUser({
      provider: "google",
      providerAccountId: g.sub,
      email: g.email,
      emailVerified: g.email_verified,
      name: g.name,
      picture: g.picture,
    });
    await createSession(userId, req.headers.get("user-agent"));
    if (isNew) after(() => sendWelcome(userId));
    const next = safeNext(saved.next);
    // Pengguna baru berkenalan dulu, lalu kembali ke tempat ia berangkat.
    const to = isNew ? `/kenalan?next=${encodeURIComponent(next)}&masuk=1` : `${next}${next.includes("?") ? "&" : "?"}masuk=1`;
    return Response.redirect(new URL(to, appOrigin(req)), 303);
  } catch (e) {
    console.error("[auth/google]", e instanceof Error ? e.message : e);
    return fail("google");
  }
}
