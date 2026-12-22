import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { RegisterData } from "@/components/global/RegisterData";
import { movedHandle } from "@/lib/auth/handle";
import { isPageSlug } from "@/lib/core/links";
import { DEMO_HANDLE, findCreator } from "@/lib/data/creators";
import { seedLinkPages } from "@/lib/data/links";
import { publicLinkPages } from "@/lib/db/links";
import { getCreatorByHandle } from "@/lib/db/repo";
import { kartuPublik } from "@/lib/db/kartu";
import { LinkPageView } from "@/features/tautan/LinkPageView";

/**
 * Halaman tautan mandiri: zavora.id/@raka/komisi. Ringan dan tanpa app
 * shell, karena dibuka dari bio Instagram/TikTok di HP.
 */
export const revalidate = 120;

export function generateStaticParams() {
  return Object.entries(seedLinkPages).flatMap(([handle, pages]) => pages.map((p) => ({ handle, page: p.slug })));
}

async function load(rawHandle: string, rawPage: string) {
  const handle = decodeURIComponent(rawHandle).toLowerCase();
  const slug = decodeURIComponent(rawPage).toLowerCase();
  if (!isPageSlug(slug)) return null;
  const c = findCreator(handle) ?? (await getCreatorByHandle(handle));
  if (!c) return { handle, slug, creator: null, pages: [], karya: [] };
  const { pages, karya } = await publicLinkPages(handle);
  return { handle, slug, creator: c, pages, karya };
}

export async function generateMetadata({ params }: PageProps<"/u/[handle]/[page]">): Promise<Metadata> {
  const { handle, page } = await params;
  const data = await load(handle, page);
  const p = data?.pages.find((x) => x.slug === data.slug);
  if (!data?.creator || !p) return {};
  const title = `${p.title} (@${data.handle})`;
  const description = p.bio || data.creator.bio;
  return {
    title,
    description,
    alternates: { canonical: `/@${data.handle}/${p.slug}` },
    openGraph: { title, description, type: "profile", url: `/@${data.handle}/${p.slug}` },
    twitter: { card: "summary", title, description },
  };
}

export default async function LinkPage({ params }: PageProps<"/u/[handle]/[page]">) {
  const { handle, page } = await params;
  const data = await load(handle, page);
  if (!data) notFound();
  if (!data.creator) {
    const moved = await movedHandle(data.handle);
    if (moved) redirect(`/@${moved}/${data.slug}`);
    notFound();
  }
  // Halaman akun demo hanya ada di perangkat pemiliknya; LinkPageView membacanya di klien.
  if (!data.pages.some((p) => p.slug === data.slug) && data.handle !== DEMO_HANDLE) notFound();
  const kartu = await kartuPublik(data.handle);
  return (
    <>
      <RegisterData karya={data.karya} creators={findCreator(data.handle) ? [] : [data.creator]} />
      <LinkPageView handle={data.handle} slug={data.slug} serverPages={data.pages} kartu={kartu} />
    </>
  );
}
