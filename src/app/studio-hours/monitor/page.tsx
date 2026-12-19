import type { Metadata } from "next";
import { MonitorMuat } from "@/features/studio/Muat";

export const metadata: Metadata = { title: "Monitor Studio" };

export default function StudioMonitorPage() {
  return <MonitorMuat />;
}
