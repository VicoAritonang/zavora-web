import "server-only";
import type { LinkItem, LinkPage, LinkTheme } from "@/lib/core/links";
import { DEFAULT_THEME, LINK_LIMITS } from "@/lib/core/links";
import type { LinkPageInput } from "@/lib/core/links-schema";
import type { Karya } from "@/lib/core/types";
import { HttpError } from "@/lib/auth/session";
import { getKarya } from "@/lib/data/karya";
import { seedLinkPagesOf } from "@/lib/data/links";
import { getKaryaById } from "./repo";
import { cached, invalidate, tag } from "./cache";
import { db, withDb } from "./client";

/**
 * Halaman tautan di Neon (migrasi 002). Bacaan publik dicache per handle
 * (tag user:<handle>, ikut ditandai basi saat handle diganti); data editor
 * (termasuk tautan nonaktif, jumlah klik) tidak dicache.
 */

interface PageRow {
  slug: string;
  title: string;
  bio: string;
  theme: Partial<LinkTheme>;
  show_social: boolean;
  is_primary: boolean;
  views?: string;
  items: (LinkItem & { url: string | null; karyaId: string | null; clicks?: string })[];
}

const toPage = (r: PageRow, withStats: boolean): LinkPage => ({
  slug: r.slug,
  title: r.title,
  bio: r.bio,
  theme: { ...DEFAULT_THEME, ...r.theme },
  showSocial: r.show_social,
  primary: r.is_primary,
  ...(withStats ? { views: Number(r.views ?? 0) } : {}),
  items: r.items.map((i) => ({
    id: i.id,
    kind: i.kind,
    label: i.label,
    ...(i.url ? { url: i.url } : {}),
    ...(i.karyaId ? { karyaId: i.karyaId } : {}),
    enabled: i.enabled,
    ...(withStats ? { clicks: Number(i.clicks ?? 0) } : {}),
  })),
});

const PAGE_SELECT = (onlyEnabled: boolean) => `
  select p.slug, p.title, p.bio, p.theme, p.show_social, p.is_primary, p.views::text as views,
    coalesce((select json_agg(json_build_object('id', i.id, 'kind', i.kind, 'label', i.label, 'url', i.url, 'karyaId', i.karya_id,
                'enabled', i.enabled, 'clicks', i.clicks::text) order by i.position)
              from link_items i where i.page_id = p.id ${onlyEnabled ? "and i.enabled" : ""}), '[]') as items
  from link_pages p`;

/** Halaman publik milik @handle: halaman utama dulu. */
export const linkPagesByHandle = cached(
  "links",
  (handle: string) =>
    withDb(async (sql) => {
      const rows = (await sql.query(`${PAGE_SELECT(true)} join users u on u.id = p.user_id where u.handle = $1 order by p.is_primary desc, p.position, p.created_at`, [handle])) as PageRow[];
      return rows.map((r) => toPage(r, false));
    }, [] as LinkPage[], { read: true }),
  { revalidate: 300, tags: (handle) => [tag.user(handle)] },
);

/** Semua halaman milik sendiri, untuk editor. */
export async function myLinkPages(userId: string) {
  const rows = (await db().query(`${PAGE_SELECT(false)} where p.user_id = $1 order by p.is_primary desc, p.position, p.created_at`, [userId])) as PageRow[];
  return rows.map((r) => toPage(r, true));
}

/**
 * Simpan satu halaman (buat baru atau perbarui). `prevSlug` untuk mengganti
 * alamatnya. Item diganti seluruhnya, tetapi item lama yang id-nya sama
 * mempertahankan jumlah kliknya.
 */
