import * as React from "react";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

interface Variant {
  label: string;
  price: number;
}

interface MenuItemProps {
  name: string;
  description?: string;
  variants: Variant[];
}

export function MenuItemCard({ name, description, variants }: MenuItemProps) {
  return (
    <Card className="h-full flex flex-col justify-between p-3 sm:p-4 overflow-hidden border-slate-100 shadow-sm hover:shadow-md transition-all duration-300">
      <div className="mb-3">
        <h3 className="font-semibold text-slate-800 text-[13px] sm:text-base leading-tight mb-1">{name}</h3>
        {description && (
          <p className="text-[11px] sm:text-xs text-slate-500 font-medium line-clamp-2">{description}</p>
        )}
      </div>
      
      <div className="flex flex-col gap-1.5 mt-auto">
        {variants.map((v, idx) => (
          <div key={idx} className="flex justify-between items-end border-t border-slate-50 pt-1.5 first:border-0 first:pt-0">
            {v.label !== "Standard" && (
              <span className="text-[10px] sm:text-xs font-medium text-slate-500 truncate mr-2">{v.label}</span>
            )}
            <span className={cn("text-[13px] sm:text-sm font-bold text-slate-900 whitespace-nowrap", v.label === "Standard" ? "w-full text-right" : "text-right")}>
              {v.price.toFixed(2)} €
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}
