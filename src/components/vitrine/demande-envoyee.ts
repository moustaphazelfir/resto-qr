/**
 * Demande envoyée, gardée le temps de l'onglet (sessionStorage) pour que la
 * page de confirmation survive à un rechargement ou au bouton « avancer »,
 * sans jamais mettre les coordonnées du client dans l'adresse de la page.
 */
export const CLE_DEMANDE = "nox-demande-envoyee";

export interface DemandeEnvoyee {
  reference: string;
  total: number;
  emailClient: boolean;
  /** Le client est parti payer en ligne (Stripe). */
  enLigne?: boolean;
  /** Lignes lisibles : « 2 × Tarif normal », « Bouteille : … », « Règlement : … » */
  recap: string[];
  nom: string;
  telephone: string;
  email: string;
}

export function memoriserDemande(d: DemandeEnvoyee) {
  try {
    sessionStorage.setItem(CLE_DEMANDE, JSON.stringify(d));
  } catch {
    // Navigation privée stricte : la confirmation proposera simplement de nous appeler.
  }
}

export function lireDemande(brut: string | null): DemandeEnvoyee | null {
  if (!brut) return null;
  try {
    const d = JSON.parse(brut) as DemandeEnvoyee;
    return typeof d?.reference === "string" && Array.isArray(d.recap) ? d : null;
  } catch {
    return null;
  }
}
