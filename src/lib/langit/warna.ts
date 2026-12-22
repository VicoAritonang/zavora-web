import { RASA_DIMS } from "@/lib/core/types";
import { rasaLabel } from "@/lib/core/rasa";

/** Warna bintang per dimensi Rasa, urutannya sama dengan RASA_DIMS. */
export const WARNA_RASA = ["#8fa8ff", "#ffb46b", "#9fe3d4", "#ff7a6b", "#f2c98a", "#6bd0ff", "#a6e07a", "#b08cff", "#ffc2dd", "#ff5f8f", "#c9d4f2", "#ffe066"] as const;
export const warnaRasa = (i: number) => WARNA_RASA[i % WARNA_RASA.length];
export const namaRasa = (i: number) => rasaLabel(RASA_DIMS[i % RASA_DIMS.length]).replace("palet ", "");
export const EMAS = "#ffd36b";

/** Lama waktu dalam bahasa manusia, dari ISO. */
export function lalu(iso: string, now: number) {
  const m = Math.max(0, Math.round((now - Date.parse(iso)) / 60_000));
  if (m < 1) return "baru saja";
  if (m < 60) return `${m} menit lalu`;
  if (m < 1440) return `${Math.floor(m / 60)} jam lalu`;
  const h = Math.floor(m / 1440);
  return h === 1 ? "kemarin" : h < 30 ? `${h} hari lalu` : `${Math.floor(h / 30)} bulan lalu`;
}
