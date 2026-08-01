import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { supabase } from "@/lib/supabase";
import { CarteBrowser } from "./CarteBrowser";
import type { Categorie, Restaurant } from "./types";

// La carte doit refléter les changements de l'admin sans redéploiement.
export const revalidate = 60;

type PageProps = { params: Promise<{ shortCode: string }> };

async function chargerCarte(shortCode: string) {
  const { data: qr } = await supabase
    .from("qr_codes")
    .select("menu_id, restaurant_id")
    .eq("short_code", shortCode)
    .eq("active", true)
    .maybeSingle();

  if (!qr?.menu_id) return null;

  const [menuRes, restoRes, catsRes] = await Promise.all([
    supabase.from("menus").select("title, status").eq("id", qr.menu_id).maybeSingle(),
    supabase.from("restaurants").select("name, address, phone").eq("id", qr.restaurant_id).maybeSingle(),
    supabase
      .from("categories")
      .select(
        "id, name, sort_order, items (id, name, description, is_available, sort_order, item_variants (id, label, price, sort_order))"
      )
      .eq("menu_id", qr.menu_id)
      .order("sort_order", { ascending: true }),
  ]);

  // Une carte dépubliée ne doit plus être servie par son QR code.
  if (!menuRes.data || menuRes.data.status !== "published") return null;

  const parOrdre = (a: { sort_order: number }, b: { sort_order: number }) => a.sort_order - b.sort_order;

  const categories: Categorie[] = (catsRes.data ?? [])
    .map((cat) => ({
      id: cat.id,
      name: cat.name,
      items: [...(cat.items ?? [])].sort(parOrdre).map((item) => ({
        id: item.id,
        name: item.name,
        description: item.description,
        isAvailable: item.is_available !== false,
        variants: [...(item.item_variants ?? [])]
          .sort(parOrdre)
          .map((v) => ({ id: v.id, label: (v.label ?? "").trim(), price: Number(v.price) })),
      })),
    }))
    .filter((cat) => cat.items.length > 0);

  return {
    titreCarte: menuRes.data.title as string,
    restaurant: (restoRes.data ?? { name: null, address: null, phone: null }) as Restaurant,
    categories,
  };
}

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

  return (
    <CarteBrowser
      titreCarte={carte.titreCarte}
      restaurant={carte.restaurant}
      categories={carte.categories}
    />
  );
}
