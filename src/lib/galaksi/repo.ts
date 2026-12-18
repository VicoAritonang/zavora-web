import "server-only";
import type { Creator, Karya } from "@/lib/core/types";
import { HttpError } from "@/lib/auth/session";
import { getKarya } from "@/lib/data/karya";
import { cached, invalidate, tag } from "@/lib/db/cache";
import { db, withDb } from "@/lib/db/client";
import { getKaryaById, KARYA_COLS, karyaFromRow, toCreator, USER_COLS, type KaryaRow, type UserRow } from "@/lib/db/repo";
import { seedAsteroids, seedGalaxy, seedGalaxyList, seedPlanetsOfRuang } from "./seed";
import { LIMITS, type Asteroid, type AsteroidData, type GalaxyData, type GalaxyMeta, type PlanetData, type PlanetLook } from "./types";

/**
 * Galaksi di Neon (migrasi 002).
 *
 * Isolasi antar-galaksi: setiap galaksi dibaca dengan query, cache L1/L2,
 * dan tag sendiri (`galaksi:<slug>`), dan asteroid tiap planet punya tag
 * `planet:<id>`. Mendirikan planet di Solarpunk atau ribuan anggota yang
 * bergabung ke satu Ruang hanya menandai basi data galaksi itu; galaksi
 * lain tetap dilayani dari cache.
 *
 * Tanpa database, atau sebelum tabel galaksi diisi, katalog seed dipakai.
 */

interface GalaxyRow {
  slug: string;
  name: string;
  tagline: string;
  description: string;
  theme: GalaxyMeta["theme"];
  rasa: GalaxyMeta["rasa"];
  status: GalaxyMeta["status"];
  max_planets: number;
  planet_count: number;
  communities: string[];
}

const toMeta = (r: GalaxyRow): GalaxyMeta => ({
  slug: r.slug,
  name: r.name,
  tagline: r.tagline,
  description: r.description,
  theme: r.theme,
  rasa: r.rasa ?? {},
  status: r.status,
  maxPlanets: r.max_planets,
  planetCount: r.planet_count,
  communities: (r.communities ?? []).slice(0, 4),
});

const GALAXY_COLS = `g.slug, g.name, g.tagline, g.description, g.theme, g.rasa, g.status, g.max_planets,
  (select count(*)::int from planets p where p.galaxy_slug = g.slug and p.status = 'live') as planet_count,
  coalesce((select array_agg(r.name order by p.slot) from planets p join ruang r on r.slug = p.ruang_slug
            where p.galaxy_slug = g.slug and p.status = 'live'), '{}') as communities`;
const LIVE_WINDOW = `(g.starts_at is null or g.starts_at <= now()) and (g.ends_at is null or g.ends_at > now())`;

interface PlanetRow {
  id: string;
  galaxy: string;
  ruang: string;
  ruang_name: string;
  name: string;
  line: string;
  look: PlanetLook;
  slot: number;
  status: PlanetData["status"];
  members: number;
  asteroids: number;
  showcase: string[];
}

const toPlanet = (r: PlanetRow): PlanetData => ({
  id: r.id,
  galaxy: r.galaxy,
  ruang: r.ruang,
  ruangName: r.ruang_name,
  name: r.name,
  line: r.line,
  look: r.look,
  slot: r.slot,
  status: r.status,
  members: r.members,
  asteroids: r.asteroids,
  showcase: r.showcase ?? [],
});

const PLANET_COLS = `p.id, p.galaxy_slug as galaxy, p.ruang_slug as ruang, r.name as ruang_name, p.name, p.line, p.look, p.slot, p.status,
  r.members_count as members,
  (select count(*)::int from ruang_members m where m.ruang_slug = p.ruang_slug and m.galaxy_visible) as asteroids,
  coalesce((select array_agg(s.karya_id order by s.position) from planet_showcase s join karya k on k.id = s.karya_id
            where s.planet_id = p.id and k.status = 'published' and k.visibility = 'public'), '{}') as showcase`;

