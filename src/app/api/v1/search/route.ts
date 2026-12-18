import { z } from "zod";
import { handle } from "@/lib/auth/session";
import { cached } from "@/lib/db/cache";
import { withDb } from "@/lib/db/client";

/**
 * Pencarian (kontrak §5): Meilisearch di EC2 lewat Tunnel, batas waktu 800 ms.
 * Gagal atau lambat → pg_trgm di Neon, jadi pengguna tetap mendapat hasil
 * walau EC2 mati. Hasil di-cache 60 dtk per kueri.
 */

export interface SearchHit {
  id: string;
  title: string;
  owner: string;
  craft: string;
  format: string;
}
interface SearchResult {
  karya: SearchHit[];
  creators: { handle: string; name: string; city: string | null }[];
  source: "meili" | "postgres" | "kosong";
}

const Q = z.object({ q: z.string().trim().min(2).max(80), craft: z.string().max(20).optional() });

async function meili(q: string, craft: string): Promise<SearchResult | null> {
  const base = process.env.SEARCH_URL;
  const key = process.env.SEARCH_API_KEY;
  if (!base || !key) return null;
  const headers: Record<string, string> = { "content-type": "application/json", authorization: `Bearer ${key}` };
  if (process.env.CF_ACCESS_CLIENT_ID) headers["CF-Access-Client-Id"] = process.env.CF_ACCESS_CLIENT_ID;
  if (process.env.CF_ACCESS_CLIENT_SECRET) headers["CF-Access-Client-Secret"] = process.env.CF_ACCESS_CLIENT_SECRET;
  const res = await fetch(`${base.replace(/\/$/, "")}/multi-search`, {
    method: "POST",
    headers,
    body: JSON.stringify({
      queries: [
        { indexUid: "karya", q, limit: 20, attributesToRetrieve: ["id", "title", "owner", "craft", "format"], ...(craft ? { filter: `craft = "${craft.replace(/"/g, "")}"` } : {}) },
        { indexUid: "creators", q, limit: 8, attributesToRetrieve: ["handle", "name", "city"] },
      ],
    }),
    signal: AbortSignal.timeout(800),
  }).catch(() => null);
  if (!res?.ok) return null;
  const data = (await res.json().catch(() => null)) as { results?: { hits: unknown[] }[] } | null;
  if (!data?.results) return null;
  return { karya: data.results[0].hits as SearchHit[], creators: data.results[1].hits as SearchResult["creators"], source: "meili" };
}

const postgres = (q: string, craft: string) =>
  withDb(
    async (sql): Promise<SearchResult> => {
      const [karya, creators] = await Promise.all([
        sql.query(
          `select k.id, k.title, u.handle::text as owner, k.craft, k.format
           from karya k join users u on u.id = k.owner_id
           where k.status = 'published' and k.visibility = 'public' and ($2 = '' or k.craft = $2)
             and (k.title % $1 or k.title ilike '%' || $1 || '%' or $1 = any(k.tags))
           order by similarity(k.title, $1) desc, k.published_at desc limit 20`,
          [q, craft],
        ),
        sql.query(`select handle::text as handle, name, city from users where name % $1 or handle::text ilike $1 || '%' order by similarity(name, $1) desc limit 8`, [q]),
      ]);
      return { karya: karya as SearchHit[], creators: creators as SearchResult["creators"], source: "postgres" };
    },
    { karya: [], creators: [], source: "kosong" },
    { read: true },
  );

const search = cached("search", async (q: string, craft: string) => (await meili(q, craft)) ?? postgres(q, craft), { revalidate: 60, tags: () => [], memo: 30 });

export const GET = handle(async (req: Request) => {
  const url = new URL(req.url);
  const parsed = Q.safeParse({ q: url.searchParams.get("q") ?? "", craft: url.searchParams.get("craft") ?? undefined });
  if (!parsed.success) return Response.json({ karya: [], creators: [], source: "kosong" });
  const result = await search(parsed.data.q.toLowerCase(), parsed.data.craft ?? "");
  return Response.json(result, { headers: { "cache-control": "public, s-maxage=60, stale-while-revalidate=300" } });
});
