import { z } from "zod";
import { emailConfigured } from "@/lib/auth/email";
import { authMode, getSessionUser, handle, requireUser } from "@/lib/auth/session";
import { invalidate, tag } from "@/lib/db/cache";
import { db } from "@/lib/db/client";
import { viewerState } from "@/lib/db/repo";
import { enqueue } from "@/lib/jobs";
import { otpEnabled } from "@/lib/auth/otp";
import { pipelineEnabled } from "@/lib/media/pipeline";
import { normalizeSocial, SOCIAL_ORDER } from "@/lib/core/social";
import type { SocialPlatform } from "@/lib/core/types";

const PRIVATE = { "cache-control": "private, no-store" };

/** Siapa saya + semua yang saya ikuti/apresiasi. Dipanggil sekali saat aplikasi dibuka. */
export const GET = handle(async () => {
  const mode = authMode();
  const live = mode === "live";
  const providers = { google: live, email: live, emailDelivery: emailConfigured(), otp: live && otpEnabled(), directUpload: live && pipelineEnabled() };
  if (mode !== "live") return Response.json({ mode, providers, user: null }, { headers: PRIVATE });
  const user = await getSessionUser();
  if (!user) return Response.json({ mode, providers, user: null }, { headers: PRIVATE });
  const state = await viewerState(user.id);
  // id internal tidak pernah dikirim ke klien
  return Response.json({ mode, providers, user: { ...user, id: undefined }, state }, { headers: PRIVATE });
});

const Patch = z.object({
  name: z.string().trim().min(1).max(80).optional(),
  role: z.enum(["kreator", "penikmat", "keduanya", "mulai"]).optional(),
  crafts: z.array(z.string().max(20)).max(13).optional(),
  goals: z.array(z.string().max(60)).max(8).optional(),
  rooms: z.array(z.string().max(60)).max(12).optional(),
  city: z.string().trim().max(60).optional(),
  bio: z.string().trim().max(280).optional(),
  // hanya platform yang dikenal, dan setiap URL harus lolos normalizeSocial (domain resmi, https).
  // partialRecord: di Zod 4, record dengan kunci enum mewajibkan SEMUA kunci, padahal kreator
  // biasanya hanya mengisi beberapa platform.
  links: z
    .partialRecord(z.enum(SOCIAL_ORDER as [SocialPlatform, ...SocialPlatform[]]), z.string().url().max(300))
    .refine((l) => Object.entries(l).every(([p, url]) => !url || normalizeSocial(p as SocialPlatform, url)), "Tautan tidak valid")
    .optional(),
  protection: z.object({ watermark: z.boolean(), allowDownload: z.boolean(), aiTraining: z.boolean() }).optional(),
  onboarded: z.literal(true).optional(),
});

/** Perbarui profil (onboarding, tautan sosial, preferensi perlindungan). */
export const PATCH = handle(async (req: Request) => {
  const user = await requireUser();
  const p = Patch.parse(await req.json());
  const sql = db();
  await sql.query(
    `update users set
       name = coalesce($2, name), role = coalesce($3, role), crafts = coalesce($4, crafts), goals = coalesce($5, goals),
       city = coalesce($6, city), bio = coalesce($7, bio), links = coalesce($8, links), protection = coalesce($9, protection),
       onboarded_at = case when $10 then coalesce(onboarded_at, now()) else onboarded_at end
     where id = $1`,
    [user.id, p.name ?? null, p.role ?? null, p.crafts ?? null, p.goals ?? null, p.city ?? null, p.bio ?? null, p.links ? JSON.stringify(p.links) : null, p.protection ? JSON.stringify(p.protection) : null, !!p.onboarded],
  );
  if (p.rooms?.length) {
    await sql.query(
      `insert into ruang_members (ruang_slug, user_id) select r, $1 from unnest($2::text[]) r where exists (select 1 from ruang where slug = r) on conflict do nothing`,
      [user.id, p.rooms],
    );
  }
  invalidate([tag.user(user.handle)], true);
  if (p.name || p.city || p.crafts) await enqueue([{ type: "search.index", payload: { entity: "creator", id: user.handle }, dedupeKey: `search.index:creator:${user.handle}` }]);
  return Response.json({ ok: true }, { headers: PRIVATE });
});