export async function saveLinkPage(user: { id: string; handle: string }, p: LinkPageInput, prevSlug?: string) {
  const sql = db();
  const existing = (await sql.query(`select slug, is_primary from link_pages where user_id = $1`, [user.id])) as { slug: string; is_primary: boolean }[];
  const current = prevSlug ?? p.slug;
  const isNew = !existing.some((e) => e.slug === current);
  if (isNew && existing.length >= LINK_LIMITS.pages) throw new HttpError(409, `Maksimal ${LINK_LIMITS.pages} halaman tautan.`);
  if (prevSlug && prevSlug !== p.slug && existing.some((e) => e.slug === p.slug)) throw new HttpError(409, "Alamat halaman itu sudah kamu pakai.");
  // Halaman pertama selalu jadi halaman utama; halaman utama tidak bisa "dilepas" tanpa menunjuk penggantinya.
  const primary = p.primary || existing.length === 0 || (existing.length === 1 && !isNew) || existing.some((e) => e.slug === current && e.is_primary);

  const items = p.items.map((it, position) => ({ id: it.id, kind: it.kind, label: it.label, url: "url" in it ? it.url : null, karya_id: "karyaId" in it ? it.karyaId : null, enabled: it.enabled, position }));
  const page = `(select id from link_pages where user_id = $1 and slug = $2)`;
  await sql.transaction([
    ...(prevSlug && prevSlug !== p.slug ? [sql.query(`update link_pages set slug = $3 where user_id = $1 and slug = $2`, [user.id, prevSlug, p.slug])] : []),
    ...(primary ? [sql.query(`update link_pages set is_primary = false where user_id = $1 and slug <> $2 and is_primary`, [user.id, p.slug])] : []),
    sql.query(
      `insert into link_pages (user_id, slug, title, bio, theme, show_social, is_primary, position)
       values ($1, $2, $3, $4, $5, $6, $7, (select coalesce(max(position) + 1, 0) from link_pages where user_id = $1))
       on conflict (user_id, slug) do update set title = excluded.title, bio = excluded.bio, theme = excluded.theme,
         show_social = excluded.show_social, is_primary = excluded.is_primary`,
      [user.id, p.slug, p.title, p.bio, JSON.stringify(p.theme), p.showSocial, primary],
    ),
    // Karya hanya boleh karya sendiri yang tayang. Id item milik halaman orang lain tidak bisa diambil alih.
    sql.query(
      `insert into link_items (id, page_id, kind, label, url, karya_id, enabled, position)
       select x.id, ${page}, x.kind, x.label, x.url, k.id, x.enabled, x.position
       from jsonb_to_recordset($3::jsonb) as x(id text, kind text, label text, url text, karya_id text, enabled boolean, position smallint)
       left join karya k on k.id = x.karya_id and k.owner_id = $1 and k.status = 'published'
       where x.kind <> 'karya' or k.id is not null
       on conflict (id) do update set kind = excluded.kind, label = excluded.label, url = excluded.url, karya_id = excluded.karya_id,
         enabled = excluded.enabled, position = excluded.position
       where link_items.page_id = excluded.page_id`,
      [user.id, p.slug, JSON.stringify(items)],
    ),
    sql.query(`delete from link_items where page_id = ${page} and not (id = any($3::text[]))`, [user.id, p.slug, items.map((i) => i.id)]),
  ]);
  invalidate([tag.user(user.handle)], true);
}

export async function deleteLinkPage(user: { id: string; handle: string }, slug: string) {
  const sql = db();
  await sql.transaction([
    sql.query(`delete from link_pages where user_id = $1 and slug = $2`, [user.id, slug]),
    // Bila halaman utama yang dihapus, halaman berikutnya naik menjadi utama.
    sql.query(
      `update link_pages set is_primary = true where id = (
         select id from link_pages where user_id = $1 order by position, created_at limit 1)
       and not exists (select 1 from link_pages where user_id = $1 and is_primary)`,
      [user.id],
    ),
  ]);
  invalidate([tag.user(user.handle)], true);
}

/** Hitung kunjungan halaman atau klik tautan. Tidak membuat data basi di cache publik (angka hanya untuk editor). */
export async function countLinkHit(handle: string, slug: string, itemId: string | null) {
  await db().query(
    itemId
      ? `update link_items i set clicks = clicks + 1 from link_pages p join users u on u.id = p.user_id
         where i.id = $3 and i.page_id = p.id and p.slug = $2 and u.handle = $1`
      : `update link_pages p set views = views + 1 from users u where u.id = p.user_id and u.handle = $1 and p.slug = $2`,
    itemId ? [handle, slug, itemId] : [handle, slug],
  );
}

/**
 * Halaman publik @handle untuk dirender: dari database, atau seed showcase
 * bila akun itu belum menyusunnya. Karya yang hanya ada di database ikut
 * dikembalikan supaya bisa didaftarkan ke katalog klien (RegisterData).
 */
export async function publicLinkPages(handle: string): Promise<{ pages: LinkPage[]; karya: Karya[] }> {
  const fromDb = await linkPagesByHandle(handle);
  const pages = fromDb.length ? fromDb : seedLinkPagesOf(handle);
  const ids = [...new Set(pages.flatMap((p) => p.items.map((i) => i.karyaId).filter((x): x is string => !!x)))].filter((id) => !getKarya(id));
  const karya = (await Promise.all(ids.map((id) => getKaryaById(id)))).filter((k): k is Karya => !!k);
  return { pages, karya };
}