// ── baca publik ──────────────────────────────────────────────────────

const galaxyList = cached(
  "galaxies",
  () =>
    withDb(async (sql) => {
      const rows = (await sql.query(`select ${GALAXY_COLS} from galaxies g where g.status = 'live' and ${LIVE_WINDOW} order by g.position, g.created_at`)) as GalaxyRow[];
      return rows.map(toMeta);
    }, [] as GalaxyMeta[], { read: true }),
  { revalidate: 300, tags: () => [tag.galaxies] },
);

export async function listGalaxies(): Promise<GalaxyMeta[]> {
  const list = await galaxyList();
  return list.length ? list : seedGalaxyList();
}

const galaxyBySlug = cached(
  "galaxy",
  (slug: string) =>
    withDb(async (sql) => {
      const [g, planets] = (await Promise.all([
        sql.query(`select ${GALAXY_COLS} from galaxies g where g.slug = $1 and g.status <> 'draft'`, [slug]),
        sql.query(`select ${PLANET_COLS} from planets p join ruang r on r.slug = p.ruang_slug where p.galaxy_slug = $1 and p.status = 'live' order by p.slot`, [slug]),
      ])) as [GalaxyRow[], PlanetRow[]];
      return g[0] ? { galaxy: toMeta(g[0]), planets: planets.map(toPlanet) } : null;
    }, null, { read: true }),
  { revalidate: 120, tags: (slug) => [tag.galaxy(slug)] },
);

/** Satu galaksi + karya pilihan yang belum ada di katalog klien. */
export async function getGalaxy(slug: string): Promise<GalaxyData | null> {
  const fromDb = await galaxyBySlug(slug);
  if (!fromDb) {
    // Tabel galaksi belum diisi sama sekali: katalog seed. Galaksi yang memang tidak ada: null.
    if ((await galaxyList()).length) return null;
    return seedGalaxy(slug);
  }
  const ids = [...new Set(fromDb.planets.flatMap((p) => p.showcase))].filter((id) => !getKarya(id));
  const karya = (await Promise.all(ids.map((id) => getKaryaById(id)))).filter((k): k is Karya => !!k);
  return { ...fromDb, karya };
}

interface AsteroidRow extends UserRow {
  role: Asteroid["role"];
  karya: string[];
}

const asteroidsOf = cached(
  "asteroids",
  (planetId: string) =>
    withDb(async (sql) => {
      const [rows, total] = (await Promise.all([
        sql.query(
          `with p as (select ruang_slug from planets where id = $1 and status = 'live')
           select ${USER_COLS.split(", ").map((c) => `u.${c}`).join(", ")}, m.role,
             coalesce((select array_agg(x.id) from (
               select k.id from karya k where k.owner_id = u.id and k.status = 'published' and k.visibility = 'public'
               order by (k.ruang_slug is not distinct from p.ruang_slug) desc, k.published_at desc limit $3) x), '{}') as karya
           from ruang_members m join users u on u.id = m.user_id, p
           where m.ruang_slug = p.ruang_slug and m.galaxy_visible
           order by (m.role = 'host') desc, u.karya_count desc, m.joined_at
           limit $2`,
          [planetId, LIMITS.asteroids, LIMITS.asteroidKarya],
        ),
        sql.query(`select count(*)::int as n from ruang_members m join planets p on p.ruang_slug = m.ruang_slug where p.id = $1 and m.galaxy_visible`, [planetId]),
      ])) as [AsteroidRow[], { n: number }[]];
      if (!rows.length && !total[0]?.n) {
        const exists = (await sql.query(`select 1 from planets where id = $1`, [planetId])) as unknown[];
        if (!exists.length) return null;
      }
      const ids = [...new Set(rows.flatMap((r) => r.karya))].filter((id) => !getKarya(id));
      const karyaRows = ids.length
        ? ((await sql.query(`select ${KARYA_COLS} from karya k join users u on u.id = k.owner_id where k.id = any($1::text[])`, [ids])) as KaryaRow[])
        : [];
      return {
        asteroids: rows.map((r) => ({ handle: r.handle, role: r.role, karya: r.karya })),
        total: total[0]?.n ?? rows.length,
        creators: rows.map(toCreator),
        karyaRows,
      };
    }, null, { read: true }),
  { revalidate: 120, tags: (planetId) => [tag.planet(planetId)] },
);

