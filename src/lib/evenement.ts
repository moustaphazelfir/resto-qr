/**
 * Événement mis en avant sur la vitrine — contenu repris de l'affiche officielle.
 * Provisoire : sera remplacé par la table des événements de la billetterie.
 */
export interface Tarif {
  nom: string;
  detail?: string;
  prix: number;
  /** Vendu en ligne (sinon : information seulement, ex. tarif sur place). */
  enLigne: boolean;
}

export const REVEILLON = {
  titre: "Réveillon 2027",
  theme: "Le Bal Masqué",
  dressCode: "Noir & Or",
  date: { jourSemaine: "Jeudi", jour: "31", mois: "décembre", annee: "2026" },
  accroche:
    "Pour passer le cap de la nouvelle année, le NOX vous invite à un bal masqué d'exception, dans une ambiance chic, mystérieuse et festive.",
  programme: [
    { heure: "20h00 – 22h30", titre: "Apéro dînatoire & ambiance lounge" },
    { heure: "23h00 – à l'aube", titre: "Mix : DJ Frech" },
    { heure: "Minuit", titre: "Le décompte de la nouvelle année" },
  ],
  tarifs: [
    { nom: "Prévente Early Bird", detail: "Les 50 premières places", prix: 25, enLigne: true },
    { nom: "Tarif normal", prix: 35, enLigne: true },
    { nom: "Table VIP", detail: "4 personnes + 1 bouteille au choix (hors Ruinart et Chivas 18 ans)", prix: 180, enLigne: true },
    { nom: "Sur place", prix: 40, enLigne: false },
  ] satisfies readonly Tarif[],
  inclus: "1 consommation et l'apéro dînatoire inclus",
  /** Minuit, heure de Paris : cible du compte à rebours. */
  minuit: "2027-01-01T00:00:00+01:00",
  /** Au-delà, l'événement disparaît de la vitrine. */
  retraitVitrine: "2027-01-01T08:00:00+01:00",
  lien: "/billetterie",
} as const;

export function reveillonVisible(maintenant = Date.now()): boolean {
  return maintenant < Date.parse(REVEILLON.retraitVitrine);
}
