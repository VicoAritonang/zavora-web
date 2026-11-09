"use client";

import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/Button";

/** Crew Blueprint (plan/12 §3.11) lewat Zavai: satu kalimat niat → draf slot peran. */
export function CrewDraftButton() {
  return (
    <Button
      variant="secondary"
      icon={<Sparkles className="h-4 w-4" />}
      onClick={() => window.dispatchEvent(new CustomEvent("jev:run", { detail: "bikin crew buat game horor kos-kosan, butuh pixel artist, musisi dan penulis" }))}
    >
      Buat Crew dari satu kalimat
    </Button>
  );
}
