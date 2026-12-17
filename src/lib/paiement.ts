import { prixAffiche } from "@/lib/format";

/**
 * Mode de règlement d'une réservation.
 *  - « en_ligne » : payé par carte sur le site (Stripe Checkout), confirmé d'office.
 *  - les autres : réglé sur place le soir même (indication pour la caisse, le TPE).
 * Les codes sont aussi contrôlés par la base (migrations 00009 et 00010).
 */
export const MODES_PAIEMENT = [
  { code: "en_ligne", nom: "Payé en ligne", detail: "Carte bancaire, maintenant" },
  { code: "carte", nom: "Carte bancaire", detail: "Tout par carte" },
  { code: "especes", nom: "Espèces", detail: "Tout en espèces" },
  { code: "mixte", nom: "Carte et espèces", detail: "Une partie de chaque" },
] as const;

export type ModePaiement = (typeof MODES_PAIEMENT)[number]["code"];

/** Règlements le soir même, sur place. */
export const MODES_SUR_PLACE = MODES_PAIEMENT.filter((m) => m.code !== "en_ligne");
export type ModeSurPlace = Exclude<ModePaiement, "en_ligne">;

export const estModePaiement = (v: unknown): v is ModePaiement => MODES_PAIEMENT.some((m) => m.code === v);

export const nomPaiement = (mode: ModePaiement) => MODES_PAIEMENT.find((m) => m.code === mode)!.nom;

/** « Carte bancaire », ou pour un règlement partagé « 100 € en espèces + 150 € par carte ». */
export function libellePaiement(mode: ModePaiement | null, partEspeces: number | null, total: number): string | null {
  if (!mode) return null;
  if (mode === "en_ligne") return "Carte bancaire, en ligne";
  if (mode === "mixte" && partEspeces != null) {
    return `${prixAffiche(partEspeces)} en espèces + ${prixAffiche(total - partEspeces)} par carte`;
  }
  return nomPaiement(mode);
}

/** Part en espèces valide pour un règlement partagé : euros entiers, strictement entre 0 et le total. */
export const partEspecesValide = (part: number, total: number) => Number.isInteger(part) && part > 0 && part < total;

// ------------------------------------------------------------ encaissements

/** Moyen d'un encaissement enregistré (journal reservation_paiements). */
export type MoyenEncaissement = "stripe" | "carte" | "especes";

export const NOM_MOYEN: Record<MoyenEncaissement, string> = {
  stripe: "En ligne (Stripe)",
  carte: "Carte (TPE)",
  especes: "Espèces",
};

export interface Encaissement {
  id: string;
  montant: number;
  moyen: MoyenEncaissement;
  note: string | null;
  enregistre_par_nom: string | null;
  annule_le: string | null;
  annule_par_nom: string | null;
  /** Encaissé à l'entrée par un gardien. */
  via_entree?: boolean;
  created_at: string;
}

export type EtatEncaissement = "paye" | "partiel" | "attente_en_ligne" | "a_encaisser";

/** Somme reçue, reste dû et état d'une réservation (saisies annulées exclues). */
export function bilanEncaissement(total: number, paiements: Encaissement[], mode: ModePaiement | null) {
  const valides = paiements.filter((p) => !p.annule_le);
  const encaisse = valides.reduce((n, p) => n + Number(p.montant), 0);
  const enLigne = valides.filter((p) => p.moyen === "stripe").reduce((n, p) => n + Number(p.montant), 0);
  const reste = Math.max(0, Math.round((total - encaisse) * 100) / 100);
  const etat: EtatEncaissement =
    reste === 0 ? "paye" : encaisse > 0 ? "partiel" : mode === "en_ligne" ? "attente_en_ligne" : "a_encaisser";
  return { encaisse, enLigne, reste, etat };
}

export const LIBELLE_ETAT: Record<EtatEncaissement, string> = {
  paye: "Payé",
  partiel: "Paiement partiel",
  attente_en_ligne: "Paiement en ligne non finalisé",
  a_encaisser: "À encaisser",
};