export async function getAsteroids(planetId: string): Promise<AsteroidData | null> {
  const fromDb = await asteroidsOf(planetId);
  if (!fromDb) return seedAsteroids(planetId);
  // URL media ditandatangani setelah cache dibaca (lihat repo.ts).
  const karya = await Promise.all(fromDb.karyaRows.map(karyaFromRow));
  return { planet: planetId, asteroids: fromDb.asteroids, total: fromDb.total, creators: fromDb.creators as Creator[], karya };
}

// ── pengelolaan planet (host Ruang) ─────────────────────────────────

export async function isRuangHost(userId: string, slug: string) {
  const rows = (await db().query(`select 1 from ruang_members where ruang_slug = $1 and user_id = $2 and role = 'host'`, [slug, userId])) as unknown[];
  return rows.length > 0;
}

export async function membership(userId: string, slug: string) {
  const rows = (await db().query(`select role, galaxy_visible from ruang_members where ruang_slug = $1 and user_id = $2`, [slug, userId])) as { role: string; galaxy_visible: boolean }[];
  return rows[0] ? { member: true, host: rows[0].role === "host", galaxyVisible: rows[0].galaxy_visible } : { member: false, host: false, galaxyVisible: false };
}

/** Semua planet milik sebuah Ruang, termasuk draf (untuk pengelola). */
export async function planetsOfRuang(slug: string): Promise<PlanetData[]> {
  return withDb(async (sql) => {
    const rows = (await sql.query(`select ${PLANET_COLS} from planets p join ruang r on r.slug = p.ruang_slug where p.ruang_slug = $1 order by p.created_at`, [slug])) as PlanetRow[];
    return rows.map(toPlanet);
  }, seedPlanetsOfRuang(slug));
}

export interface PlanetInput {
  galaxy: string;
  name: string;
  line: string;
  look: PlanetLook;
  showcase: string[];
  status: PlanetData["status"];
}

function newPlanetId() {
  const alphabet = "abcdefghijklmnopqrstuvwxyz234567";
  const bytes = crypto.getRandomValues(new Uint8Array(12));
  return `p_${Array.from(bytes, (b) => alphabet[b & 31]).join("")}`;
}

/**
 * Dirikan atau perbarui planet sebuah Ruang di satu galaksi. Slot diambil
 * dari tempat kosong terkecil (urutan pendirian), jadi planet lama tidak
 * pernah berpindah tempat saat planet baru datang.
 */
