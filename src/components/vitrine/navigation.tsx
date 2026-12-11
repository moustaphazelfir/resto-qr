"use client";

import { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";

/**
 * Boutons « Retour » qui se comportent comme le bouton retour du téléphone.
 *
 * Un simple lien vers l'accueil AJOUTE une page à l'historique : ensuite, le
 * bouton retour du téléphone ramène sur la page qu'on vient de quitter, et le
 * client tourne en rond. Ici, on mémorise la page d'où l'on vient : si c'est
 * celle visée par le lien, on revient réellement en arrière (avec la position
 * de défilement d'origine) ; sinon (arrivée directe par un lien partagé), le
 * lien s'ouvre normalement.
 */

let courante: string | null = null;
let precedente: string | null = null;
let remplacement = false;

/** À monter une fois dans le layout racine : suit les changements de page. */
export function SuiviNavigation() {
  const chemin = usePathname();
  useEffect(() => {
    if (chemin === courante) return;
    // Après un router.replace, la page remplacée disparaît de l'historique :
    // la page « précédente » reste celle d'avant.
    if (!remplacement) precedente = courante;
    remplacement = false;
    courante = chemin;
  }, [chemin]);
  return null;
}

/** Remplace la page courante dans l'historique (elle ne sera plus accessible par « retour »). */
export function useRemplacerPage() {
  const router = useRouter();
  return (url: string) => {
    remplacement = true;
    router.replace(url);
  };
}

export function LienRetour({ href, className, children }: { href: string; className?: string; children: React.ReactNode }) {
  const router = useRouter();
  const cible = href.split(/[?#]/)[0] || "/";
  return (
    <Link
      href={href}
      className={className}
      onClick={(e) => {
        const nouvelOnglet = e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0;
        if (nouvelOnglet || precedente !== cible) return;
        e.preventDefault();
        router.back();
      }}
    >
      {children}
    </Link>
  );
}
