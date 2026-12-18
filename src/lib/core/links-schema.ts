import { z } from "zod";
import { LINK_BUTTONS, LINK_LIMITS, LINK_PRESETS, isLinkId, isPageSlug, safeLinkUrl, type LinkButton, type LinkPreset } from "./links";

/** Validasi halaman tautan: dipakai API (sumber kebenaran) dan editor (pesan galat lebih awal). */

const Item = z
  .object({
    id: z.string().refine(isLinkId, "id tidak valid"),
    kind: z.enum(["link", "karya", "header"]),
    label: z.string().trim().min(1, "Label wajib diisi").max(LINK_LIMITS.label),
    url: z.string().trim().max(LINK_LIMITS.url).optional(),
    karyaId: z.string().max(120).optional(),
    enabled: z.boolean(),
  })
  .transform((it, ctx) => {
    if (it.kind === "link") {
      const url = safeLinkUrl(it.url);
      if (!url) {
        ctx.addIssue({ code: "custom", message: "Tautan harus berupa alamat http(s) yang valid", path: ["url"] });
        return z.NEVER;
      }
      return { id: it.id, kind: it.kind, label: it.label, url, enabled: it.enabled };
    }
    if (it.kind === "karya") {
      if (!it.karyaId) {
        ctx.addIssue({ code: "custom", message: "Pilih karya", path: ["karyaId"] });
        return z.NEVER;
      }
      return { id: it.id, kind: it.kind, label: it.label, karyaId: it.karyaId, enabled: it.enabled };
    }
    return { id: it.id, kind: it.kind, label: it.label, enabled: it.enabled };
  });

export const LinkPageInput = z.object({
  slug: z.string().refine(isPageSlug, "Alamat halaman 2–32 karakter: huruf kecil, angka, tanda hubung"),
  title: z.string().trim().min(1).max(LINK_LIMITS.title),
  bio: z.string().trim().max(LINK_LIMITS.bio),
  theme: z.object({
    preset: z.enum(Object.keys(LINK_PRESETS) as [LinkPreset, ...LinkPreset[]]),
    button: z.enum(Object.keys(LINK_BUTTONS) as [LinkButton, ...LinkButton[]]),
  }),
  showSocial: z.boolean(),
  primary: z.boolean(),
  items: z.array(Item).max(LINK_LIMITS.items),
});

export type LinkPageInput = z.infer<typeof LinkPageInput>;
