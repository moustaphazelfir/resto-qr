import * as React from "react";
import { MenuItemCard } from "./MenuItemCard";
import { ScrollReveal } from "@/components/animations/scroll-reveal";

interface CategoryProps {
  category: {
    id: string;
    name: string;
    items: any[];
  }
}

export function CategorySection({ category }: CategoryProps) {
  return (
    <section id={category.id} className="pt-6 pb-2 scroll-mt-36">
      <h2 className="text-xl font-bold text-slate-900 mb-4 px-4">
        {category.name}
      </h2>
      
      {/* Règle d'or: Strictement 2 plats par ligne sur mobile (grid-cols-2) */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3 px-4">
        {category.items.map((item, index) => (
          <ScrollReveal key={item.id} delay={index * 50}>
            <MenuItemCard 
              name={item.name} 
              description={item.description} 
              variants={item.variants} 
            />
          </ScrollReveal>
        ))}
      </div>
    </section>
  );
}
