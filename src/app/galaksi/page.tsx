import type { Metadata } from "next";
import { Suspense } from "react";
import { GalaksiClient } from "./GalaksiClient";

export const metadata: Metadata = { title: "Galaksi Karya", description: "Seluruh komunitas Zavora sebagai enam planet rasa: setiap karya mengorbit planet yang paling sesuai rasanya." };

export default function GalaksiPage() {
  return (
    <Suspense fallback={<div className="fixed inset-0 bg-[#04020a]" />}>
      <GalaksiClient />
    </Suspense>
  );
}
