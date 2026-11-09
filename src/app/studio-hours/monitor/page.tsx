import type { Metadata } from "next";
import { MonitorView } from "@/features/studio/MonitorView";

export const metadata: Metadata = { title: "Monitor Studio" };

export default function StudioMonitorPage() {
  return <MonitorView />;
}
