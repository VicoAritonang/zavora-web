/**
 * Suntik katalog showcase (kreator, karya, Ruang, Crew, Trend, Belajar,
 * Peluang) ke Neon. Aman dijalankan ulang: semua insert ON CONFLICT DO NOTHING.
 *
 *   pnpm db:seed
 *
 * Satu query per tabel (jsonb_to_recordset), semuanya dalam satu transaksi,
 * jadi seluruh seed cuma belasan round-trip HTTP.
 */
import { neon, neonConfig } from "@neondatabase/serverless";
import { creators } from "@/lib/data/creators";
import { karya } from "@/lib/data/karya";
import { crews, jams, learnRequests, peluang, ruang, sesi } from "@/lib/data/community";
import { RASA_DIMS, type Comment, type Karya } from "@/lib/core/types";
import { seedLinkPages } from "@/lib/data/links";
import { seedGalaxies, seedMembers, seedPlanets } from "@/lib/galaksi/seed";

const url = process.env.NEON_DB_URL;
if (!url) throw new Error("NEON_DB_URL belum diisi di .env");
// Stack lokal (deployment/local): proxy HTTP Neon di Docker.
if (process.env.NEON_FETCH_ENDPOINT) neonConfig.fetchEndpoint = () => process.env.NEON_FETCH_ENDPOINT!;
const sql = neon(url);

const NOW = Date.now();
const HOUR = 3_600_000;
const iso = (ms: number) => new Date(ms).toISOString();

/** "3 jam lalu" / "kemarin" / "Senin" → waktu kira-kira. */
function ago(label: string | undefined, fallbackMs = NOW - 2 * HOUR) {
  if (!label) return iso(fallbackMs);
  const m = label.match(/(\d+)\s*(menit|jam|hari|minggu|bulan)/);
  if (m) {
    const n = Number(m[1]);
    const unit = { menit: HOUR / 60, jam: HOUR, hari: 24 * HOUR, minggu: 168 * HOUR, bulan: 720 * HOUR }[m[2] as "menit"];
    return iso(NOW - n * unit);
  }
  if (/kemarin/i.test(label)) return iso(NOW - 26 * HOUR);
  if (/hari ini|baru/i.test(label)) return iso(NOW - 2 * HOUR);
  return iso(NOW - 72 * HOUR);
}

const known = new Set(creators.map((c) => c.handle));
const skipped: string[] = [];
const keep = (handle: string, what: string) => {
  if (known.has(handle)) return true;
  skipped.push(`${what}: @${handle}`);
  return false;
};

// ── users ──────────────────────────────────────────────────────────
const users = creators.map((c) => ({
  handle: c.handle,
  name: c.name,
  crafts: c.crafts,
  city: c.city,
  bio: c.bio,
  statuses: c.statuses,
  signal: c.signal,
  hue: c.hue,
  is_new: !!c.isNew,
  tools: c.tools,
  followers_count: c.followers,
  role_title: c.role ?? null,
  links: c.links ?? {},
  role: c.crafts.length ? "kreator" : "penikmat",
}));

// ── karya ──────────────────────────────────────────────────────────
const META_KEYS = ["audio", "text", "code", "game", "photo", "model", "book", "dunia", "video", "caseStudy", "kriya", "site"] as const;
const karyaRows = karya
  .filter((k) => keep(k.owner, `karya ${k.id}`))
  .map((k: Karya) => {
    const meta: Record<string, unknown> = {};
    for (const key of META_KEYS) if (k[key]) meta[key] = k[key];
    return {
      id: k.id,
      slug: k.slug,
      owner: k.owner,
      title: k.title,
      format: k.format,
      craft: k.craft,
      sub: k.sub,
      description: k.description,
      tools: k.tools,
      tags: k.tags,
      rasa: `[${RASA_DIMS.map((d) => k.rasa[d].toFixed(4)).join(",")}]`,
      palette: k.palette,
      art: k.art,
      meta,
      media: k.media ?? {},
      jejak: k.jejak ?? null,
      ruang_slug: k.ruang ?? null,
      jam_slug: k.jam ?? null,
      wants_critique: !!k.wantsCritique,
      critique_focus: k.critiqueFocus ?? [],
      ai_label: k.aiLabel,
      is_first: !!k.isFirst,
      appreciation_count: k.appreciations,
      published_at: iso(NOW - k.hoursAgo * HOUR),
    };
  });

