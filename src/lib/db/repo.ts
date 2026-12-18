import "server-only";
import { RASA_DIMS, type Creator, type Karya, type RasaVector } from "@/lib/core/types";
import { withSignedMedia, type MediaKeys } from "@/lib/media/hydrate";
import { cached, tag } from "./cache";
import { withDb } from "./client";

/**
 * Baca data publik dari Neon. Semua fungsi di sini bercache (lihat cache.ts)
 * dan jatuh ke nilai kosong bila database tidak tersedia, jadi pemanggil
 * selalu bisa memakai katalog seed sebagai cadangan.
 */

export interface KaryaRow {
  id: string;
  slug: string;
  owner: string;
  title: string;
  format: Karya["format"];
  craft: Karya["craft"];
  sub: string;
  description: string;
  tools: string[];
  tags: string[];
  rasa: string | null;
  palette: string[];
  art: Karya["art"];
  meta: Record<string, unknown>;
  media: (Karya["media"] & { keys?: MediaKeys }) | null;
  jejak: Karya["jejak"] | null;
  ruang_slug: string | null;
  jam_slug: string | null;
  wants_critique: boolean;
  critique_focus: string[];
  ai_label: Karya["aiLabel"];
  is_first: boolean;
  protection: Karya["protection"];
  appreciation_count: number;
  published_at: string;
}

export const KARYA_COLS = `k.id, k.slug, u.handle::text as owner, k.title, k.format, k.craft, k.sub, k.description, k.tools, k.tags,
  k.rasa::text as rasa, k.palette, k.art, k.meta, k.media, k.jejak, k.ruang_slug, k.jam_slug, k.wants_critique,
  k.critique_focus, k.ai_label, k.is_first, k.protection, k.appreciation_count, k.published_at`;

export function parseRasa(v: string | null): RasaVector {
  const nums = v ? v.replace(/[[\]]/g, "").split(",").map(Number) : [];
  const out = {} as RasaVector;
  RASA_DIMS.forEach((d, i) => (out[d] = Number.isFinite(nums[i]) ? nums[i] : 0.06));
  return out;
}

export const rasaLiteral = (r: RasaVector) => `[${RASA_DIMS.map((d) => (r[d] ?? 0).toFixed(4)).join(",")}]`;

export function toKarya(r: KaryaRow): Karya {
  const meta = (r.meta ?? {}) as Partial<Karya>;
  const media = { ...(r.media ?? { img: false }) };
  delete media.keys;
  return {
    ...meta,
    id: r.id,
    slug: r.slug,
    title: r.title,
    format: r.format,
    craft: r.craft,
    sub: r.sub,
    owner: r.owner,
    hoursAgo: Math.max(0, Math.round((Date.now() - new Date(r.published_at).getTime()) / 36e5)),
    ruang: r.ruang_slug ?? undefined,
    jam: r.jam_slug ?? undefined,
    description: r.description,
    tools: r.tools,
    tags: r.tags,
    rasa: parseRasa(r.rasa),
    palette: r.palette,
    art: r.art,
    wantsCritique: r.wants_critique,
    critiqueFocus: r.critique_focus,
    aiLabel: r.ai_label,
    appreciations: r.appreciation_count,
    critiques: [],
    comments: [],
    jejak: r.jejak ?? undefined,
    isFirst: r.is_first,
    media: r.media ? media : undefined,
    protection: r.protection,
  };
}

/**
 * Yang disimpan di cache: Karya + KUNCI media. URL bertanda tangan dibuat
 * setelah cache dibaca (murah, satu HMAC), jadi data basi di cache tidak
 * pernah membawa URL yang sudah kedaluwarsa.
 */
interface Stored {
  k: Karya;
  keys?: MediaKeys;
}
const store = (r: KaryaRow): Stored => ({ k: toKarya(r), keys: r.media?.keys });
const sign = (s: Stored) => withSignedMedia(s.k, s.keys);
const signAll = (list: Stored[]) => Promise.all(list.map(sign));
export const karyaFromRow = (r: KaryaRow) => sign(store(r));

export interface UserRow {
  handle: string;
  name: string;
  crafts: Creator["crafts"];
  city: string | null;
  bio: string;
  statuses: Creator["statuses"];
  signal: Creator["signal"];
  hue: number;
  created_at: string;
  is_new: boolean;
  tools: string[];
  followers_count: number;
  role_title: string | null;
  links: Creator["links"];
  avatar_url: string | null;
}

const BULAN = ["Januari", "Februari", "Maret", "April", "Mei", "Juni", "Juli", "Agustus", "September", "Oktober", "November", "Desember"];

export function toCreator(r: UserRow): Creator {
  const d = new Date(r.created_at);
  return {
    handle: r.handle,
    name: r.name,
    crafts: r.crafts,
    city: r.city ?? "",
    bio: r.bio,
    statuses: r.statuses,
    signal: r.signal,
    hue: r.hue,
    joined: `${BULAN[d.getMonth()]} ${d.getFullYear()}`,
    isNew: r.is_new,
    tools: r.tools,
    followers: r.followers_count,
    role: r.role_title ?? undefined,
    links: r.links ?? {},
    avatar: r.avatar_url ?? undefined,
  };
}

export const USER_COLS = `handle::text as handle, name, crafts, city, bio, statuses, signal, hue, created_at, is_new, tools, followers_count, role_title, links, avatar_url`;

