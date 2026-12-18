"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Copy, Eye, Heading, ImageIcon, Link2, MousePointerClick, Plus, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Segmented } from "@/components/ui/Segmented";
import { EmptyState } from "@/components/ui/primitives";
import { DEFAULT_THEME, LINK_BUTTONS, LINK_LIMITS, LINK_PRESETS, newLinkId, type LinkButton, type LinkItem, type LinkKind, type LinkPage, type LinkPreset } from "@/lib/core/links";
import { LinkPageInput } from "@/lib/core/links-schema";
import { karyaBy } from "@/lib/data/karya";
import { useSession } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";
import { LinkPageBody } from "./LinkPageView";
import { useMyLinkPages } from "./store";

const FIELD = "h-10 w-full rounded-sm border border-line bg-bg px-3 text-[14px] outline-none transition-colors focus:border-accent";

const blank = (n: number, name: string): LinkPage => ({
  slug: n === 0 ? "utama" : `halaman-${n + 1}`,
  title: n === 0 ? name : "Halaman baru",
  bio: "",
  theme: DEFAULT_THEME,
  showSocial: true,
  primary: n === 0,
  items: [],
});

/** Saat mengetik: tanda hubung di akhir dibiarkan ("ep-" menuju "ep-senja"); bentuk final dicek saat simpan. */
const typingSlug = (raw: string) =>
  raw
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-/, "")
    .slice(0, 32);

const KIND_ICON: Record<LinkKind, typeof Link2> = { link: Link2, karya: ImageIcon, header: Heading };

/**
 * Editor halaman tautan: beberapa halaman per akun (masing-masing akar URL
 * untuk bio platform berbeda), satu di antaranya halaman utama yang tampil
 * di profil @handle. Pratinjau di kanan memakai komponen yang sama dengan
 * halaman publiknya.
 */