const credits = karya.flatMap((k) => (k.credits ?? []).filter((c) => known.has(c.handle) && c.handle !== k.owner).map((c) => ({ karya_id: k.id, handle: c.handle, role: c.role })));

// Komentar bersarang → id eksplisit supaya parent_id bisa dirujuk.
let commentId = 0;
const comments: { id: number; karya_id: string; author: string; parent_id: number | null; body: string; at_ms: number | null; created_at: string }[] = [];
const walk = (k: Karya, list: Comment[], parent: number | null) => {
  for (const c of list) {
    if (!keep(c.author, `komentar di ${k.id}`)) continue;
    const id = ++commentId;
    comments.push({ id, karya_id: k.id, author: c.author, parent_id: parent, body: c.body, at_ms: c.atMs ?? null, created_at: ago(c.when) });
    if (c.replies) walk(k, c.replies, id);
  }
};
for (const k of karya) if (known.has(k.owner)) walk(k, k.comments, null);

const critiques = karya.flatMap((k) =>
  k.critiques
    .filter((c) => known.has(k.owner) && keep(c.author, `kritik di ${k.id}`))
    .map((c) => ({ karya_id: k.id, author: c.author, worked: c.worked, improve: c.improve, suggestion: c.suggestion, useful: c.useful, anchor: c.anchor ?? null, created_at: ago(c.when) })),
);

// ── komunitas ──────────────────────────────────────────────────────
const ruangRows = ruang.map((r) => ({ slug: r.slug, name: r.name, description: r.description, crafts: r.crafts, city: r.city ?? null, hue: r.hue, rules: r.rules, members_count: r.members, active_this_week: r.activeThisWeek }));
const hosts = ruang.flatMap((r) => r.hosts.filter((h) => keep(h, `host ${r.slug}`)).map((h) => ({ ruang_slug: r.slug, handle: h })));
const threads = ruang.flatMap((r) =>
  r.threads.filter((t) => keep(t.author, `thread ${r.slug}`)).map((t) => ({ id: `${r.slug}:${t.id}`, ruang_slug: r.slug, type: t.type, title: t.title, author: t.author, excerpt: t.excerpt, replies_count: t.replies, pinned: !!t.pinned, last_active_at: ago(t.lastActive) })),
);
const crewRows = crews.filter((c) => keep(c.owner, `crew ${c.slug}`)).map((c) => ({ slug: c.slug, title: c.title, goal: c.goal, owner: c.owner, status: c.status, nature: c.nature, deadline: c.deadline, crafts: c.crafts, log: c.log, followers_count: c.followers }));
const crewRoles = crews.flatMap((c) => c.roles.map((r, i) => ({ id: r.id, crew_slug: c.slug, title: r.title, crafts: r.crafts, skills: r.skills, commitment: r.commitment, beginner_friendly: r.beginnerFriendly, filled_by: r.filledBy && known.has(r.filledBy) ? r.filledBy : null, position: i })));
const applications = crews.flatMap((c) => (c.applicants ?? []).filter((a) => keep(a.handle, `pelamar ${c.slug}`)).map((a) => ({ crew_slug: c.slug, role_id: a.role, handle: a.handle, pitch: a.pitch, kanal: a.kanal, jam: a.jam, created_at: ago(a.when) })));
const jamRows = jams.map((j) => ({ slug: j.slug, number: j.number, theme: j.theme, month: j.month, year: j.year, vibe: j.vibe, brief: j.brief, status: j.status, ends_at: j.endsInHours ? iso(NOW + j.endsInHours * HOUR) : null, entries_count: j.entries, crafts_count: j.crafts, sponsor: j.sponsor ?? null, prize: j.prize ?? null }));
const learnRows = learnRequests.filter((l) => keep(l.author, `belajar ${l.id}`)).map((l) => ({ id: l.id, title: l.title, author: l.author, level: l.level, format: l.format, craft: l.craft, me_too_count: l.meToo, answers_count: l.answers, created_at: ago(l.when) }));
const sesiRows = sesi.filter((s) => keep(s.mentor, `sesi ${s.id}`)).map((s) => ({ id: s.id, title: s.title, mentor: s.mentor, label: { date: s.date, day: s.day, month: s.month, time: s.time }, seats: s.seats, taken: s.taken, price: s.price }));
const peluangRows = peluang.map((p) => ({ id: p.id, title: p.title, org: p.org, type: p.type, fee: p.fee, deadline: p.deadline, location: p.location, crafts: p.crafts, stages: p.stages, challenge: p.challenge, description: p.description, applicants_count: p.applicants, blind_review: p.blindReview }));

