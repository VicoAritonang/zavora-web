import type { Metadata } from "next";
import { StudioHours } from "@/features/studio/StudioHours";

export const metadata: Metadata = { title: "Studio Hours" };

export default function StudioHoursPage() {
  return <StudioHours />;
}
