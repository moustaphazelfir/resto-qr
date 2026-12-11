"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUpRight, BookOpen, CircleSlash, QrCode, Settings, UtensilsCrossed } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { CARTE_SELECT, toCarteCategories, type RawCategory } from "@/lib/carte";
import { buttonClasses } from "@/components/ui/button";
import { PageSkeleton, StatusBadge } from "@/components/ui/page";
import { CartePreview } from "@/components/admin/CartePreview";
import type { Categorie, Restaurant } from "@/app/m/[shortCode]/types";

interface MenuSummary {
  id: string;
  title: string;
  status: string;
  updated_at: string;
  categories: { items: { is_available: boolean | null }[] }[];
}

interface DashboardData {
  restaurant: Restaurant;
  menus: MenuSummary[];
  qrCount: number;
  showcase: { title: string; categories: Categorie[] } | null;
}

function salutation() {
  const h = new Date().getHours();
  return h < 5 || h >= 18 ? "Bonsoir" : "Bonjour";
}

export default function DashboardPage() {
  const { profile, restaurantId } = useAuth();
  const [data, setData] = useState<DashboardData | null>(null);

  const load = useCallback(async () => {
    if (!restaurantId) return;
    const [restoRes, menusRes, qrRes] = await Promise.all([
      supabase.from("restaurants").select("name, address, phone, theme_config").eq("id", restaurantId).maybeSingle(),
      supabase
        .from("menus")
        .select("id, title, status, updated_at, categories(items(is_available))")
        .eq("restaurant_id", restaurantId)
        .order("updated_at", { ascending: false }),
      supabase.from("qr_codes").select("id", { count: "exact", head: true }).eq("restaurant_id", restaurantId),
    ]);

    const menus = (menusRes.data ?? []) as MenuSummary[];
    // Vitrine : la carte en ligne la plus récemment modifiée, sinon la dernière modifiée.
    const vitrine = menus.find((m) => m.status === "published") ?? menus[0];
    let showcase: DashboardData["showcase"] = null;
    if (vitrine) {
      const { data: cats } = await supabase.from("categories").select(CARTE_SELECT).eq("menu_id", vitrine.id);
      showcase = { title: vitrine.title, categories: toCarteCategories((cats ?? []) as RawCategory[]) };
    }

    const r = restoRes.data;
    setData({
      restaurant: {
        name: r?.name ?? null,
        address: r?.address ?? null,
        phone: r?.phone ?? null,
        tagline: (r?.theme_config as { tagline?: string } | null)?.tagline ?? null,
      },
      menus,
      qrCount: qrRes.count ?? 0,
      showcase,
    });
  }, [restaurantId]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial des données
    load();
  }, [load]);

  if (!data) return <PageSkeleton label="Chargement du tableau de bord" />;

  const items = data.menus.flatMap((m) => m.categories.flatMap((c) => c.items));
  const soldOut = items.filter((i) => i.is_available === false).length;
  const online = data.menus.filter((m) => m.status === "published").length;
  const firstName = (profile?.display_name ?? "").split(" ")[0];

  const stats = [
    { label: online > 1 ? "Cartes en ligne" : "Carte en ligne", value: online, total: data.menus.length, icon: BookOpen, href: "/menus" },
    { label: "Articles", value: items.length, icon: UtensilsCrossed, href: "/menus" },
    { label: "Épuisés", value: soldOut, icon: CircleSlash, href: "/menus", warn: soldOut > 0 },
    { label: "QR codes", value: data.qrCount, icon: QrCode, href: "/qrcodes" },
  ];

  return (
    <div className="grid gap-12 xl:grid-cols-[minmax(0,1fr)_300px]">
      <div className="min-w-0 space-y-10">
        <header>
          <p className="text-[15px] font-semibold text-slate-500">
            {salutation()}
            {firstName && `, ${firstName}`}
          </p>
          <h1 className="mt-1 text-[34px] font-extrabold leading-[1.1] tracking-[-0.03em] text-slate-950 sm:text-[40px]">
            {data.restaurant.name ?? "Votre établissement"}
          </h1>
          {data.restaurant.address ? (
            <p className="mt-2 text-[15px] font-medium text-slate-500">{data.restaurant.address}</p>
          ) : (
            <Link href="/settings" className="mt-2 inline-flex items-center gap-1 text-[15px] font-semibold text-primary hover:underline">
              Ajoutez votre adresse et votre téléphone
            </Link>
          )}
        </header>

        {/* Indicateurs : chaque tuile mène à l'écran où l'on agit dessus. */}
        <section aria-label="Indicateurs" className="grid grid-cols-2 gap-px overflow-hidden rounded-[1.5rem] border border-line bg-line shadow-soft lg:grid-cols-4">
          {stats.map((s) => (
            <Link key={s.label} href={s.href} className="group bg-white p-5 transition-colors hover:bg-mist">
              <span className="flex items-center justify-between">
                <s.icon className={`size-[18px] ${s.warn ? "text-amber-500" : "text-slate-400"}`} />
                <ArrowUpRight className="size-4 text-slate-300 opacity-0 transition-opacity group-hover:opacity-100" />
              </span>
              <span className="mt-5 block text-[32px] font-extrabold leading-none tracking-tight text-slate-950 tabular">
                {s.value}
                {s.total !== undefined && <span className="text-lg font-bold text-slate-300"> / {s.total}</span>}
              </span>
              <span className="mt-1.5 block text-[13px] font-semibold text-slate-500">{s.label}</span>
            </Link>
          ))}
        </section>

        <section aria-labelledby="cartes-titre">
          <div className="mb-4 flex items-end justify-between">
            <h2 id="cartes-titre" className="text-lg font-bold tracking-tight text-slate-950">
              Vos cartes
            </h2>
            <Link href="/menus" className="text-sm font-semibold text-primary hover:underline">
              Tout gérer
            </Link>
          </div>
          {data.menus.length === 0 ? (
            <div className="rounded-[1.5rem] border border-dashed border-slate-300 bg-white/60 p-8 text-center">
              <p className="font-semibold text-slate-700">Aucune carte pour l&apos;instant.</p>
              <Link href="/menus" className={buttonClasses("primary", "md", "mt-4")}>
                Créer une carte
              </Link>
            </div>
          ) : (
            <ul className="overflow-hidden rounded-[1.5rem] border border-line bg-white shadow-soft">
              {data.menus.slice(0, 5).map((m) => {
                const n = m.categories.reduce((s, c) => s + c.items.length, 0);
                return (
                  <li key={m.id} className="border-b border-line last:border-b-0">
                    <Link href={`/menus/${m.id}`} className="group flex items-center gap-4 px-5 py-4 transition-colors hover:bg-mist/70">
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-bold text-slate-950 group-hover:text-primary">{m.title}</span>
                        <span className="text-[13px] font-medium text-slate-500">
                          {n} article{n > 1 ? "s" : ""}
                        </span>
                      </span>
                      <StatusBadge status={m.status} />
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section aria-label="Raccourcis" className="grid gap-3 sm:grid-cols-2">
          <Link
            href="/qrcodes"
            className="group flex items-center gap-4 rounded-[1.5rem] border border-line bg-white p-5 shadow-soft transition-[box-shadow,border-color] hover:border-primary/30 hover:shadow-lift"
          >
            <span className="grid size-11 place-items-center rounded-2xl bg-glacier text-primary">
              <QrCode className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold text-slate-950">Imprimer un QR code</span>
              <span className="block text-[13px] font-medium text-slate-500">Seul ou sur un chevalet de table</span>
            </span>
          </Link>
          <Link
            href="/settings"
            className="group flex items-center gap-4 rounded-[1.5rem] border border-line bg-white p-5 shadow-soft transition-[box-shadow,border-color] hover:border-primary/30 hover:shadow-lift"
          >
            <span className="grid size-11 place-items-center rounded-2xl bg-slate-100 text-slate-600">
              <Settings className="size-5" />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block font-bold text-slate-950">Informations de l&apos;établissement</span>
              <span className="block text-[13px] font-medium text-slate-500">Nom, adresse, signature de la carte</span>
            </span>
          </Link>
        </section>
      </div>

      {data.showcase && (
        <aside className="hidden xl:block" aria-label="Aperçu de votre carte">
          <div className="sticky top-10">
            <p className="mb-4 text-center text-[13px] font-semibold text-slate-500">{data.showcase.title}</p>
            <CartePreview titreCarte={data.showcase.title} restaurant={data.restaurant} categories={data.showcase.categories} />
          </div>
        </aside>
      )}
    </div>
  );
}
