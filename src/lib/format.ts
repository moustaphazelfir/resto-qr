const euros = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });

/** 3.5 → « 3,50 € » (espace insécable, format français). */
export const prixFr = (n: number) => euros.format(Number.isFinite(n) ? n : 0);

/** Accepte « 3,5 », « 3.50 », « 3 € » ; renvoie null si ce n'est pas un prix valide. */
export function parsePrix(input: string): number | null {
  const cleaned = input.replace(/\s|€/g, "").replace(",", ".");
  if (cleaned === "") return null;
  const n = Number(cleaned);
  if (!Number.isFinite(n) || n < 0 || n > 100000) return null;
  return Math.round(n * 100) / 100;
}

export const dateFr = (iso: string) =>
  new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

const eurosRonds = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });

/** Prix d'affiche : 25 → « 25 € », 12.5 → « 12,50 € ». */
export const prixAffiche = (n: number) => (Number.isInteger(n) ? eurosRonds.format(n) : prixFr(n));
