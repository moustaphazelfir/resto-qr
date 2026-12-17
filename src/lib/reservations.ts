import { supabase } from "@/lib/supabase";
import { bilanEncaissement, libellePaiement, type EtatEncaissement, type Encaissement, type ModePaiement } from "@/lib/paiement";

/**
 * Réservations côté console (navigateur, membre connecté : RLS).
 * Partagé par la page Réservations, la fiche d'entrée imprimable et l'export Excel.
 */

export type Statut = "nouvelle" | "confirmee" | "annulee";

export interface Reservation {
  id: string;
  reference: string;
  nom: string;
  telephone: string | null;
  email: string | null;
  lignes: { code: string; nom: string; quantite: number; prix: number }[];
  bouteilles: string[];
  boisson: string | null;
  message: string | null;
  total_indicatif: number;
  paiement: ModePaiement | null;
  part_especes: number | null;
  statut: Statut;
  source: "site" | "manuel" | "sur_place";
  arrive_le: string | null;
  arrive_par: string | null;
  created_at: string;
  reservation_paiements: Encaissement[];
}

const COLONNES =
  "id, reference, nom, telephone, email, lignes, bouteilles, boisson, message, total_indicatif, paiement, part_especes, statut, source, arrive_le, arrive_par, created_at, " +
  "reservation_paiements (id, montant, moyen, note, enregistre_par_nom, annule_le, annule_par_nom, via_entree, created_at)";

/** Charge toutes les réservations de l'établissement, paiements compris. */
export async function chargerReservations(restaurantId: string) {
  const { data, error } = await supabase
    .from("reservations")
    .select(COLONNES)
    .eq("restaurant_id", restaurantId)
    .order("created_at", { ascending: false })
    .order("created_at", { referencedTable: "reservation_paiements", ascending: true });
  return { data: (data ?? []) as unknown as Reservation[], error };
}

/** Message clair si une migration manque. */
export function messageErreurChargement(error: { code?: string }) {
  if (error.code === "42P01") return "La table des réservations n'existe pas encore : exécutez la migration 00008 dans Supabase.";
  // Colonne ou table des migrations 00010 / 00011 absente.
  if (error.code === "42703" || error.code === "PGRST200" || error.code === "PGRST205")
    return "La base n'est pas à jour : exécutez les migrations 00010 puis 00011 dans Supabase.";
  return "Impossible de charger les réservations.";
}

/** « +33612345678 » → « 06 12 34 56 78 » */
export function telFr(t: string | null) {
  if (!t) return "";
  return t.startsWith("+33") ? `0${t.slice(3)}`.replace(/(\d{2})(?=\d)/g, "$1 ") : t;
}

const quantite = (r: Pick<Reservation, "lignes">, code: string) => r.lignes.filter((l) => l.code === code).reduce((n, l) => n + l.quantite, 0);

/** Nombre de personnes attendues (une Table VIP = 4 personnes). */
export const nbPersonnes = (r: Pick<Reservation, "lignes">) =>
  quantite(r, "early") + quantite(r, "normal") + quantite(r, "sur_place") + quantite(r, "vip") * 4;

/** « 2 Early Bird + 1 Normal + 1 Table VIP » */
export function entrees(r: Pick<Reservation, "lignes">): string {
  const noms: Record<string, [string, string]> = {
    early: ["Early Bird", "Early Bird"],
    normal: ["Normal", "Normal"],
    vip: ["Table VIP", "Tables VIP"],
    sur_place: ["Entrée sur place", "Entrées sur place"],
  };
  return r.lignes.map((l) => `${l.quantite} ${noms[l.code]?.[l.quantite > 1 ? 1 : 0] ?? l.nom}`).join(" + ");
}

export const bilan = (r: Reservation) => bilanEncaissement(Number(r.total_indicatif), r.reservation_paiements ?? [], r.paiement);

// ------------------------------------------------------------ fiche d'entrée

export interface LigneFiche {
  nom: string;
  reference: string;
  telephone: string;
  entrees: string;
  personnes: number;
  bouteilles: string;
  total: number;
  encaisse: number;
  enLigne: number;
  reste: number;
  etat: EtatEncaissement;
  /** « En ligne 180 € · Espèces 20 € » */
  detailEncaisse: string;
  reglementPrevu: string;
  aConfirmer: boolean;
  /** « 23:14 · Karim » si le client est arrivé. */
  arrivee: string | null;
  note: string;
}

/** « 23:14 · Karim » */
export const libelleArrivee = (r: Pick<Reservation, "arrive_le" | "arrive_par">) =>
  r.arrive_le
    ? `${new Date(r.arrive_le).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}${r.arrive_par ? ` · ${r.arrive_par}` : ""}`
    : null;

const eur = (n: number) => `${Number.isInteger(n) ? n : n.toFixed(2).replace(".", ",")} €`;
const MOYEN_COURT = { stripe: "En ligne", carte: "Carte", especes: "Espèces" } as const;

/** Lignes de la fiche (réservations non annulées), triées par nom. */
export function lignesFiche(liste: Reservation[]): LigneFiche[] {
  return liste
    .filter((r) => r.statut !== "annulee")
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr", { sensitivity: "base" }))
    .map((r) => {
      const b = bilan(r);
      const parMoyen = new Map<string, number>();
      for (const p of r.reservation_paiements ?? []) {
        if (p.annule_le) continue;
        parMoyen.set(p.moyen, (parMoyen.get(p.moyen) ?? 0) + Number(p.montant));
      }
      return {
        nom: r.nom,
        reference: r.reference,
        telephone: telFr(r.telephone),
        entrees: entrees(r),
        personnes: nbPersonnes(r),
        bouteilles: r.bouteilles.join(", "),
        total: Number(r.total_indicatif),
        encaisse: b.encaisse,
        enLigne: b.enLigne,
        reste: b.reste,
        etat: b.etat,
        detailEncaisse: [...parMoyen].map(([m, n]) => `${MOYEN_COURT[m as keyof typeof MOYEN_COURT]} ${eur(n)}`).join(" · "),
        reglementPrevu:
          r.paiement === "en_ligne" && b.reste > 0
            ? "Paiement en ligne non abouti"
            : (libellePaiement(r.paiement, r.part_especes === null ? null : Number(r.part_especes), Number(r.total_indicatif)) ?? ""),
        aConfirmer: r.statut === "nouvelle",
        arrivee: libelleArrivee(r),
        note: [r.boisson && `Boisson : ${r.boisson}`, r.message].filter(Boolean).join(" · "),
      };
    });
}

export function totauxFiche(lignes: LigneFiche[]) {
  return lignes.reduce(
    (t, l) => ({
      reservations: t.reservations + 1,
      personnes: t.personnes + l.personnes,
      total: t.total + l.total,
      encaisse: t.encaisse + l.encaisse,
      reste: t.reste + l.reste,
    }),
    { reservations: 0, personnes: 0, total: 0, encaisse: 0, reste: 0 },
  );
}
