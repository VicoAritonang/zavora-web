import type { Metadata } from "next";
import { Suspense } from "react";
import { GalaksiClient } from "./GalaksiClient";

export const metadata: Metadata = { title: "Galaksi Karya", description: "Seluruh komunitas Zavora sebagai rasi bintang, disusun berdasarkan rasa." };

export default function GalaksiPage() {
  return (
    <Suspense fallback={<div className="fixed inset-0 bg-[#05030b]" />}>
      <GalaksiClient />
    </Suspense>
  );
}
