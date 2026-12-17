"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

/**
 * Horloges partagées, sans écart d'hydratation : null côté serveur, l'heure
 * réelle une fois dans le navigateur.
 */
function horloge(periodeMs: number) {
  const abonner = (rappel: () => void) => {
    const id = window.setInterval(rappel, periodeMs);
    return () => window.clearInterval(id);
  };
  return abonner;
}
const abonnerMinute = horloge(15_000);
const abonnerSeconde = horloge(1_000);
const minuteCourante = () => Math.floor(Date.now() / 60_000);
const secondeCourante = () => Math.floor(Date.now() / 1_000);
const surServeur = () => null;
const deux = (n: number) => String(n).padStart(2, "0");

/** Version texte, à la minute : « Minuit dans 15 j 08 h 09 min ». */
export function Decompte({ cible, className }: { cible: string; className?: string }) {
  const minute = useSyncExternalStore(abonnerMinute, minuteCourante, surServeur);
  if (minute === null) return <p className={className}>&nbsp;</p>;

  const reste = Math.floor(Date.parse(cible) / 60_000) - minute;
  if (reste <= 0) return <p className={className}>Bonne année&nbsp;!</p>;

  const jours = Math.floor(reste / 1440);
  const heures = Math.floor((reste % 1440) / 60);
  const minutes = reste % 60;
  return (
    <p className={className}>
      Minuit dans{" "}
      <span className="vt-decompte">
        {jours > 0 && `${jours} j `}
        {deux(heures)} h {deux(minutes)} min
      </span>
    </p>
  );
}

/**
 * Compte à rebours en cases (jours, heures, minutes, secondes) jusqu'à minuit.
 * Les cases sont réservées dès le rendu serveur (« -- ») : rien ne bouge à l'affichage.
 * Lecteurs d'écran : un libellé complet, mis à jour sans être annoncé chaque seconde.
 */
export function DecompteCases({ cible, className }: { cible: string; className?: string }) {
  const seconde = useSyncExternalStore(abonnerSeconde, secondeCourante, surServeur);
  const reste = seconde === null ? null : Math.max(0, Math.floor(Date.parse(cible) / 1000) - seconde);

  if (reste === 0) {
    return (
      <p className={cn("vt-display text-3xl text-[var(--or-clair)]", className)} role="status">
        Bonne année 2027&nbsp;!
      </p>
    );
  }

  const valeurs =
    reste === null
      ? null
      : {
          jours: Math.floor(reste / 86_400),
          heures: Math.floor((reste % 86_400) / 3600),
          minutes: Math.floor((reste % 3600) / 60),
          secondes: reste % 60,
        };
  const cases = [
    { cle: "jours", libelle: "jours", valeur: valeurs?.jours },
    { cle: "heures", libelle: "heures", valeur: valeurs?.heures },
    { cle: "minutes", libelle: "min", valeur: valeurs?.minutes },
    { cle: "secondes", libelle: "sec", valeur: valeurs?.secondes },
  ] as const;

  return (
    <div
      className={cn("vt-compte", className)}
      role="timer"
      aria-live="off"
      aria-label={
        valeurs
          ? `Minuit dans ${valeurs.jours} jours, ${valeurs.heures} heures et ${valeurs.minutes} minutes`
          : "Compte à rebours jusqu'à minuit"
      }
    >
      {cases.map((c) => (
        <div key={c.cle} className="vt-compte__case" aria-hidden="true">
          <span className="vt-compte__chiffre">{c.valeur === undefined ? "--" : c.cle === "jours" ? c.valeur : deux(c.valeur)}</span>
          <span className="vt-compte__libelle">{c.libelle}</span>
        </div>
      ))}
    </div>
  );
}
