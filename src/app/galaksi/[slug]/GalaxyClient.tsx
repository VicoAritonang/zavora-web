"use client";

import dynamic from "next/dynamic";
import { WebGLGate } from "@/components/three/WebGLGate";
import { GalaxyFallback } from "@/features/galaksi/GalaxyFallback";
import type { GalaxyData } from "@/lib/galaksi/types";

function Loading() {
  return <div className="fixed inset-0 flex items-center justify-center bg-[#04020a] text-sm text-white/50">Menyalakan galaksi…</div>;
}

const GalaxyScene = dynamic(() => import("@/features/galaksi/GalaxyScene").then((m) => m.GalaxyScene), { ssr: false, loading: Loading });

export function GalaxyClient({ data }: { data: GalaxyData }) {
  return (
    <WebGLGate fallback={<GalaxyFallback data={data} />} pending={<Loading />}>
      <GalaxyScene data={data} />
    </WebGLGate>
  );
}
