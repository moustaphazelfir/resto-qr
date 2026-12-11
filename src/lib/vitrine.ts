import { cache } from "react";
import { supabase } from "@/lib/supabase";
import { CARTE_SELECT, type RawCategory } from "@/lib/carte";

/**
 * Données de la page d'accueil publique (vitrine du NOX).
 *
 * Tout vient de la base — Paramètres et carte publiée dans l'admin — pour
 * que la vitrine dise exactement la même chose que l'intérieur du projet.
 * Les valeurs ci-dessous ne servent que de secours si la base est muette.
 */
const SECOURS = {
  nom: "NOX",
  signature: "Bar lounge · Tapas · Braséro · Brunch",
  adresse: "24 Rue des Essards, 71000 Mâcon",
  telephone: "06 79 71 34 46",
};

export interface CategorieVitrine {
  id: string;
  nom: string;
  nbArticles: number;
}

export interface Vitrine {
  nom: string;
  signature: string;
  adresse: string;
  telephone: string;
  /** Établissement de la carte publiée (null si la base est muette). */
  restaurantId: string | null;
  /** Carte publiée accessible par un QR code actif, ou null. */
  carte: {
    menuId: string;
    url: string;
    titre: string;
    categories: CategorieVitrine[];
    nbArticles: number;
  } | null;
}

interface RawCat {
  id: string;
  name: string;
  sort_order: number | null;
  items: { id: string }[] | null;
}

export const chargerVitrine = cache(async (): Promise<Vitrine> => {
  const vitrine: Vitrine = { ...SECOURS, restaurantId: null, carte: null };

  try {
    // RLS : le public ne voit que les QR actifs pointant vers une carte en ligne.
    // Le plus ancien est celui qui est imprimé sur les tables.
    const { data: qr } = await supabase
      .from("qr_codes")
      .select("short_code, menu_id, restaurant_id")
      .eq("active", true)
      .not("short_code", "is", null)
      .order("created_at", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (!qr?.short_code) return vitrine;

    const [restoRes, menuRes, catsRes] = await Promise.all([
      supabase.from("restaurants").select("name, address, phone, theme_config").eq("id", qr.restaurant_id).maybeSingle(),
      supabase.from("menus").select("title").eq("id", qr.menu_id).maybeSingle(),
      supabase.from("categories").select("id, name, sort_order, items (id)").eq("menu_id", qr.menu_id),
    ]);

    const resto = restoRes.data;
    if (resto) vitrine.restaurantId = qr.restaurant_id as string;
    const tagline = (resto?.theme_config as { tagline?: unknown } | null)?.tagline;
    vitrine.nom = resto?.name?.trim() || SECOURS.nom;
    vitrine.adresse = resto?.address?.trim() || SECOURS.adresse;
    vitrine.telephone = resto?.phone?.trim() || SECOURS.telephone;
    vitrine.signature = typeof tagline === "string" && tagline.trim() ? tagline.trim() : SECOURS.signature;

    const categories = ((catsRes.data ?? []) as RawCat[])
      .sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0))
      .map((c) => ({ id: c.id, nom: c.name, nbArticles: c.items?.length ?? 0 }))
      .filter((c) => c.nbArticles > 0);

    if (menuRes.data && categories.length > 0) {
      vitrine.carte = {
        menuId: qr.menu_id as string,
        url: `/m/${qr.short_code}`,
        titre: menuRes.data.title as string,
        categories,
        nbArticles: categories.reduce((n, c) => n + c.nbArticles, 0),
      };
    }
  } catch {
    // Réseau ou base indisponible : la vitrine reste affichable avec le secours.
  }

  return vitrine;
});

/** Carte complète (catégories, articles, contenances) de la carte publiée. */
export const chargerCarteBrute = cache(async (menuId: string): Promise<RawCategory[]> => {
  try {
    const { data } = await supabase.from("categories").select(CARTE_SELECT).eq("menu_id", menuId);
    return (data ?? []) as RawCategory[];
  } catch {
    return [];
  }
});

/** Chiffres nationaux d'un numéro français : « +33 6 79… », « 33679… », « 06 79… » → « 0679… ». */
function chiffresNationaux(numero: string): string | null {
  const d = numero.replace(/\D/g, "");
  if (d.length === 10 && d.startsWith("0")) return d;
  if (d.length === 11 && d.startsWith("33")) return `0${d.slice(2)}`;
  if (d.length === 13 && d.startsWith("0033")) return `0${d.slice(4)}`;
  return null;
}

/** Numéro saisi par un client → « +33612345678 » (France) ou « +44… » (international), sinon null. */
export function normaliserTelephone(numero: string): string | null {
  const n = chiffresNationaux(numero);
  if (n && /^0[1-9]/.test(n)) return `+33${n.slice(1)}`;
  const brut = numero.trim();
  const d = brut.replace(/\D/g, "");
  if ((brut.startsWith("+") || brut.startsWith("00")) && d.length >= 9 && d.length <= 15) {
    return `+${brut.startsWith("00") ? d.slice(2) : d}`;
  }
  return null;
}

/** Affichage : « 06 79 71 34 46 », quelle que soit la saisie dans l'admin. */
export function telephoneAffiche(numero: string): string {
  const n = chiffresNationaux(numero);
  return n ? n.replace(/(\d{2})(?=\d)/g, "$1 ") : numero;
}

/** Lien d'appel : « tel:+33679713446 ». */
export function lienTelephone(numero: string): string {
  const n = chiffresNationaux(numero);
  return `tel:${n ? `+33${n.slice(1)}` : numero.replace(/[^\d+]/g, "")}`;
}

/** Découpe « 24 Rue des Essards, 71000 Mâcon » (virgule facultative). */
export function decouperAdresse(adresse: string): { rue: string; ville: string | null; codeVille: string | null } {
  const m = adresse.match(/^(.*?)[,\s]+(\d{5})\s+(.+)$/);
  if (!m) return { rue: adresse, ville: null, codeVille: null };
  const ville = accentuerVille(m[3].trim());
  return { rue: m[1].trim(), ville, codeVille: `${m[2]} ${ville}` };
}

/** Rétablit l'accent des villes souvent saisies sans (« Macon » → « Mâcon »). */
const VILLES_ACCENTUEES: Record<string, string> = { macon: "Mâcon" };
function accentuerVille(ville: string): string {
  return VILLES_ACCENTUEES[ville.toLowerCase()] ?? ville;
}

export function lienItineraire(adresse: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(adresse)}`;
}
