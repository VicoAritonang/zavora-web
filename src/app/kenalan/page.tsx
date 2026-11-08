import type { Metadata } from "next";
import { Kenalan } from "@/features/onboarding/Kenalan";

export const metadata: Metadata = { title: "Kenalan dulu" };

export default function KenalanPage() {
  return <Kenalan />;
}
