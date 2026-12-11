import { prixAffiche } from "@/lib/format";

/**
 * Mode de règlement annoncé par le client pour le soir de l'événement.
 * Aucun paiement en ligne : c'est une indication pour le NOX (caisse, TPE).
 * Les codes sont aussi contrôlés par la base (migration 00009).
 */
export const MODES_PAIEMENT = [
  { code: "carte", nom: "Carte bancaire", detail: "Tout par carte" },
  { code: "especes", nom: "Espèces", detail: "Tout en espèces" },
  { code: "mixte", nom: "Carte et espèces", detail: "Une partie de chaque" },
] as const;

export type ModePaiement = (typeof MODES_PAIEMENT)[number]["code"];

export const estModePaiement = (v: unknown): v is ModePaiement => MODES_PAIEMENT.some((m) => m.code === v);

export const nomPaiement = (mode: ModePaiement) => MODES_PAIEMENT.find((m) => m.code === mode)!.nom;

/** « Carte bancaire », ou pour un règlement partagé « 100 € en espèces + 150 € par carte ». */
export function libellePaiement(mode: ModePaiement | null, partEspeces: number | null, total: number): string | null {
  if (!mode) return null;
  if (mode === "mixte" && partEspeces != null) {
    return `${prixAffiche(partEspeces)} en espèces + ${prixAffiche(total - partEspeces)} par carte`;
  }
  return nomPaiement(mode);
}

/** Part en espèces valide pour un règlement partagé : euros entiers, strictement entre 0 et le total. */
export const partEspecesValide = (part: number, total: number) => Number.isInteger(part) && part > 0 && part < total;
