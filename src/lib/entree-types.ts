import type { EtatEncaissement } from "@/lib/paiement";

/** Ligne de la fiche du gardien (sans email ni téléphone du client). */
export interface LigneEntree {
  id: string;
  nom: string;
  reference: string;
  entrees: string;
  personnes: number;
  bouteilles: string;
  total: number;
  encaisse: number;
  enLigne: number;
  reste: number;
  etat: EtatEncaissement;
  /** « Carte bancaire », « Paiement en ligne non abouti »… */
  reglementPrevu: string;
  aConfirmer: boolean;
  surPlace: boolean;
  arriveLe: string | null;
  arrivePar: string | null;
  note: string;
}

export interface FicheEntree {
  prenom: string;
  libelle: string;
  lignes: LigneEntree[];
  totaux: {
    attendus: number;
    arrives: number;
    resteAEncaisser: number;
    /** Encaissé à l'entrée ce soir (gardiens). */
    carte: number;
    especes: number;
    surPlace: number;
  };
}
