import type { RawCategory } from "@/lib/carte";

/**
 * Listes de boissons du formulaire de réservation, construites à partir de la
 * carte publiée : elles suivent l'admin automatiquement. Aucun prix n'y figure.
 */
export interface GroupeBoissons {
  categorie: string;
  choix: string[];
}

/** « CHAMPAGNES » → « Champagnes » ; les noms déjà en casse mixte restent intacts. */
function joli(texte: string): string {
  const t = texte.replace(/\s+/g, " ").trim();
  if (t.length <= 3 || t !== t.toUpperCase()) return t;
  return t.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, sep: string, l: string) => sep + l.toUpperCase());
}

/** Libellé de contenance (« 75 cl », « Bouteille », « 4 cl verre », « Standard »)… */
const estMesure = (label: string) =>
  label.trim() === "" || /\d+([,.]\d+)?\s*(cl|l)\b/i.test(label) || /^(standard|bouteille|verre|flûte)\b/i.test(label.trim());

/** …dont celles qui désignent une bouteille entière. */
const estBouteille = (label: string) => /bouteille|\b(70|75)\s*cl\b|\b1([,.]5)?\s*l\b|magnum/i.test(label);

const CATEGORIES_BOUTEILLES = /champagne|crémant|pétillant|vin|vodka|rhum|whisk|gin|tequila|cognac|liqueur|digestif/i;
const SPIRITUEUX = /vodka|rhum|whisk|gin|tequila|cognac/i;
const PAS_UNE_BOISSON = /repas|plat|tapas|accompagnement|dessert|brunch|snack/i;

function ajouter(groupes: Map<string, Set<string>>, categorie: string, nom: string) {
  if (!groupes.has(categorie)) groupes.set(categorie, new Set());
  groupes.get(categorie)!.add(nom);
}

function enGroupes(groupes: Map<string, Set<string>>): GroupeBoissons[] {
  return [...groupes].map(([categorie, choix]) => ({ categorie, choix: [...choix] })).filter((g) => g.choix.length > 0);
}

const parOrdre = (a: { sort_order: number | null }, b: { sort_order: number | null }) =>
  (a.sort_order ?? 0) - (b.sort_order ?? 0);

/** Bouteilles proposées avec une Table VIP (exclusions de l'affiche appliquées). */
export function bouteillesVip(raw: RawCategory[], exclusions: readonly RegExp[]): GroupeBoissons[] {
  const groupes = new Map<string, Set<string>>();
  for (const cat of [...raw].sort(parOrdre)) {
    if (!CATEGORIES_BOUTEILLES.test(cat.name)) continue;
    for (const item of [...(cat.items ?? [])].sort(parOrdre)) {
      if (item.is_available === false) continue;
      for (const v of [...(item.item_variants ?? [])].sort(parOrdre)) {
        const label = (v.label ?? "").trim();
        let nom: string | null = null;
        if (estBouteille(label)) nom = item.name;
        else if (!estMesure(label)) nom = label; // ex. « Chivas Regal 12 ans », « Bombay Sapphire »
        else if (/^standard$/i.test(label) && SPIRITUEUX.test(cat.name)) nom = item.name; // ex. « Hennessy »
        if (!nom) continue;
        const complet = `${item.name} ${nom}`;
        if (exclusions.some((re) => re.test(nom!) || re.test(complet))) continue;
        ajouter(groupes, joli(cat.name), joli(nom));
      }
    }
  }
  return enGroupes(groupes);
}

/** Toutes les boissons de la carte (sans les plats), pour une préférence facultative. */
export function toutesBoissons(raw: RawCategory[]): GroupeBoissons[] {
  const groupes = new Map<string, Set<string>>();
  for (const cat of [...raw].sort(parOrdre)) {
    if (PAS_UNE_BOISSON.test(cat.name)) continue;
    for (const item of [...(cat.items ?? [])].sort(parOrdre)) {
      if (item.is_available === false) continue;
      const variantes = (item.item_variants ?? []).map((v) => (v.label ?? "").trim());
      const nommees = variantes.filter((l) => !estMesure(l));
      if (nommees.length > 0) nommees.forEach((l) => ajouter(groupes, joli(cat.name), joli(l)));
      else ajouter(groupes, joli(cat.name), joli(item.name));
    }
  }
  return enGroupes(groupes);
}
