import { Fragment } from "react";
import { cn } from "@/lib/utils";

/**
 * Enseigne : capitales géométriques ; dans « NOX », le O devient l'anneau d'or
 * avec son point lumineux, comme sur le logo. Fonctionne aussi pour « Le Nox ».
 */
export function LogoNox({ className, nom = "NOX" }: { className?: string; nom?: string }) {
  const texte = nom.toUpperCase();
  const morceaux = texte.split(/(NOX)/);

  return (
    <span className={cn("logo-nox", className)} role="img" aria-label={nom}>
      {morceaux.map((m, i) =>
        m === "NOX" ? (
          <Fragment key={i}>
            <span aria-hidden="true">N</span>
            <span className="logo-nox__o" aria-hidden="true" />
            <span aria-hidden="true">X</span>
          </Fragment>
        ) : (
          m && (
            <span key={i} aria-hidden="true" className="whitespace-pre">
              {m}
            </span>
          )
        ),
      )}
    </span>
  );
}
