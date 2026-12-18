import "server-only";
import { base64url, fromBase64url, randomToken } from "./crypto";

/**
 * Google OAuth 2.0 / OpenID Connect, authorization code + PKCE.
 * Tanpa library: tiga langkah standar, semuanya fetch biasa.
 *
 * ID token diterima langsung dari token endpoint Google lewat TLS dengan
 * client secret, jadi menurut OIDC Core §3.1.3.7 tanda tangannya tidak perlu
 * diverifikasi ulang; yang wajib dicek: iss, aud, exp, dan nonce.
 */

const AUTH_URL = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_URL = "https://oauth2.googleapis.com/token";

export interface OAuthState {
  state: string;
  verifier: string;
  nonce: string;
  next: string;
}

export async function startGoogle(redirectUri: string, next: string): Promise<{ url: string; cookie: OAuthState }> {
  const state = randomToken(16);
  const verifier = randomToken(48);
  const nonce = randomToken(16);
  const challenge = base64url(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))));
  const params = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID!,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "openid email profile",
    state,
    nonce,
    code_challenge: challenge,
    code_challenge_method: "S256",
    prompt: "select_account",
    access_type: "online",
  });
  return { url: `${AUTH_URL}?${params}`, cookie: { state, verifier, nonce, next } };
}

export interface GoogleProfile {
  sub: string;
  email: string;
  email_verified: boolean;
  name?: string;
  picture?: string;
}

export async function finishGoogle(code: string, redirectUri: string, saved: OAuthState): Promise<GoogleProfile> {
  const res = await fetch(TOKEN_URL, {
    method: "POST",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: process.env.GOOGLE_CLIENT_ID!,
      client_secret: process.env.GOOGLE_CLIENT_SECRET!,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
      code_verifier: saved.verifier,
    }),
  });
  if (!res.ok) throw new Error(`Google token ${res.status}: ${(await res.text()).slice(0, 200)}`);
  const { id_token } = (await res.json()) as { id_token?: string };
  if (!id_token) throw new Error("Google tidak mengirim id_token");

  const payload = JSON.parse(new TextDecoder().decode(fromBase64url(id_token.split(".")[1]))) as GoogleProfile & {
    iss: string;
    aud: string;
    exp: number;
    nonce?: string;
  };
  if (payload.iss !== "https://accounts.google.com" && payload.iss !== "accounts.google.com") throw new Error("iss tidak cocok");
  if (payload.aud !== process.env.GOOGLE_CLIENT_ID) throw new Error("aud tidak cocok");
  if (payload.exp * 1000 < Date.now()) throw new Error("id_token kedaluwarsa");
  if (payload.nonce !== saved.nonce) throw new Error("nonce tidak cocok");
  if (!payload.email) throw new Error("Akun Google tanpa email");
  return { sub: payload.sub, email: payload.email, email_verified: !!payload.email_verified, name: payload.name, picture: payload.picture };
}

/** Hanya path internal yang boleh jadi tujuan kembali (cegah open redirect). */
export function safeNext(next: string | null | undefined) {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return "/beranda";
  return next.slice(0, 300);
}

/** Asal publik aplikasi. APP_URL menang bila diisi (di balik proxy). */
export function appOrigin(req: Request) {
  return process.env.APP_URL?.replace(/\/$/, "") ?? new URL(req.url).origin;
}