// ── galaksi, planet, asteroid, halaman tautan (migrasi 002) ───────────
const galaxyRows = seedGalaxies.map((g, position) => ({ slug: g.slug, name: g.name, tagline: g.tagline, description: g.description, theme: g.theme, rasa: g.rasa, status: g.status, max_planets: g.maxPlanets, position }));
const planetRows = seedPlanets.map((p) => ({ id: p.id, galaxy_slug: p.galaxy, ruang_slug: p.ruang, name: p.name, line: p.line, look: p.look, status: p.status, slot: p.slot }));
const showcaseRows = seedPlanets.flatMap((p) => p.showcase.map((karya_id, position) => ({ planet_id: p.id, karya_id, position })));
// Anggota contoh tiap Ruang (selain host) supaya asteroid juga tampil di mode database.
const memberRows = ruang.flatMap((r) => seedMembers(r).filter((a) => a.role === "anggota").map((a) => ({ ruang_slug: r.slug, handle: a.handle })));
const linkPageRows = Object.entries(seedLinkPages).flatMap(([handle, pages]) => pages.filter(() => keep(handle, "halaman tautan")).map((p, position) => ({ handle, slug: p.slug, title: p.title, bio: p.bio, theme: p.theme, show_social: p.showSocial, is_primary: p.primary, position })));
const linkItemRows = Object.entries(seedLinkPages).flatMap(([handle, pages]) =>
  pages.flatMap((p) => p.items.map((it, position) => ({ id: it.id, handle, slug: p.slug, kind: it.kind, label: it.label, url: it.url ?? null, karya_id: it.karyaId ?? null, enabled: it.enabled, position }))),
);

const j = (v: unknown) => JSON.stringify(v);

