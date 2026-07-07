import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "default" | "primary" | "outline" | "ghost";
  size?: "default" | "sm" | "lg" | "icon";
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "default", size = "default", ...props }, ref) => {
    return (
      <button
        ref={ref}
        className={cn(
          "inline-flex items-center justify-center whitespace-nowrap rounded-xl text-sm font-semibold transition-all duration-300 ease-out active:scale-[0.99] disabled:pointer-events-none disabled:opacity-50",
          {
            // default: Premium Button (white to black) as described in Gemini.md
            "border border-slate-200 bg-white text-slate-950 hover:bg-slate-950 hover:text-white shadow-sm group": variant === "default",
            // primary: Bleu Signature
            "bg-primary text-white hover:bg-primary-hover shadow-md hover:shadow-lg": variant === "primary",
            // outline
            "border border-slate-200 bg-transparent hover:bg-slate-100 text-slate-700": variant === "outline",
            // ghost
            "bg-transparent hover:bg-slate-100 text-slate-700": variant === "ghost",
            // sizes
            "h-10 px-4 py-2": size === "default",
            "h-9 rounded-lg px-3": size === "sm",
            "h-12 rounded-[1.5rem] px-8 text-base": size === "lg",
            "h-10 w-10": size === "icon",
          },
          className
        )}
        {...props}
      />
    );
  }
);
Button.displayName = "Button";

export { Button };
