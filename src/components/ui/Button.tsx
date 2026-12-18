import Link from "next/link";
import { forwardRef, type ComponentProps, type ReactNode } from "react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "outline" | "danger" | "inverse";
type Size = "sm" | "md" | "lg";

const base =
  "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold tracking-[-0.01em] transition-[background-color,color,box-shadow,transform,border-color] duration-200 ease-[var(--ease-standard)] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45";

const variants: Record<Variant, string> = {
  primary: "bg-accent text-on-accent hover:bg-accent-hover shadow-[0_1px_0_rgb(255_255_255/0.2)_inset]",
  secondary: "bg-accent-soft text-accent-soft-fg hover:brightness-[0.97]",
  ghost: "text-ink hover:bg-sunken",
  outline: "border border-line-strong text-ink hover:border-ink/40 hover:bg-surface",
  danger: "bg-danger text-white hover:brightness-95",
  inverse: "bg-ink text-bg hover:opacity-90",
};

/** Skala ringkas: 32 · 40 · 44 px. Teks 13/14 px mengikuti skala tipografi. */
const sizes: Record<Size, string> = {
  sm: "h-8 gap-1.5 px-3.5 text-[13px]",
  md: "h-10 px-4.5 text-[14px]",
  lg: "h-11 px-6 text-[14px]",
};

export interface ButtonProps extends ComponentProps<"button"> {
  variant?: Variant;
  size?: Size;
  glow?: boolean;
  icon?: ReactNode;
  trailing?: ReactNode;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { variant = "primary", size = "md", glow, icon, trailing, className, children, type = "button", ...rest },
  ref,
) {
  return (
    <button
      ref={ref}
      type={type}
      className={cn(base, variants[variant], sizes[size], glow && "shadow-glow", className)}
      {...rest}
    >
      {icon}
      {children}
      {trailing}
    </button>
  );
});

export function ButtonLink({
  href,
  variant = "primary",
  size = "md",
  glow,
  icon,
  trailing,
  className,
  children,
  ...rest
}: Omit<ComponentProps<typeof Link>, "href"> & {
  href: string;
  variant?: Variant;
  size?: Size;
  glow?: boolean;
  icon?: ReactNode;
  trailing?: ReactNode;
}) {
  return (
    <Link href={href} className={cn(base, variants[variant], sizes[size], glow && "shadow-glow", className)} {...rest}>
      {icon}
      {children}
      {trailing}
    </Link>
  );
}

export const IconButton = forwardRef<
  HTMLButtonElement,
  ComponentProps<"button"> & { label: string; size?: "sm" | "md"; active?: boolean }
>(function IconButton({ label, size = "md", active, className, children, type = "button", ...rest }, ref) {
  return (
    <button
      ref={ref}
      type={type}
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full text-muted transition-colors duration-150 hover:bg-sunken hover:text-ink active:scale-95",
        size === "md" ? "h-10 w-10" : "h-8 w-8",
        active && "bg-tint text-accent-soft-fg",
        className,
      )}
      {...rest}
    >
      {children}
    </button>
  );
});