async function main() {
  const t0 = Date.now();
  const results = await sql.transaction([
    sql.query(
      `insert into users (handle, name, crafts, city, bio, statuses, signal, hue, is_new, tools, followers_count, role_title, links, role, onboarded_at)
       select handle, name, crafts, city, bio, statuses, signal, hue, is_new, tools, followers_count, role_title, links, role, now()
       from jsonb_to_recordset($1::jsonb) as x(handle text, name text, crafts text[], city text, bio text, statuses text[], signal jsonb, hue int,
         is_new boolean, tools text[], followers_count int, role_title text, links jsonb, role text)
       on conflict (handle) do nothing`,
      [j(users)],
    ),
    sql.query(
      `insert into ruang (slug, name, description, crafts, city, hue, rules, members_count, active_this_week)
       select * from jsonb_to_recordset($1::jsonb) as x(slug text, name text, description text, crafts text[], city text, hue int, rules text[], members_count int, active_this_week int)
       on conflict (slug) do nothing`,
      [j(ruangRows)],
    ),
    sql.query(
      `insert into jams (slug, number, theme, month, year, vibe, brief, status, ends_at, entries_count, crafts_count, sponsor, prize)
       select * from jsonb_to_recordset($1::jsonb) as x(slug text, number int, theme text, month int, year int, vibe text, brief text, status text,
         ends_at timestamptz, entries_count int, crafts_count int, sponsor text, prize text)
       on conflict (slug) do nothing`,
      [j(jamRows)],
    ),
    sql.query(
      `insert into karya (id, slug, owner_id, title, format, craft, sub, description, tools, tags, rasa, palette, art, meta, media, jejak,
         ruang_slug, jam_slug, wants_critique, critique_focus, ai_label, is_first, appreciation_count, published_at, created_at)
       select x.id, x.slug, u.id, x.title, x.format, x.craft, x.sub, x.description, x.tools, x.tags, x.rasa::vector, x.palette, x.art, x.meta, x.media, x.jejak,
         (select slug from ruang where slug = x.ruang_slug), (select slug from jams where slug = x.jam_slug),
         x.wants_critique, x.critique_focus, x.ai_label, x.is_first, x.appreciation_count, x.published_at, x.published_at
       from jsonb_to_recordset($1::jsonb) as x(id text, slug text, owner text, title text, format text, craft text, sub text, description text,
         tools text[], tags text[], rasa text, palette text[], art jsonb, meta jsonb, media jsonb, jejak jsonb, ruang_slug text, jam_slug text,
         wants_critique boolean, critique_focus text[], ai_label text, is_first boolean, appreciation_count int, published_at timestamptz)
       join users u on u.handle = x.owner
       on conflict (id) do nothing`,
      [j(karyaRows)],
    ),
    sql.query(
      `insert into karya_credits (karya_id, user_id, role)
       select x.karya_id, u.id, x.role from jsonb_to_recordset($1::jsonb) as x(karya_id text, handle text, role text) join users u on u.handle = x.handle
       on conflict do nothing`,
      [j(credits)],
    ),
    sql.query(
      `insert into comments (id, karya_id, author_id, parent_id, body, at_ms, created_at) overriding system value
       select x.id, x.karya_id, u.id, x.parent_id, x.body, x.at_ms, x.created_at
       from jsonb_to_recordset($1::jsonb) as x(id bigint, karya_id text, author text, parent_id bigint, body text, at_ms int, created_at timestamptz)
       join users u on u.handle = x.author
       where exists (select 1 from karya where id = x.karya_id)
       order by x.id
       on conflict (id) do nothing`,
      [j(comments)],
    ),
    sql.query(`select setval(pg_get_serial_sequence('comments', 'id'), greatest((select max(id) from comments), 1))`),
    sql.query(
      `insert into critiques (karya_id, author_id, worked, improve, suggestion, useful, anchor, created_at)
       select x.karya_id, u.id, x.worked, x.improve, x.suggestion, x.useful, x.anchor, x.created_at
       from jsonb_to_recordset($1::jsonb) as x(karya_id text, author text, worked text, improve text, suggestion text, useful boolean, anchor jsonb, created_at timestamptz)
       join users u on u.handle = x.author
       where not exists (select 1 from critiques c where c.karya_id = x.karya_id and c.author_id = u.id and c.worked = x.worked)`,
      [j(critiques)],
    ),
    // Anggota seed tidak punya baris per orang; hitungan diambil dari katalog,
    // jadi host dimasukkan lalu members_count dikembalikan ke angka katalog.
    sql.query(
      `insert into ruang_members (ruang_slug, user_id, role)
       select x.ruang_slug, u.id, 'host' from jsonb_to_recordset($1::jsonb) as x(ruang_slug text, handle text) join users u on u.handle = x.handle
       on conflict do nothing`,
      [j(hosts)],
    ),
    sql.query(
      `update ruang r set members_count = x.members_count
       from jsonb_to_recordset($1::jsonb) as x(slug text, members_count int) where r.slug = x.slug`,
      [j(ruangRows.map((r) => ({ slug: r.slug, members_count: r.members_count })))],
    ),
    sql.query(
      `insert into threads (id, ruang_slug, type, title, author_id, excerpt, replies_count, pinned, last_active_at)
       select x.id, x.ruang_slug, x.type, x.title, u.id, x.excerpt, x.replies_count, x.pinned, x.last_active_at
       from jsonb_to_recordset($1::jsonb) as x(id text, ruang_slug text, type text, title text, author text, excerpt text, replies_count int, pinned boolean, last_active_at timestamptz)
       join users u on u.handle = x.author
       on conflict (id) do nothing`,
      [j(threads)],
    ),
    sql.query(
      `insert into crews (slug, title, goal, owner_id, status, nature, deadline, crafts, log, followers_count)
       select x.slug, x.title, x.goal, u.id, x.status, x.nature, x.deadline, x.crafts, x.log, x.followers_count
       from jsonb_to_recordset($1::jsonb) as x(slug text, title text, goal text, owner text, status text, nature text, deadline text, crafts text[], log jsonb, followers_count int)
       join users u on u.handle = x.owner
       on conflict (slug) do nothing`,
      [j(crewRows)],
    ),
    sql.query(
      `insert into crew_roles (id, crew_slug, title, crafts, skills, commitment, beginner_friendly, filled_by, position)
       select x.id, x.crew_slug, x.title, x.crafts, x.skills, x.commitment, x.beginner_friendly, u.id, x.position
       from jsonb_to_recordset($1::jsonb) as x(id text, crew_slug text, title text, crafts text[], skills text[], commitment text, beginner_friendly boolean, filled_by text, position int)
       left join users u on u.handle = x.filled_by
       where exists (select 1 from crews where slug = x.crew_slug)
       on conflict do nothing`,
      [j(crewRoles)],
    ),
    sql.query(
      `insert into crew_applications (crew_slug, role_id, user_id, pitch, kanal, jam, created_at)
       select x.crew_slug, x.role_id, u.id, x.pitch, x.kanal, x.jam, x.created_at
       from jsonb_to_recordset($1::jsonb) as x(crew_slug text, role_id text, handle text, pitch text, kanal text, jam text, created_at timestamptz)
       join users u on u.handle = x.handle
       where exists (select 1 from crew_roles r where r.crew_slug = x.crew_slug and r.id = x.role_id)
       on conflict do nothing`,
      [j(applications)],
    ),
    sql.query(
      `insert into learn_requests (id, title, author_id, level, format, craft, me_too_count, answers_count, created_at)
       select x.id, x.title, u.id, x.level, x.format, x.craft, x.me_too_count, x.answers_count, x.created_at
       from jsonb_to_recordset($1::jsonb) as x(id text, title text, author text, level text, format text, craft text, me_too_count int, answers_count int, created_at timestamptz)
       join users u on u.handle = x.author
       on conflict (id) do nothing`,
      [j(learnRows)],
    ),
    sql.query(
      `insert into sesi (id, title, mentor_id, label, seats, taken, price)
       select x.id, x.title, u.id, x.label, x.seats, x.taken, x.price
       from jsonb_to_recordset($1::jsonb) as x(id text, title text, mentor text, label jsonb, seats int, taken int, price text)
       join users u on u.handle = x.mentor
       on conflict (id) do nothing`,
      [j(sesiRows)],
    ),
    sql.query(
      `insert into peluang (id, title, org, type, fee, deadline, location, crafts, stages, challenge, description, applicants_count, blind_review)
       select * from jsonb_to_recordset($1::jsonb) as x(id text, title text, org text, type text, fee text, deadline text, location text,
         crafts text[], stages text[], challenge text, description text, applicants_count int, blind_review boolean)
       on conflict (id) do nothing`,
      [j(peluangRows)],
    ),
    sql.query(
      `select (select count(*) from users) as users, (select count(*) from karya) as karya, (select count(*) from comments) as comments,
              (select count(*) from critiques) as critiques, (select count(*) from ruang) as ruang, (select count(*) from threads) as threads,
              (select count(*) from crews) as crews, (select count(*) from jams) as jams, (select count(*) from peluang) as peluang`,
    ),
  ]);

  const counts = (results.at(-1) as Record<string, string>[])[0];
  console.log(`Seed selesai dalam ${((Date.now() - t0) / 1000).toFixed(1)} dtk.`);
  console.table(counts);
  await seedGalaksiTautan();
  if (skipped.length) console.log(`Dilewati (handle tidak ada di katalog kreator): ${skipped.length}\n  ${skipped.slice(0, 12).join("\n  ")}${skipped.length > 12 ? "\n  …" : ""}`);
}