export function LinkEditor() {
  const user = useSession((s) => s.user);
  const handle = user?.handle ?? "";
  const toast = useUI((s) => s.toast);
  const { live, ready, pages, remoteKarya, error, save, remove } = useMyLinkPages();
  const [selected, setSelected] = useState<string | null>(null);
  const [draft, setDraft] = useState<{ base: string | null; page: LinkPage } | null>(null);
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const mine = useMemo(() => (live ? (remoteKarya ?? []) : karyaBy(handle)), [live, remoteKarya, handle]);
  const active = selected ? pages.find((p) => p.slug === selected) : pages[0];
  // Draf berlaku untuk halaman baru (base null) atau halaman tempat ia dibuat.
  const isNew = draft?.base === null;
  const page = draft && (isNew || draft.base === active?.slug) ? draft.page : active;

  if (!user) return null;
  if (!ready) return <p className="text-sm text-muted">Memuat halaman tautan…</p>;

  const edit = (patch: Partial<LinkPage>) => {
    if (!page) return;
    setProblem(null);
    setDraft({ base: isNew ? null : (active?.slug ?? null), page: { ...page, ...patch } });
  };
  const editItem = (id: string, patch: Partial<LinkItem>) => edit({ items: page!.items.map((i) => (i.id === id ? { ...i, ...patch } : i)) });
  const move = (i: number, d: -1 | 1) => {
    const items = [...page!.items];
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    [items[i], items[j]] = [items[j], items[i]];
    edit({ items });
  };
  const add = (kind: LinkKind) => {
    if (page!.items.length >= LINK_LIMITS.items) return toast({ title: `Maksimal ${LINK_LIMITS.items} item per halaman` });
    const k = kind === "karya" ? mine[0] : undefined;
    edit({ items: [...page!.items, { id: newLinkId(), kind, label: kind === "header" ? "Judul bagian" : kind === "karya" ? (k?.title ?? "Karya") : "", url: kind === "link" ? "" : undefined, karyaId: k?.id, enabled: true }] });
  };

  const create = () => {
    if (pages.length >= LINK_LIMITS.pages) return toast({ title: `Maksimal ${LINK_LIMITS.pages} halaman tautan` });
    let p = blank(pages.length, user.name);
    while (pages.some((x) => x.slug === p.slug)) p = { ...p, slug: `${p.slug}-baru` };
    setSelected(null);
    setDraft({ base: null, page: p });
  };

  const submit = async () => {
    if (!page) return;
    const parsed = LinkPageInput.safeParse(page);
    if (!parsed.success) return setProblem(parsed.error.issues[0]?.message ?? "Periksa lagi isinya.");
    if (pages.some((p) => p.slug === page.slug && (isNew || p.slug !== active?.slug))) return setProblem("Alamat itu sudah dipakai halamanmu yang lain.");
    setSaving(true);
    try {
      const prev = !isNew && active && active.slug !== page.slug ? active.slug : undefined;
      await save({ ...page, items: parsed.data.items as LinkItem[] }, prev);
      setSelected(page.slug);
      setDraft(null);
      toast({ title: "Halaman tautan tersimpan", body: `zavora.id/@${handle}/${page.slug}`, tone: "success" });
    } catch (e) {
      setProblem((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const del = async () => {
    if (!active || isNew) {
      setDraft(null);
      return;
    }
    await remove(active.slug).catch((e: Error) => toast({ title: "Gagal menghapus", body: e.message }));
    setSelected(null);
    setDraft(null);
  };

  const copy = async (path: string) => {
    try {
      await navigator.clipboard.writeText(`${location.origin}${path}`);
      toast({ title: "Tautan disalin", body: `${location.host}${path}`, tone: "success" });
    } catch {}
  };

  const dirty = isNew || (!!draft && draft.base === active?.slug && JSON.stringify(draft.page) !== JSON.stringify(active));

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
      <div className="min-w-0">
        {error && <p className="mb-4 rounded-md bg-danger/10 p-3 text-[13px] text-danger">{error}</p>}
        <div className="flex flex-wrap items-center gap-2">
          {pages.map((p) => (
            <button key={p.slug} type="button" onClick={() => (setSelected(p.slug), setDraft(null), setProblem(null))} className={cn("inline-flex h-9 items-center gap-1.5 rounded-full border px-3.5 text-[13px] font-semibold transition-colors", !isNew && active?.slug === p.slug ? "border-accent bg-tint text-accent-soft-fg" : "border-line bg-surface hover:border-line-strong")}>
              {p.primary && <Star className="h-3.5 w-3.5 fill-current" />} {p.title}
            </button>
          ))}
          {isNew && <span className="inline-flex h-9 items-center rounded-full border border-accent bg-tint px-3.5 text-[13px] font-semibold text-accent-soft-fg">{page?.title} (baru)</span>}
          <Button size="sm" variant="ghost" icon={<Plus className="h-4 w-4" />} onClick={create} disabled={pages.length >= LINK_LIMITS.pages}>Halaman baru</Button>
        </div>

        {!page ? (
          <div className="mt-6">
            <EmptyState title="Belum ada halaman tautan" body="Satu halaman untuk bio Instagram, satu untuk TikTok, satu untuk komisi. Halaman pertama otomatis tampil di profilmu." action={<Button onClick={create} icon={<Plus className="h-4 w-4" />}>Buat halaman pertama</Button>} />
          </div>
        ) : (
          <div className="mt-6 space-y-6">
            <section className="grid gap-4 rounded-lg border border-line bg-surface p-5 sm:grid-cols-2">
              <label className="block">
                <span className="text-[13px] font-semibold">Judul</span>
                <input value={page.title} maxLength={LINK_LIMITS.title} onChange={(e) => edit({ title: e.target.value })} className={cn(FIELD, "mt-1.5")} />
              </label>
              <label className="block">
                <span className="text-[13px] font-semibold">Alamat</span>
                <span className="mt-1.5 flex h-10 items-center rounded-sm border border-line bg-bg pl-3 text-[13px] text-muted focus-within:border-accent">
                  <span className="shrink-0">@{handle}/</span>
                  <input value={page.slug} onChange={(e) => edit({ slug: typingSlug(e.target.value) })} className="h-full min-w-0 flex-1 bg-transparent pr-3 text-[14px] text-ink outline-none focus-visible:outline-none" />
                </span>
              </label>
              <label className="block sm:col-span-2">
                <span className="text-[13px] font-semibold">Bio singkat <span className="font-normal text-faint">(kosong = bio profil)</span></span>
                <textarea value={page.bio} maxLength={LINK_LIMITS.bio} rows={2} onChange={(e) => edit({ bio: e.target.value })} className="mt-1.5 w-full resize-none rounded-sm border border-line bg-bg px-3 py-2 text-[14px] outline-none focus:border-accent" />
              </label>
              <div className="flex flex-wrap gap-4 sm:col-span-2">
                <label className="inline-flex items-center gap-2 text-[14px]">
                  <input type="checkbox" checked={page.primary} onChange={(e) => edit({ primary: e.target.checked })} className="h-4 w-4 accent-[var(--accent)]" />
                  Halaman utama (tampil di profil @{handle})
                </label>
                <label className="inline-flex items-center gap-2 text-[14px]">
                  <input type="checkbox" checked={page.showSocial} onChange={(e) => edit({ showSocial: e.target.checked })} className="h-4 w-4 accent-[var(--accent)]" />
                  Ikon Spotify/YouTube/Instagram/TikTok
                </label>
              </div>
            </section>

            <section className="rounded-lg border border-line bg-surface p-5">
              <p className="text-[13px] font-semibold">Tema</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {(Object.keys(LINK_PRESETS) as LinkPreset[]).map((k) => (
                  <button key={k} type="button" aria-pressed={page.theme.preset === k} onClick={() => edit({ theme: { ...page.theme, preset: k } })} className={cn("flex flex-col items-center gap-1.5 rounded-md border p-1.5 text-[12px] font-semibold", page.theme.preset === k ? "border-accent" : "border-line hover:border-line-strong")}>
                    <span className="block h-12 w-16 rounded-sm border border-black/5" style={{ background: LINK_PRESETS[k].bg }} />
                    {LINK_PRESETS[k].label}
                  </button>
                ))}
              </div>
              <div className="mt-4">
                <Segmented label="Bentuk tombol" value={page.theme.button} onChange={(v: LinkButton) => edit({ theme: { ...page.theme, button: v } })} options={(Object.keys(LINK_BUTTONS) as LinkButton[]).map((v) => ({ value: v, label: LINK_BUTTONS[v] }))} />
              </div>
            </section>

            <section className="rounded-lg border border-line bg-surface p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[13px] font-semibold">Isi halaman <span className="font-normal text-faint">{page.items.length}/{LINK_LIMITS.items}</span></p>
                <div className="flex flex-wrap gap-1.5">
                  <Button size="sm" variant="outline" icon={<Link2 className="h-4 w-4" />} onClick={() => add("link")}>Tautan</Button>
                  <Button size="sm" variant="outline" icon={<ImageIcon className="h-4 w-4" />} onClick={() => add("karya")} disabled={!mine.length} title={mine.length ? undefined : "Belum ada karya yang tayang"}>Karya</Button>
                  <Button size="sm" variant="outline" icon={<Heading className="h-4 w-4" />} onClick={() => add("header")}>Judul bagian</Button>
                </div>
              </div>
              {page.items.length === 0 ? (
                <p className="mt-4 text-[13px] text-muted">Tambahkan tautan ke toko, formulir komisi, rilisan terbaru, atau sematkan karyamu di Zavora.</p>
              ) : (
                <ol className="mt-4 space-y-2">
                  {page.items.map((it, i) => {
                    const Icon = KIND_ICON[it.kind];
                    return (
                      <li key={it.id} className={cn("rounded-md border border-line bg-bg p-3", !it.enabled && "opacity-60")}>
                        <div className="flex items-start gap-2">
                          <Icon className="mt-2.5 h-4 w-4 shrink-0 text-faint" aria-hidden />
                          <div className="grid min-w-0 flex-1 gap-2 sm:grid-cols-2">
                            <input value={it.label} maxLength={LINK_LIMITS.label} onChange={(e) => editItem(it.id, { label: e.target.value })} placeholder={it.kind === "header" ? "Judul bagian" : "Label tombol"} aria-label="Label" className={cn(FIELD, it.kind === "header" && "sm:col-span-2")} />
                            {it.kind === "link" && <input value={it.url ?? ""} onChange={(e) => editItem(it.id, { url: e.target.value })} placeholder="instagram.com/namaku" aria-label="Alamat tautan" inputMode="url" className={FIELD} />}
                            {it.kind === "karya" && (
                              <select value={it.karyaId ?? ""} onChange={(e) => editItem(it.id, { karyaId: e.target.value, label: mine.find((k) => k.id === e.target.value)?.title ?? it.label })} aria-label="Karya" className={FIELD}>
                                {mine.map((k) => <option key={k.id} value={k.id}>{k.title}</option>)}
                              </select>
                            )}
                          </div>
                          <div className="flex shrink-0 items-center">
                            <button type="button" onClick={() => move(i, -1)} disabled={i === 0} aria-label="Naikkan" className="inline-flex h-9 w-8 items-center justify-center rounded-full text-muted hover:bg-sunken disabled:opacity-30"><ArrowUp className="h-4 w-4" /></button>
                            <button type="button" onClick={() => move(i, 1)} disabled={i === page.items.length - 1} aria-label="Turunkan" className="inline-flex h-9 w-8 items-center justify-center rounded-full text-muted hover:bg-sunken disabled:opacity-30"><ArrowDown className="h-4 w-4" /></button>
                            <button type="button" onClick={() => edit({ items: page.items.filter((x) => x.id !== it.id) })} aria-label="Hapus" className="inline-flex h-9 w-8 items-center justify-center rounded-full text-muted hover:bg-sunken hover:text-danger"><Trash2 className="h-4 w-4" /></button>
                          </div>
                        </div>
                        <div className="mt-2 flex items-center gap-4 pl-6 text-[12px] text-muted">
                          <label className="inline-flex items-center gap-1.5">
                            <input type="checkbox" checked={it.enabled} onChange={(e) => editItem(it.id, { enabled: e.target.checked })} className="h-3.5 w-3.5 accent-[var(--accent)]" /> Tampil
                          </label>
                          {live && it.clicks !== undefined && <span className="inline-flex items-center gap-1"><MousePointerClick className="h-3.5 w-3.5" /> {it.clicks} klik</span>}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </section>

            {problem && <p role="alert" className="rounded-md bg-danger/10 p-3 text-[13px] text-danger">{problem}</p>}
            <div className="flex flex-wrap items-center gap-2">
              <Button onClick={submit} disabled={saving || !dirty}>{saving ? "Menyimpan…" : "Simpan halaman"}</Button>
              {dirty && !isNew && <Button variant="ghost" onClick={() => (setDraft(null), setProblem(null))}>Batalkan perubahan</Button>}
              {!isNew && active && (
                <>
                  <Button variant="ghost" icon={<Copy className="h-4 w-4" />} onClick={() => copy(`/@${handle}/${active.slug}`)}>Salin tautan</Button>
                  <Link href={`/@${handle}/${active.slug}`} className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[14px] font-semibold text-muted hover:bg-sunken"><Eye className="h-4 w-4" /> Lihat</Link>
                </>
              )}
              <Button variant="ghost" className="ml-auto text-danger" icon={<Trash2 className="h-4 w-4" />} onClick={del}>{isNew ? "Buang" : "Hapus halaman"}</Button>
            </div>
            {live && active?.views !== undefined && !isNew && <p className="text-[12px] text-muted">{active.views} kunjungan sejak dibuat.</p>}
          </div>
        )}
      </div>

      <aside className="lg:sticky lg:top-24 lg:h-fit">
        <p className="eyebrow text-muted">Pratinjau</p>
        <div className="mx-auto mt-3 h-[640px] w-full max-w-[340px] overflow-y-auto rounded-[2rem] border-[6px] border-ink/90 shadow-lg">
          {page ? <LinkPageBody handle={handle} page={page} others={pages.filter((p) => p.slug !== page.slug)} isOwn preview /> : <div className="flex h-full items-center justify-center text-[13px] text-muted">Belum ada halaman</div>}
        </div>
      </aside>
    </div>
  );
}
