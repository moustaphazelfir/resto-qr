import * as React from "react";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Variant = "primary" | "secondary" | "ghost" | "danger" | "dark" | "default" | "outline";
type Size = "sm" | "md" | "lg" | "icon" | "icon-sm" | "default";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  /** Affiche un indicateur et désactive le bouton pendant une action. */
  loading?: boolean;
}

const variants: Record<Variant, string> = {
  primary:
    "bg-gradient-to-b from-or-clair to-or text-noir shadow-[0_1px_0_rgb(255_255_255/0.45)_inset,0_6px_16px_-6px_rgb(154_107_36/0.55)] hover:from-[#f5dfa8] hover:to-[#dcb466]",
  secondary:
    "bg-white text-slate-800 ring-1 ring-inset ring-line shadow-soft hover:bg-slate-50 hover:ring-slate-300",
  ghost: "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
  danger: "bg-red-600 text-white hover:bg-red-700 shadow-[0_6px_16px_-6px_rgb(220_38_38/0.6)]",
  dark: "bg-noir text-[#f3ede1] hover:bg-[#2a231c]",
  // Alias historiques (anciens écrans)
  default: "bg-white text-slate-800 ring-1 ring-inset ring-line shadow-soft hover:bg-slate-50",
  outline: "bg-white text-slate-800 ring-1 ring-inset ring-line shadow-soft hover:bg-slate-50",
};

const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px] gap-1.5 rounded-lg",
  md: "h-10 px-4 text-sm gap-2 rounded-xl",
  default: "h-10 px-4 text-sm gap-2 rounded-xl",
  lg: "h-12 px-6 text-[15px] gap-2 rounded-2xl",
  icon: "h-10 w-10 rounded-xl",
  "icon-sm": "h-8 w-8 rounded-lg",
};

const base =
  "relative inline-flex shrink-0 items-center justify-center whitespace-nowrap font-semibold " +
  "transition-[background-color,box-shadow,color,transform] duration-200 ease-out active:scale-[0.98] " +
  "disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0";

/** Classes d'un bouton, pour styler un lien (<a>, <Link>) sans imbriquer un <button>. */
export function buttonClasses(variant: Variant = "primary", size: Size = "md", className?: string) {
  return cn(base, variants[variant], sizes[size], className);
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", loading = false, disabled, children, ...props }, ref) => (
    <button
      ref={ref}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      className={buttonClasses(variant, size, className)}
      {...props}
    >
      {loading && <Loader2 className="animate-spin" aria-hidden="true" />}
      {children}
    </button>
  )
);
Button.displayName = "Button";

export { Button };