/** Transaksi kedua: hanya bila tabel migrasi 002 sudah ada (pnpm db:migrate). */
async function seedGalaksiTautan() {
  const [{ ready }] = (await sql.query(`select to_regclass('public.galaxies') is not null and to_regclass('public.link_pages') is not null as ready`)) as { ready: boolean }[];
  if (!ready) {
    console.log("Galaksi & halaman tautan dilewati: jalankan `pnpm db:migrate` lalu seed lagi.");
    return;
  }
  const results = await sql.transaction([
    sql.query(
      `insert into galaxies (slug, name, tagline, description, theme, rasa, status, max_planets, position)
       select * from jsonb_to_recordset($1::jsonb) as x(slug text, name text, tagline text, description text, theme text, rasa jsonb, status text, max_planets int, position int)
       on conflict (slug) do nothing`,
      [j(galaxyRows)],
    ),
    sql.query(
      `insert into planets (id, galaxy_slug, ruang_slug, name, line, look, status, slot)
       select x.id, x.galaxy_slug, x.ruang_slug, x.name, x.line, x.look, x.status, x.slot
       from jsonb_to_recordset($1::jsonb) as x(id text, galaxy_slug text, ruang_slug text, name text, line text, look jsonb, status text, slot int)
       where exists (select 1 from ruang where slug = x.ruang_slug)
       on conflict do nothing`,
      [j(planetRows)],
    ),
    sql.query(
      `insert into planet_showcase (planet_id, karya_id, position)
       select x.planet_id, x.karya_id, x.position from jsonb_to_recordset($1::jsonb) as x(planet_id text, karya_id text, position int)
       where exists (select 1 from planets where id = x.planet_id) and exists (select 1 from karya where id = x.karya_id)
       on conflict do nothing`,
      [j(showcaseRows)],
    ),
    sql.query(
      `insert into ruang_members (ruang_slug, user_id, role)
       select x.ruang_slug, u.id, 'anggota' from jsonb_to_recordset($1::jsonb) as x(ruang_slug text, handle text) join users u on u.handle = x.handle
       on conflict do nothing`,
      [j(memberRows)],
    ),
    // Trigger menaikkan members_count; kembalikan ke angka katalog.
    sql.query(
      `update ruang r set members_count = x.members_count
       from jsonb_to_recordset($1::jsonb) as x(slug text, members_count int) where r.slug = x.slug`,
      [j(ruangRows.map((r) => ({ slug: r.slug, members_count: r.members_count })))],
    ),
    sql.query(
      `insert into link_pages (user_id, slug, title, bio, theme, show_social, is_primary, position)
       select u.id, x.slug, x.title, x.bio, x.theme, x.show_social, x.is_primary, x.position
       from jsonb_to_recordset($1::jsonb) as x(handle text, slug text, title text, bio text, theme jsonb, show_social boolean, is_primary boolean, position int)
       join users u on u.handle = x.handle
       on conflict do nothing`,
      [j(linkPageRows)],
    ),
    sql.query(
      `insert into link_items (id, page_id, kind, label, url, karya_id, enabled, position)
       select x.id, p.id, x.kind, x.label, x.url, (select id from karya where id = x.karya_id), x.enabled, x.position
       from jsonb_to_recordset($1::jsonb) as x(id text, handle text, slug text, kind text, label text, url text, karya_id text, enabled boolean, position int)
       join users u on u.handle = x.handle join link_pages p on p.user_id = u.id and p.slug = x.slug
       where x.kind <> 'karya' or exists (select 1 from karya where id = x.karya_id)
       on conflict (id) do nothing`,
      [j(linkItemRows)],
    ),
    sql.query(
      `select (select count(*) from galaxies) as galaxies, (select count(*) from planets) as planets, (select count(*) from planet_showcase) as showcase,
              (select count(*) from ruang_members where galaxy_visible) as asteroids, (select count(*) from link_pages) as link_pages, (select count(*) from link_items) as link_items`,
    ),
  ]);
  console.table((results.at(-1) as Record<string, string>[])[0]);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
