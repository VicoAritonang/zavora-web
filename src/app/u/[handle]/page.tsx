import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { AppShell } from "@/components/shell/AppShell";
import { RegisterData } from "@/components/global/RegisterData";
import { creators, findCreator } from "@/lib/data/creators";
import { karyaBy } from "@/lib/data/karya";
import { movedHandle } from "@/lib/auth/handle";
import { getCreatorByHandle, listKaryaByHandle } from "@/lib/db/repo";
import { publicLinkPages } from "@/lib/db/links";
import { ProfileView } from "@/features/profil/ProfileView";
import { profilPublik } from "@/lib/db/profil";
import { milikPublik } from "@/lib/db/toko";
import { kartuPublik } from "@/lib/db/kartu";

/** Profil seed diprerender; profil akun baru dirender saat diminta lalu dicache. */
export const revalidate = 120;

export function generateStaticParams() {
  return creators.map((c) => ({ handle: c.handle }));
}

async function load(raw: string) {
  const handle = decodeURIComponent(raw).toLowerCase();
  const seeded = findCreator(handle);
  const [c, list, links] = await Promise.all([seeded ? Promise.resolve(seeded) : getCreatorByHandle(handle), listKaryaByHandle(handle, 48), publicLinkPages(handle)]);
  return c ? { c, list, links, seeded: !!seeded } : null;
}

export async function generateMetadata({ params }: PageProps<"/u/[handle]">): Promise<Metadata> {
  const { handle } = await params;
  const data = await load(handle);
  if (!data) return {};
  const title = `${data.c.name} (@${data.c.handle})`;
  // Seed: karya bergambar pertama di katalog. Akun nyata: kartu OG karya terbarunya.
  const seedArt = data.seeded ? karyaBy(data.c.handle).find((k) => k.media?.img && !k.media.small) : undefined;
  const image = seedArt ? `/mock/${seedArt.id}-1280.webp` : data.list.some((k) => k.media?.img) ? `/api/og/u/${data.c.handle}` : null;
  return {
    title,
    description: data.c.bio,
    openGraph: { title, description: data.c.bio, type: "profile", url: `/@${data.c.handle}`, ...(image ? { images: [{ url: image, width: 1200, height: 630 }] } : {}) },
    twitter: { card: image ? "summary_large_image" : "summary", title, description: data.c.bio, ...(image ? { images: [image] } : {}) },
  };
}

export default async function ProfilePage({ params }: PageProps<"/u/[handle]">) {
  const { handle } = await params;
  const data = await load(handle);
  if (!data) {
    // @ lama dalam masa tahan 14 hari → pemiliknya sekarang. 307, karena setelah
    // dilepas handle itu bisa menjadi milik orang lain.
    const moved = await movedHandle(decodeURIComponent(handle).toLowerCase());
    if (moved) redirect(`/@${moved}`);
    notFound();
  }
  // Karya seed sudah ada di katalog; yang didaftarkan hanya unggahan dari database.
  const [profil, milik, kartu] = await Promise.all([profilPublik(data.c), milikPublik(data.c.handle), kartuPublik(data.c.handle)]);
  const uploads = [...data.list.filter((k) => k.id.startsWith("u-")), ...data.links.karya.filter((k) => !data.list.some((x) => x.id === k.id))];
  return (
    <AppShell>
      {(!data.seeded || uploads.length > 0) && <RegisterData karya={uploads} creators={data.seeded ? [] : [data.c]} />}
      <ProfileView handle={data.c.handle} linkPages={data.links.pages} doc={profil.doc} milik={milik} kartu={kartu} jumlahTiru={profil.jumlah} />
    </AppShell>
  );
}
