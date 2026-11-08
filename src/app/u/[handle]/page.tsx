import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { AppShell } from "@/components/shell/AppShell";
import { creators, findCreator } from "@/lib/data/creators";
import { ProfileView } from "@/features/profil/ProfileView";

export function generateStaticParams() {
  return creators.map((c) => ({ handle: c.handle }));
}

export async function generateMetadata({ params }: PageProps<"/u/[handle]">): Promise<Metadata> {
  const { handle } = await params;
  const c = findCreator(decodeURIComponent(handle));
  return c ? { title: `${c.name} (@${c.handle})`, description: c.bio } : {};
}

export default async function ProfilePage({ params }: PageProps<"/u/[handle]">) {
  const { handle } = await params;
  const c = findCreator(decodeURIComponent(handle));
  if (!c) notFound();
  return (
    <AppShell>
      <ProfileView handle={c.handle} />
    </AppShell>
  );
}