export async function savePlanet(user: { id: string }, ruangSlug: string, p: PlanetInput) {
  const sql = db();
  const [g] = (await sql.query(
    `select g.max_planets, (select count(*)::int from planets where galaxy_slug = g.slug) as used,
       (select id from planets where galaxy_slug = g.slug and ruang_slug = $2) as existing
     from galaxies g where g.slug = $1 and g.status = 'live'`,
    [p.galaxy, ruangSlug],
  )) as { max_planets: number; used: number; existing: string | null }[];
  if (!g) throw new HttpError(404, "Galaksi ini tidak ada atau sedang ditutup.");
  if (!g.existing && g.used >= g.max_planets) throw new HttpError(409, "Galaksi ini sudah penuh. Coba galaksi lain.");
  const id = g.existing ?? newPlanetId();
  const showcase = p.showcase.slice(0, LIMITS.showcase);

  try {
    await sql.transaction([
      g.existing
        ? sql.query(`update planets set name = $2, line = $3, look = $4, status = $5 where id = $1`, [id, p.name, p.line, JSON.stringify(p.look), p.status])
        : sql.query(
            `insert into planets (id, galaxy_slug, ruang_slug, name, line, look, status, created_by, slot)
             values ($1, $2, $3, $4, $5, $6, $7, $8,
               (select min(s) from generate_series(0, (select max_planets - 1 from galaxies where slug = $2)) s
                where not exists (select 1 from planets where galaxy_slug = $2 and slot = s)))`,
            [id, p.galaxy, ruangSlug, p.name, p.line, JSON.stringify(p.look), p.status, user.id],
          ),
      sql.query(`delete from planet_showcase where planet_id = $1`, [id]),
      // Hanya karya publik yang diunggah ke Ruang ini atau milik anggotanya.
      sql.query(
        `insert into planet_showcase (planet_id, karya_id, position, added_by)
         select $1, k.id, x.pos - 1, $4 from unnest($2::text[]) with ordinality as x(kid, pos)
         join karya k on k.id = x.kid and k.status = 'published' and k.visibility = 'public'
         where k.ruang_slug = $3 or exists (select 1 from ruang_members m where m.ruang_slug = $3 and m.user_id = k.owner_id)
         on conflict do nothing`,
        [id, showcase, ruangSlug, user.id],
      ),
    ]);
  } catch (e) {
    const code = (e as { code?: string }).code;
    // 23502: slot null (galaksi penuh di detik yang sama) · 23505: slot bentrok, coba sekali lagi
    if (code === "23502") throw new HttpError(409, "Galaksi ini sudah penuh. Coba galaksi lain.");
    if (code === "23505" && !g.existing) return savePlanet(user, ruangSlug, p);
    throw e;
  }
  invalidate([tag.galaxy(p.galaxy), tag.galaxies, tag.planet(id)], true);
  return id;
}

export async function deletePlanet(ruangSlug: string, galaxy: string) {
  const rows = (await db().query(`delete from planets where ruang_slug = $1 and galaxy_slug = $2 returning id`, [ruangSlug, galaxy])) as { id: string }[];
  if (rows[0]) invalidate([tag.galaxy(galaxy), tag.galaxies, tag.planet(rows[0].id)], true);
  return rows.length > 0;
}

/** Anggota memilih tampil sebagai asteroid atau tidak. Hanya galaksi tempat Ruang itu berplanet yang ditandai basi. */
export async function setAsteroidVisible(userId: string, ruangSlug: string, visible: boolean) {
  const sql = db();
  const rows = (await sql.query(`update ruang_members set galaxy_visible = $3 where ruang_slug = $1 and user_id = $2 returning 1 as ok`, [ruangSlug, userId, visible])) as unknown[];
  if (!rows.length) throw new HttpError(404, "Kamu belum bergabung dengan Ruang ini.");
  const planets = (await sql.query(`select id, galaxy_slug from planets where ruang_slug = $1`, [ruangSlug])) as { id: string; galaxy_slug: string }[];
  invalidate([...planets.map((p) => tag.planet(p.id)), ...planets.map((p) => tag.galaxy(p.galaxy_slug))]);
}

/** Pilihan tampil di semua Ruang yang diikuti (untuk /pengaturan). */
export async function myAsteroidPrefs(userId: string) {
  const rows = (await db().query(
    `select m.ruang_slug as slug, r.name, m.galaxy_visible as visible,
       coalesce((select array_agg(g.name order by g.position) from planets p join galaxies g on g.slug = p.galaxy_slug
                 where p.ruang_slug = m.ruang_slug and p.status = 'live' and g.status = 'live'), '{}') as galaxies
     from ruang_members m join ruang r on r.slug = m.ruang_slug where m.user_id = $1 order by m.joined_at`,
    [userId],
  )) as { slug: string; name: string; visible: boolean; galaxies: string[] }[];
  return rows;
}