const karyaById = cached(
  "karya",
  (id: string) =>
    withDb(async (sql) => {
      const rows = (await sql.query(
        `select ${KARYA_COLS} from karya k join users u on u.id = k.owner_id
         where k.id = $1 and k.status = 'published' and k.visibility <> 'private'`,
        [id],
      )) as KaryaRow[];
      return rows[0] ? store(rows[0]) : null;
    }, null, { read: true }),
  { revalidate: 300, tags: (id) => [tag.karya(id)] },
);
export const getKaryaById = async (id: string) => {
  const s = await karyaById(id);
  return s ? sign(s) : null;
};

export const getCreatorByHandle = cached(
  "creator",
  (handle: string) =>
    withDb(async (sql) => {
      const rows = (await sql.query(`select ${USER_COLS} from users where handle = $1`, [handle])) as UserRow[];
      return rows[0] ? toCreator(rows[0]) : null;
    }, null, { read: true }),
  { revalidate: 300, tags: (handle) => [tag.user(handle)] },
);

const karyaByHandle = cached(
  "karya-by",
  (handle: string, limit: number) =>
    withDb(async (sql) => {
      const rows = (await sql.query(
        `select ${KARYA_COLS} from karya k join users u on u.id = k.owner_id
         where u.handle = $1 and k.status = 'published' and k.visibility = 'public'
         order by k.published_at desc, k.id limit $2`,
        [handle, limit],
      )) as KaryaRow[];
      return rows.map(store);
    }, [], { read: true }),
  { revalidate: 120, tags: (handle) => [tag.user(handle)] },
);
export const listKaryaByHandle = async (handle: string, limit: number) => signAll(await karyaByHandle(handle, limit));

/**
 * Karya terbaru, keyset (published_at, id). `before` = "iso|id" dari halaman
 * sebelumnya; string kosong untuk halaman pertama.
 */
const recentKarya = cached(
  "recent",
  (limit: number, before: string) =>
    withDb(async (sql) => {
      const [at, id] = before ? before.split("|") : [null, null];
      const rows = (await sql.query(
        `select ${KARYA_COLS} from karya k join users u on u.id = k.owner_id
         where k.status = 'published' and k.visibility = 'public'
           and ($2::timestamptz is null or (k.published_at, k.id) < ($2::timestamptz, $3::text))
         order by k.published_at desc, k.id desc limit $1`,
        [limit, at, id],
      )) as KaryaRow[];
      return rows.map(store);
    }, [], { read: true }),
  { revalidate: 60, tags: () => [tag.feed], memo: 10 },
);
export const listRecentKarya = async (limit: number, before: string) => signAll(await recentKarya(limit, before));

/** Titik Silang di database: tetangga Rasa terdekat dari craft lain (indeks HNSW). */
const similar = cached(
  "similar",
  (id: string, limit: number) =>
    withDb(async (sql) => {
      const rows = (await sql.query(
        `with me as (select rasa, craft from karya where id = $1)
         select ${KARYA_COLS}, 1 - (k.rasa <=> me.rasa) as score
         from karya k join users u on u.id = k.owner_id, me
         where k.id <> $1 and k.craft <> me.craft and k.status = 'published' and k.visibility = 'public'
         order by k.rasa <=> me.rasa limit $2`,
        [id, limit],
      )) as (KaryaRow & { score: number })[];
      return rows.map((r) => ({ s: store(r), score: Number(r.score) }));
    }, [], { read: true }),
  { revalidate: 3600, tags: (id) => [tag.karya(id)] },
);
export const similarKarya = async (id: string, limit: number) =>
  Promise.all((await similar(id, limit)).map(async ({ s, score }) => ({ karya: await sign(s), score })));

/** Semua yang penonton ini lakukan, untuk menyinkronkan state klien. Tidak dicache (pribadi). */
export async function viewerState(userId: string) {
  return withDb(
    async (sql) => {
      const [row] = (await sql.query(
        `select
           coalesce((select array_agg(karya_id) from appreciations where user_id = $1), '{}') as appreciated,
           coalesce((select array_agg(karya_id) from saves where user_id = $1), '{}') as rak,
           coalesce((select array_agg(u.handle::text) from follows f join users u on u.id = f.followee_id where f.follower_id = $1), '{}') as following,
           coalesce((select array_agg(ruang_slug) from ruang_members where user_id = $1), '{}') as "joinedRooms",
           coalesce((select array_agg(jam_slug) from jam_participants where user_id = $1), '{}') as jams,
           coalesce((select array_agg(request_id) from learn_me_too where user_id = $1), '{}') as "meToo"`,
        [userId],
      )) as { appreciated: string[]; rak: string[]; following: string[]; joinedRooms: string[]; jams: string[]; meToo: string[] }[];
      return row;
    },
    null,
  );
}

/**
 * Kunci kartu OG (og.jpg 1200×630 bertanda air, dibuat Lambda) untuk pratinjau
 * tautan. kind "k" = karya, "u" = karya terbaru milik handle.
 */
export const ogKey = cached(
  "og",
  (kind: string, id: string) =>
    withDb(async (sql) => {
      const rows = (await sql.query(
        kind === "k"
          ? `select media->'keys'->>'og' as og from karya where id = $1 and status = 'published' and visibility = 'public'`
          : `select k.media->'keys'->>'og' as og from karya k join users u on u.id = k.owner_id
             where u.handle = $1 and k.status = 'published' and k.visibility = 'public' and k.media->'keys' ? 'og'
             order by k.published_at desc limit 1`,
        [id],
      )) as { og: string | null }[];
      return rows[0]?.og ?? null;
    }, null, { read: true }),
  { revalidate: 3600, tags: (kind, id) => [kind === "k" ? tag.karya(id) : tag.user(id)] },
);
