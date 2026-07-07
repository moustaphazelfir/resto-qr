"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { ScrollReveal } from "@/components/animations/scroll-reveal";
import { Coffee, Wine, Beer, Utensils, IceCream, GlassWater, Martini, ChefHat } from "lucide-react";

export default function PublicMenuPage({ params }: { params: { shortCode: string } }) {
  const [menuData, setMenuData] = useState<any>(null);
  const [menuTitle, setMenuTitle] = useState<string>("");
  const [restaurant, setRestaurant] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchPublicMenu = async () => {
      try {
        // 1. Chercher le QR Code
        const { data: qrCodes } = await supabase
          .from("qr_codes")
          .select("menu_id, restaurant_id")
          .eq("short_code", params.shortCode)
          .eq("active", true)
          .limit(1);

        let targetMenuId = null;
        let targetRestaurantId = null;

        if (qrCodes && qrCodes.length > 0) {
          targetMenuId = qrCodes[0].menu_id;
          targetRestaurantId = qrCodes[0].restaurant_id;
        } else {
          // Fallback (ex: /m/demo)
          const { data: fallbackMenus } = await supabase.from("menus").select("id, restaurant_id").limit(1);
          if (fallbackMenus && fallbackMenus.length > 0) {
            targetMenuId = fallbackMenus[0].id;
            targetRestaurantId = fallbackMenus[0].restaurant_id;
          }
        }

        if (!targetMenuId) {
          setError("Ce menu n'est pas disponible actuellement.");
          setIsLoading(false);
          return;
        }

        // Récupérer le restaurant
        const { data: restoData } = await supabase.from("restaurants").select("*").eq("id", targetRestaurantId).limit(1);
        if (restoData && restoData.length > 0) setRestaurant(restoData[0]);

        // Récupérer les détails du menu (titre)
        const { data: menuInfo } = await supabase.from("menus").select("title").eq("id", targetMenuId).maybeSingle();
        if (menuInfo) setMenuTitle(menuInfo.title);

        // Récupérer le menu complet
        const { data: categories } = await supabase
          .from("categories")
          .select(`*, items (*, item_variants (*))`)
          .eq("menu_id", targetMenuId)
          .order("sort_order", { ascending: true });

        if (categories) {
          categories.forEach(c => {
            if (c.items) {
              c.items.sort((a: any, b: any) => a.sort_order - b.sort_order);
              c.items.forEach((i: any) => {
                if (i.item_variants) i.item_variants.sort((a: any, b: any) => a.sort_order - b.sort_order);
              });
            }
          });
          setMenuData(categories);
        }
      } catch (err) {
        setError("Erreur lors du chargement de la carte.");
      } finally {
        setIsLoading(false);
      }
    };

    fetchPublicMenu();
  }, [params.shortCode]);

  // Fonction utilitaire pour choisir une icône selon le nom de la catégorie
  const getCategoryIcon = (name: string) => {
    const n = name.toLowerCase();
    if (n.includes("vin")) return <Wine className="w-6 h-6 text-[#1062FE]" />;
    if (n.includes("bière") || n.includes("pression")) return <Beer className="w-6 h-6 text-[#1062FE]" />;
    if (n.includes("cocktail") || n.includes("alcool")) return <Martini className="w-6 h-6 text-[#1062FE]" />;
    if (n.includes("café") || n.includes("thé") || n.includes("chaud")) return <Coffee className="w-6 h-6 text-[#1062FE]" />;
    if (n.includes("dessert") || n.includes("sucre")) return <IceCream className="w-6 h-6 text-[#1062FE]" />;
    if (n.includes("eau") || n.includes("soft") || n.includes("soda")) return <GlassWater className="w-6 h-6 text-[#1062FE]" />;
    if (n.includes("plat") || n.includes("viande") || n.includes("poisson") || n.includes("tapas")) return <Utensils className="w-6 h-6 text-[#1062FE]" />;
    return <ChefHat className="w-6 h-6 text-[#1062FE]" />;
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center">
        <div className="h-8 w-8 rounded-full border-4 border-slate-800 border-t-[#1062FE] animate-spin mb-4"></div>
        <p className="text-slate-400 font-medium">Ouverture de la carte...</p>
      </div>
    );
  }

  if (error || !menuData || menuData.length === 0) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center p-6 text-center">
        <h1 className="text-2xl font-bold text-white mb-2">Oups !</h1>
        <p className="text-slate-400">{error || "Cette carte est vide pour le moment."}</p>
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100 pb-24 selection:bg-[#1062FE]/30 font-sans">
      {/* Header (Hero) inspiré du PDF Le Nox */}
      <div className="relative pt-16 pb-12 px-6 overflow-hidden text-center space-y-4">
        <div className="absolute inset-0 bg-gradient-to-b from-[#1062FE]/10 to-transparent pointer-events-none" />
        
        <ScrollReveal>
          <p className="text-xs font-semibold tracking-[0.25em] uppercase text-slate-400">
            {restaurant?.address ? restaurant.address.split(' · ').pop() : "MÂCON · SAÔNE ET LOIRE"}
          </p>
        </ScrollReveal>
        
        <ScrollReveal delay={100}>
          <h1 className="text-5xl sm:text-6xl font-black tracking-wider text-white uppercase font-sans">
            {restaurant?.name || "LE NOX"}
          </h1>
        </ScrollReveal>

        <ScrollReveal delay={150}>
          <p className="text-xs font-medium uppercase tracking-[0.15em] text-slate-400">
            Pub · Lounge · Bar
          </p>
        </ScrollReveal>

        <ScrollReveal delay={200}>
          <div className="inline-block mt-4 px-8 py-2 bg-[#B8955B] text-slate-950 font-extrabold text-sm uppercase tracking-[0.2em] rounded-sm shadow-lg shadow-yellow-950/20">
            {menuTitle || "CARTE DES BOISSONS"}
          </div>
        </ScrollReveal>
      </div>

      {/* Menu Categories */}
      <div className="max-w-2xl mx-auto px-4 sm:px-6 space-y-20">
        {menuData.map((category: any, catIdx: number) => {
          if (!category.items || category.items.length === 0) return null;

          return (
            <div key={category.id} className="space-y-8">
              {/* En-tête de catégorie avec Icône */}
              <ScrollReveal delay={150}>
                <div className="flex items-center gap-4 bg-slate-900/50 p-4 rounded-[1.5rem] border border-slate-800/50">
                  <div className="h-12 w-12 rounded-full bg-blue-500/10 flex items-center justify-center shrink-0 border border-blue-500/20">
                    {getCategoryIcon(category.name)}
                  </div>
                  <h2 className="text-3xl font-extrabold text-white">{category.name}</h2>
                </div>
              </ScrollReveal>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5 px-2">
                {category.items.map((item: any, itemIdx: number) => (
                  <ScrollReveal key={item.id} delay={150 + itemIdx * 50}>
                    <div className="group relative p-6 rounded-3xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition-all hover:shadow-[0_8px_30px_rgb(0,0,0,0.5)]">
                      <div className="flex justify-between items-start gap-4 mb-3">
                        <h3 className="font-bold text-lg text-slate-50">{item.name}</h3>
                      </div>
                      
                      {item.description && (
                        <p className="text-sm text-slate-400 leading-relaxed mb-6">
                          {item.description}
                        </p>
                      )}

                      <div className="space-y-3 mt-auto pt-4 border-t border-slate-800/50">
                        {item.item_variants?.map((variant: any) => (
                          <div key={variant.id} className="flex justify-between items-center text-sm">
                            <span className="text-slate-400 font-medium">
                              {variant.label !== "Standard" ? variant.label : "Prix"}
                            </span>
                            <span className="font-bold text-[#1062FE] text-base">
                              {variant.price.toFixed(2)} €
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </ScrollReveal>
                ))}
              </div>
            </div>
          );
        })}
      </div>
      
      {/* Footer inspiré du PDF Le Nox */}
      <div className="mt-24 py-12 border-t border-slate-900 text-center space-y-4 px-6 max-w-md mx-auto">
        <p className="text-xs text-slate-500 font-medium">
          Tous les prix sont indiqués TTC · Service compris
        </p>
        <p className="text-xs text-slate-500 italic max-w-xs mx-auto">
          L'abus d'alcool est dangereux pour la santé — À consommer avec modération
        </p>
        <p className="text-xs font-bold text-[#1062FE] tracking-wide">
          {restaurant?.name || "Le Nox"} · {restaurant?.address || "24 Rue des Essards · Mâcon (71000)"}
        </p>
        <p className="text-[10px] font-semibold tracking-wider uppercase text-slate-700 pt-4">
          Menu propulsé par <span className="text-[#1062FE]">RestoQR</span>
        </p>
      </div>
    </main>
  );
}
