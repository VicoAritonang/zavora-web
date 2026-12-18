import Link from "next/link";
import type { ReactNode } from "react";
import { findCreator } from "@/lib/data/creators";
import { SYMBOL_BOTTOM, SYMBOL_TOP } from "@/components/brand/Brand";
import { STATUS_LABEL } from "@/lib/core/labels";
import type { Status } from "@/lib/core/types";
import { cn } from "@/lib/utils";

/** Label section "── 01 · TYPOGRAPHY" (Quiet Precision). */
export function Eyebrow({ children, className, line = true }: { children: ReactNode; className?: string; line?: boolean }) {
  return (
    <p className={cn("eyebrow flex items-center gap-3 text-accent", className)}>
      {line && <span aria-hidden className="h-px w-6 bg-current opacity-70" />}
      {children}
    </p>
  );
}

/** Avatar default: simbol dengan tint dari palet, bukan siluet abu-abu (plan/06 §10). */
export function Avatar({
  handle,
  size = 36,
  className,
  ring,
}: {
  handle: string;
  size?: number;
  className?: string;
  ring?: boolean;
}) {
  const c = findCreator(handle);
  const hue = c?.hue ?? 262;
  const initial = (c?.name ?? handle).charAt(0).toUpperCase();
  if (c?.avatar)
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={c.avatar}
        alt=""
        width={size}
        height={size}
        referrerPolicy="no-referrer"
        className={cn("shrink-0 rounded-full object-cover", ring && "ring-2 ring-surface", className)}
        style={{ width: size, height: size, background: `hsl(${hue} 60% 80%)` }}
      />
    );
  return (
    <span
      className={cn("relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full", ring && "ring-2 ring-surface", className)}
      style={{
        width: size,
        height: size,
        background: `radial-gradient(120% 120% at 25% 15%, hsl(${hue} 85% 86%), hsl(${hue} 60% 58%) 60%, hsl(${(hue + 30) % 360} 55% 38%))`,
      }}
      aria-hidden="true"
    >
      <svg viewBox="-8 -8 116 116" className="absolute inset-0 h-full w-full opacity-35" fill="#fff">
        <path d={SYMBOL_BOTTOM} opacity="0.6" />
        <path d={SYMBOL_TOP} />
      </svg>
      <span className="relative font-semibold text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.25)]" style={{ fontSize: size * 0.4 }}>
        {initial}
      </span>
    </span>
  );
}

export function AvatarStack({ handles, size = 26, max = 4 }: { handles: string[]; size?: number; max?: number }) {
  const shown = handles.slice(0, max);
  return (
    <span className="flex -space-x-2">
      {shown.map((h) => (
        <Avatar key={h} handle={h} size={size} ring />
      ))}
      {handles.length > max && (
        <span
          className="tabular inline-flex items-center justify-center rounded-full bg-sunken text-[10px] font-semibold text-muted ring-2 ring-surface"
          style={{ width: size, height: size }}
        >
          +{handles.length - max}
        </span>
      )}
    </span>
  );
}

export function CreatorLink({ handle, className, children }: { handle: string; className?: string; children?: ReactNode }) {
  const c = findCreator(handle);
  return (
    <Link href={`/@${handle}`} className={cn("quiet-link font-semibold text-ink", className)}>
      {children ?? c?.name ?? handle}
    </Link>
  );
}

export function Chip({
  children,
  active,
  className,
  as = "span",
  onClick,
  icon,
}: {
  children: ReactNode;
  active?: boolean;
  className?: string;
  as?: "span" | "button";
  onClick?: () => void;
  icon?: ReactNode;
}) {
  const cls = cn(
    "inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-[12px] font-medium transition-[background-color,border-color,color] duration-200",
    active ? "border-accent bg-tint text-accent-soft-fg" : "border-line bg-surface text-ink hover:border-line-strong",
    className,
  );
  if (as === "button")
    return (
      <button type="button" aria-pressed={active} onClick={onClick} className={cls}>
        {icon}
        {children}
      </button>
    );
  return (
    <span className={cls}>
      {icon}
      {children}
    </span>
  );
}

export function StatusChip({ status }: { status: Status }) {
  return (
    <span className="inline-flex h-6 items-center gap-1.5 rounded-full bg-tint px-2.5 text-[11px] font-semibold text-accent-soft-fg">
      <span className="h-1.5 w-1.5 rounded-full bg-accent" aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function Pill({ children, tone = "tint", className }: { children: ReactNode; tone?: "tint" | "success" | "warning" | "muted" | "danger"; className?: string }) {
  const tones = {
    tint: "bg-tint text-accent-soft-fg",
    success: "bg-success/12 text-success",
    warning: "bg-warning/14 text-warning",
    danger: "bg-danger/12 text-danger",
    muted: "bg-sunken text-muted",
  };
  return <span className={cn("inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-[11px] font-semibold", tones[tone], className)}>{children}</span>;
}

export function Progress({ value, className, label }: { value: number; className?: string; label?: string }) {
  return (
    <div
      role="progressbar"
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(value * 100)}
      aria-label={label}
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-tint", className)}
    >
      <div className="h-full rounded-full bg-accent transition-[width] duration-700 ease-[var(--ease-emphasized)]" style={{ width: `${value * 100}%` }} />
    </div>
  );
}

export function Card({ children, className, as: As = "div" }: { children: ReactNode; className?: string; as?: "div" | "article" | "section" | "aside" }) {
  return <As className={cn("rounded-lg border border-line bg-surface", className)}>{children}</As>;
}

export function SectionHeader({
  eyebrow,
  title,
  aside,
  className,
}: {
  eyebrow?: string;
  title: ReactNode;
  aside?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-4", className)}>
      <div className="space-y-3">
        {eyebrow && <Eyebrow>{eyebrow}</Eyebrow>}
        <h2 className="heading-1 max-w-2xl text-balance">{title}</h2>
      </div>
      {aside}
    </div>
  );
}

export function Kbd({ children }: { children: ReactNode }) {
  return (
    <kbd className="inline-flex h-5 min-w-5 items-center justify-center rounded-md border border-line bg-surface px-1.5 font-mono text-[11px] font-medium text-muted">
      {children}
    </kbd>
  );
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-line-strong px-6 py-10 text-center">
      <svg viewBox="0 0 100 100" className="h-11 w-11 text-lavender" aria-hidden fill="currentColor">
        <path d={SYMBOL_TOP} opacity="0.5" />
        <path d={SYMBOL_BOTTOM} />
      </svg>
      <p className="heading-3">{title}</p>
      <p className="max-w-sm text-sm text-muted">{body}</p>
      {action}
    </div>
  );
}
