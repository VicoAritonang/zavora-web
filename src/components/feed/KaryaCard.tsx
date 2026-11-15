"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { memo } from "react";
import { Bookmark, MessageSquareText, Share2 } from "lucide-react";
import { CrossIcon } from "@/components/brand/Brand";
import { Avatar } from "@/components/ui/primitives";
import { findCreator } from "@/lib/data/creators";
import { findJam, findRuang } from "@/lib/data/community";
import { CRAFT_LABEL, timeAgo } from "@/lib/core/labels";
import type { Karya } from "@/lib/core/types";
import { useSession } from "@/lib/stores/session";
import { useAuthAction } from "@/lib/stores/intent";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";
import { STAGES } from "./stages";
import { useFeedItem } from "./FeedContext";

const trendLabel = (slug: string) => {
  const j = findJam(slug);
  return j ? `Trend #${j.number} · ${j.theme}` : "Trend";
};

const TITLE_IN_STAGE = new Set(["gelombang", "halaman", "buku"]);

/** Kartu Karya = Kepala (sama) + Panggung (berbeda per format) + Kaki (sama). */
export const KaryaCard = memo(function KaryaCard({ karya: k, variant = "karya" }: { karya: Karya; variant?: "karya" | "tunas" }) {
  const { isActive, ref } = useFeedItem(k.id);
  const owner = findCreator(k.owner);
  const ruang = k.ruang ? findRuang(k.ruang) : undefined;
  const Stage = STAGES[k.format];
  return (
    <article
      ref={ref}
      aria-labelledby={`t-${k.id}`}
      data-lit={isActive}
      className={cn(
        "world-card world-lit world-tilt rounded-[var(--radius-lg)] border bg-surface transition-[box-shadow,transform,border-color] duration-500 ease-[var(--ease-standard)]",
        variant === "tunas" ? "border-success/30 bg-[linear-gradient(180deg,rgb(31_157_107/0.06),transparent_40%)]" : "border-line",
        isActive && "-translate-y-0.5 shadow-md",
      )}
    >
      {variant === "tunas" && (
        <div className="flex items-center gap-2 border-b border-success/20 px-4 py-2.5 text-[13px] sm:px-5">
          <span aria-hidden>🌱</span>
          <span className="whitespace-nowrap font-semibold text-success">Pendatang baru</span>
          <span className="text-muted">· karya pertama {owner?.name.split(" ")[0]}. Sapa dia!</span>
        </div>
      )}
      <header className="flex items-center gap-3 px-4 pb-3 pt-4 sm:px-5">
        <Link href={`/@${k.owner}`} className="shrink-0">
          <Avatar handle={k.owner} size={38} />
        </Link>
        <div className="min-w-0 flex-1 text-[13.5px] leading-tight">
          <p className="truncate">
            <Link href={`/@${k.owner}`} className="quiet-link font-semibold text-ink">
              {owner?.name}
            </Link>
            <span className="text-muted"> · {CRAFT_LABEL[k.craft]} · {timeAgo(k.hoursAgo)}</span>
          </p>
          {ruang && (
            <Link href={`/ruang/${ruang.slug}`} className="mt-0.5 block truncate text-[12.5px] text-muted hover:text-ink">
              di Ruang {ruang.name}
            </Link>
          )}
        </div>
        {k.jam && (
          <Link href={`/jam/${k.jam}`} className="shrink-0 rounded-full bg-tint px-2.5 py-1 text-[11.5px] font-semibold text-accent-soft-fg">
            {trendLabel(k.jam)}
          </Link>
        )}
      </header>
      <p className="eyebrow flex items-center gap-2 px-4 pb-3 text-faint sm:px-5">
        <span className="h-px w-5 bg-current" aria-hidden />
        {CRAFT_LABEL[k.craft]} · {k.sub}
        {k.aiLabel === "assisted" && <span className="ml-1 rounded bg-sunken px-1.5 py-0.5 tracking-normal normal-case text-muted">dibantu AI</span>}
      </p>
      <div className="world-art px-3 sm:px-4">
        <Stage karya={k} active={isActive} />
      </div>
      <Foot karya={k} />
    </article>
  );
});

function Foot({ karya: k }: { karya: Karya }) {
  const owner = findCreator(k.owner);
  const appreciated = useSession((s) => s.appreciated.includes(k.id));
  const saved = useSession((s) => s.rak.includes(k.id));
  const commentCount = useSession((s) => k.comments.length + (s.comments[k.id]?.length ?? 0));
  const toggle = useSession((s) => s.toggle);
  const run = useAuthAction();
  const toast = useUI((s) => s.toast);
  const to = owner?.name.split(" ")[0] ?? k.owner;
  return (
    <footer className="px-4 pb-3 pt-3.5 sm:px-5">
      {!TITLE_IN_STAGE.has(k.format) && (
        <Link href={`/k/${k.id}`} id={`t-${k.id}`} className="quiet-link text-[16.5px] font-semibold tracking-[-0.01em] text-ink">
          {k.title}
        </Link>
      )}
      {TITLE_IN_STAGE.has(k.format) && <span id={`t-${k.id}`} className="sr-only">{k.title}</span>}
      {k.format !== "lookbook" && k.format !== "studi-kasus" && <p className="mt-1 line-clamp-2 text-[14px] text-muted">{k.description}</p>}
      <div className="-mx-2 mt-2 flex items-center gap-0.5">
        <motion.button
          type="button"
          whileTap={{ scale: 0.85 }}
          onClick={() => run({ type: "apresiasi", karyaId: k.id, to }, () => toggle("appreciated", k.id))}
          aria-pressed={appreciated}
          className={cn("inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[13.5px] font-semibold transition-colors", appreciated ? "text-accent" : "text-muted hover:bg-sunken hover:text-ink")}
        >
          <motion.span key={String(appreciated)} initial={{ scale: 0.6, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", stiffness: 500, damping: 18 }}>
            <CrossIcon className="h-5 w-5" filled={appreciated} />
          </motion.span>
          {appreciated ? "Diapresiasi" : "Apresiasi"}
        </motion.button>
        <Link
          href={`/k/${k.id}#komentar`}
          className="inline-flex h-10 items-center gap-1.5 rounded-full px-3 text-[13.5px] font-semibold text-muted transition-colors hover:bg-sunken hover:text-ink"
        >
          <MessageSquareText className="h-[18px] w-[18px]" />
          Komentar
          {commentCount > 0 && <span className="tabular text-faint">{commentCount}</span>}
        </Link>
        <button
          type="button"
          onClick={() => run({ type: "simpan-rak", karyaId: k.id, title: k.title }, () => toggle("rak", k.id))}
          aria-pressed={saved}
          aria-label={saved ? "Tersimpan di Rak" : "Simpan ke Rak"}
          className={cn("ml-auto inline-flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-sunken", saved ? "text-accent" : "text-muted")}
        >
          <Bookmark className={cn("h-[18px] w-[18px]", saved && "fill-current")} />
        </button>
        <button
          type="button"
          onClick={async () => {
            const url = `${window.location.origin}/k/${k.id}`;
            try {
              await navigator.clipboard.writeText(url);
            } catch {}
            toast({ title: "Tautan disalin ✓", body: "Kartu share menampilkan karya ini, bukan logo kami." });
          }}
          aria-label="Bagikan"
          className="inline-flex h-10 w-10 items-center justify-center rounded-full text-muted transition-colors hover:bg-sunken hover:text-ink"
        >
          <Share2 className="h-[18px] w-[18px]" />
        </button>
      </div>
    </footer>
  );
}
