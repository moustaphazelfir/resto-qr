"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

interface MenuHeaderProps {
  restaurantName: string;
  description?: string;
  categories: { id: string; name: string }[];
}

export function MenuHeader({ restaurantName, description, categories }: MenuHeaderProps) {
  const [activeTab, setActiveTab] = React.useState(categories[0]?.id);

  const scrollToCategory = (id: string) => {
    setActiveTab(id);
    const element = document.getElementById(id);
    if (element) {
      element.scrollIntoView({ behavior: "smooth" });
    }
  };

  return (
    <div className="sticky top-0 z-50 bg-white/90 backdrop-blur-xl border-b border-slate-100 shadow-sm">
      <div className="pt-6 pb-2 px-4 text-center">
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 uppercase">{restaurantName}</h1>
        {description && <p className="text-xs font-medium text-slate-500 mt-1">{description}</p>}
      </div>

      <div className="flex overflow-x-auto hide-scrollbar px-4 py-3 gap-2 snap-x">
        {categories.map((cat) => (
          <button
            key={cat.id}
            onClick={() => scrollToCategory(cat.id)}
            className={cn(
              "whitespace-nowrap px-4 py-2 rounded-full text-sm font-semibold transition-all duration-300 snap-start active:scale-[0.98]",
              activeTab === cat.id 
                ? "bg-slate-950 text-white shadow-md" 
                : "bg-slate-100/70 text-slate-600 hover:bg-slate-200"
            )}
          >
            {cat.name}
          </button>
        ))}
      </div>
    </div>
  );
}
