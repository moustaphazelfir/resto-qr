import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { CARTE_SELECT, toCarteCategories, type RawCategory } from "@/lib/carte";
import { CarteBrowser } from "./CarteBrowser";
import type { Restaurant } from "./types";

// La carte doit refléter les changements de l'admin sans redéploiement.
export const revalidate = 60;

type PageProps = { params: Promise<{ shortCode: string }> };

/** Mémoïsé par requête : generateMetadata et la page partagent le même chargement. */
const chargerCarte = cache(async (shortCode: string) => {
  if (!/^[A-Z0-9]{4,16}$/i.test(shortCode)) return null;

  const { data: qr } = await supabase
    .from("qr_codes")
    .select("menu_id, restaurant_id")
    .eq("short_code", shortCode.toUpperCase())
    .eq("active", true)
    .maybeSingle();

  if (!qr?.menu_id) return null;

  const [menuRes, restoRes, catsRes] = await Promise.all([
    supabase.from("menus").select("title, status").eq("id", qr.menu_id).maybeSingle(),
    supabase.from("restaurants").select("name, address, phone, theme_config").eq("id", qr.restaurant_id).maybeSingle(),
    supabase.from("categories").select(CARTE_SELECT).eq("menu_id", qr.menu_id),
  ]);

  // Une carte dépubliée ne doit plus être servie par son QR code.
  if (!menuRes.data || menuRes.data.status !== "published") return null;

  const resto = restoRes.data;
  const restaurant: Restaurant = {
    name: resto?.name ?? null,
    address: resto?.address ?? null,
    phone: resto?.phone ?? null,
    tagline: (resto?.theme_config as { tagline?: string } | null)?.tagline ?? null,
  };

  return {
    titreCarte: menuRes.data.title as string,
    restaurant,
    categories: toCarteCategories((catsRes.data ?? []) as RawCategory[]),
  };
});

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { shortCode } = await params;
  const carte = await chargerCarte(shortCode);
  if (!carte) return { title: "Carte introuvable" };

  const nom = carte.restaurant.name ?? "Notre établissement";
  return {
    title: `${nom} — ${carte.titreCarte}`,
    description: `Consultez ${carte.titreCarte.toLowerCase()} de ${nom}.`,
  };
}

export default async function PageCartePublique({ params }: PageProps) {
  const { shortCode } = await params;
  const carte = await chargerCarte(shortCode);

  if (!carte) notFound();

  return <CarteBrowser titreCarte={carte.titreCarte} restaurant={carte.restaurant} categories={carte.categories} />;
}
