import type { Metadata } from "next";
import { StudioHoursMuat } from "@/features/studio/Muat";

export const metadata: Metadata = {
  title: "Studio Hours",
  description: "Belajar dan berkarya bareng: perpustakaan, kafe, taman, dan kereta malam bersama orang asing, atau rumah bersama teman.",
};

export default function StudioHoursPage() {
  return <StudioHoursMuat />;
}
