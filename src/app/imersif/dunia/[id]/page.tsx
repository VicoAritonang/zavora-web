import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { DuniaClient } from "./DuniaClient";

export function generateStaticParams() {
  return [{ id: "rumah-dago" }];
}

export const metadata: Metadata = { title: "Zavora Adventure · Rumah Tropis Dago" };

export default async function DuniaPage({ params }: PageProps<"/imersif/dunia/[id]">) {
  const { id } = await params;
  if (id !== "rumah-dago") notFound();
  return <DuniaClient />;
}
