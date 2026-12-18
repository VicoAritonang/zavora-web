import { z } from "zod";
import { handle, HttpError, requireUser } from "@/lib/auth/session";
import { db } from "@/lib/db/client";
import { perHour } from "@/lib/ratelimit";

/** Laporan pelanggaran: repost, plagiat, label AI yang tidak jujur. Masuk antrean moderasi. */

const Body = z.object({
  karyaId: z.string().max(60),
  reason: z.enum(["repost", "plagiat", "ai-tanpa-label", "spam", "lainnya"]),
  originalUrl: z.string().url().max(500).optional(),
  details: z.string().trim().max(2000).default(""),
});

export const POST = handle(async (req: Request) => {
  const user = await requireUser();
  if (!(await perHour("report", user.id))) throw new HttpError(429, "Laporanmu sudah kami terima. Coba lagi nanti untuk laporan baru.");
  const b = Body.parse(await req.json());
  await db().query(
    `insert into reports (reporter_id, karya_id, reason, original_url, details) select $1, id, $3, $4, $5 from karya where id = $2`,
    [user.id, b.karyaId, b.reason, b.originalUrl ?? null, b.details],
  );
  return Response.json({ ok: true }, { status: 201, headers: { "cache-control": "private, no-store" } });
});
