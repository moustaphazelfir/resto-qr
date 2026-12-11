import type { Categorie } from "@/app/m/[shortCode]/types";

/** Forme renvoyée par Supabase : categories → items → item_variants. */
export interface RawVariant {
  id: string;
  label: string | null;
  price: number | string;
  sort_order: number | null;
}
export interface RawItem {
  id: string;
  name: string;
  description: string | null;
  is_available: boolean | null;
  sort_order: number | null;
  item_variants?: RawVariant[] | null;
}
export interface RawCategory {
  id: string;
  name: string;
  sort_order: number | null;
  items?: RawItem[] | null;
}

const parOrdre = (a: { sort_order: number | null }, b: { sort_order: number | null }) =>
  (a.sort_order ?? 0) - (b.sort_order ?? 0);

/** Convertit les données brutes en modèle d'affichage de la carte publique. */
export function toCarteCategories(raw: RawCategory[], { keepEmpty = false } = {}): Categorie[] {
  return [...raw]
    .sort(parOrdre)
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
    .filter((cat) => keepEmpty || cat.items.length > 0);
}

export const CARTE_SELECT =
  "id, name, sort_order, items (id, name, description, is_available, sort_order, item_variants (id, label, price, sort_order))";
