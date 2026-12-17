/**
 * Événement mis en avant sur la vitrine — contenu repris de l'affiche officielle.
 *
 * Les prix et quantités maximales des options réservables sont AUSSI vérifiés
 * côté base (fonction creer_reservation, migration 00008) : les modifier ici
 * impose de les modifier là-bas.
 */
export type CodeOption = "early" | "normal" | "vip";

export interface Tarif {
  nom: string;
  detail?: string;
  prix: number;
  /** Réservable en ligne : code de l'option ; sinon information seulement (ex. sur place). */
  code?: CodeOption;
  /** Quantité maximale par demande. */
  max?: number;
  /** « place » ou « table » : sert aux libellés du formulaire. */
  unite?: "place" | "table";
}

export interface OptionReservable extends Tarif {
  code: CodeOption;
  max: number;
  unite: "place" | "table";
}

const TARIFS: readonly Tarif[] = [
  { code: "early", nom: "Prévente Early Bird", detail: "Les 50 premières places", prix: 25, max: 10, unite: "place" },
  { code: "normal", nom: "Tarif normal", prix: 35, max: 10, unite: "place" },
  {
    code: "vip",
    nom: "Table VIP",
    detail: "4 personnes + 1 bouteille au choix (hors Ruinart et Chivas 18 ans)",
    prix: 180,
    max: 3,
    unite: "table",
  },
  { nom: "Sur place", prix: 40 },
];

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
  tarifs: TARIFS,
  /** Affiche officielle (public/img). Remplacer le fichier garde la mise en page si le format reste portrait. */
  affiche: {
    src: "/img/affiche-reveillon-2027.jpg",
    largeur: 1088,
    hauteur: 1446,
    alt: "Affiche officielle du Réveillon 2027 au NOX : Le Bal Masqué, Noir & Or, jeudi 31 décembre 2026",
  },
  inclus: "1 consommation et l'apéro dînatoire inclus",
  /** Bouteilles exclues de la Table VIP. */
  exclusionsVip: [/ruinart/i, /chivas.*18/i],
  /** Minuit, heure de Paris : cible du compte à rebours. */
  minuit: "2027-01-01T00:00:00+01:00",
  /** Au-delà, l'événement disparaît de la vitrine. */
  retraitVitrine: "2027-01-01T08:00:00+01:00",
  lien: "/billetterie",
} as const;

export const OPTIONS_RESERVABLES = TARIFS.filter((t): t is OptionReservable => t.code !== undefined);

export function reveillonVisible(maintenant = Date.now()): boolean {
  return maintenant < Date.parse(REVEILLON.retraitVitrine);
}
