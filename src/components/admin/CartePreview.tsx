"use client";

import { CarteBrowser } from "@/app/m/[shortCode]/CarteBrowser";
import type { Categorie, Restaurant } from "@/app/m/[shortCode]/types";
import { carteFontClasses } from "@/lib/carte-fonts";
import { cn } from "@/lib/utils";
import "@/app/carte.css";

/**
 * Le vrai rendu client (même composant, mêmes styles que /m/[code]) dans un
 * cadre de téléphone : le restaurateur voit exactement ce que verra son client.
 */
export function CartePreview({
  titreCarte,
  restaurant,
  categories,
  className,
}: {
  titreCarte: string;
  restaurant: Restaurant;
  categories: Categorie[];
  className?: string;
}) {
  return (
    <figure className={cn("mx-auto w-[300px] select-none", className)} aria-label="Aperçu de la carte sur téléphone">
      <div className="rounded-[2.9rem] bg-slate-950 p-[9px] shadow-[0_40px_80px_-30px_rgb(15_23_42/0.55),inset_0_0_0_1.5px_rgb(255_255_255/0.08)]">
        <div className="relative h-[600px] overflow-hidden rounded-[2.35rem] bg-[#f4f1ea]">
          <div
            className="pointer-events-none absolute left-1/2 top-2.5 z-20 h-[22px] w-[86px] -translate-x-1/2 rounded-full bg-slate-950"
            aria-hidden="true"
          />
          <div className={cn("nox nox-apercu h-full overflow-y-auto overscroll-contain hide-scrollbar", carteFontClasses)}>
            {categories.length > 0 ? (
              <CarteBrowser titreCarte={titreCarte} restaurant={restaurant} categories={categories} />
            ) : (
              <div className="nox-page grid place-items-center px-8 text-center">
                <p className="nox-description">
                  Ajoutez une catégorie et un premier article : l&apos;aperçu apparaîtra ici.
                </p>
              </div>
            )}
          </div>
        </div>
      </div>
    </figure>
  );
}
