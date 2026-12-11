"use client";

import { useSyncExternalStore } from "react";

/** Horloge à la minute, partagée et sans écart d'hydratation (null côté serveur). */
function abonner(rappel: () => void) {
  const id = window.setInterval(rappel, 15_000);
  return () => window.clearInterval(id);
}
const minuteCourante = () => Math.floor(Date.now() / 60_000);
const surServeur = () => null;

export function Decompte({ cible, className }: { cible: string; className?: string }) {
  const minute = useSyncExternalStore(abonner, minuteCourante, surServeur);
  if (minute === null) return <p className={className}>&nbsp;</p>;

  const reste = Math.floor(Date.parse(cible) / 60_000) - minute;
  if (reste <= 0) {
    return <p className={className}>Bonne année&nbsp;!</p>;
  }

  const jours = Math.floor(reste / 1440);
  const heures = Math.floor((reste % 1440) / 60);
  const minutes = reste % 60;
  const deux = (n: number) => String(n).padStart(2, "0");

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
