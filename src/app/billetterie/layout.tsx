import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { carteFontClasses } from "@/lib/carte-fonts";
import { REVEILLON } from "@/lib/evenement";
import { chargerVitrine } from "@/lib/vitrine";
import { LogoRond } from "@/components/vitrine/LogoRond";
import { LienRetour } from "@/components/vitrine/navigation";
import "../vitrine.css";

/** Cadre commun au formulaire et à la confirmation : il reste en place entre les deux. */
export default async function LayoutReservation({ children }: { children: React.ReactNode }) {
  const v = await chargerVitrine();
  const { date } = REVEILLON;

  return (
    <div className={`vt flex min-h-screen flex-col ${carteFontClasses}`}>
      <nav className="mx-auto flex h-20 w-full max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link href="/" className="text-2xl" aria-label={`${v.nom}, accueil`}>
          <LogoRond taille={48} nom={v.nom} prioritaire />
        </Link>
        <LienRetour href="/#reveillon" className="vt-nav-lien inline-flex items-center gap-2">
          <ArrowLeft className="size-4" aria-hidden="true" /> Retour
        </LienRetour>
      </nav>

      <main className="mx-auto w-full max-w-6xl flex-1 px-5 pb-24 sm:px-8">
        <header className="pb-10 pt-6 sm:pt-10">
          <p className="text-sm font-medium text-[var(--or)]">
            {date.jourSemaine} {date.jour} {date.mois} {date.annee}
          </p>
          <h1 className="vt-display vt-or vt-titre-evenement mt-3 font-semibold">{REVEILLON.titre}</h1>
          <p className="vt-display mt-3 text-2xl italic">
            {REVEILLON.theme}, en {REVEILLON.dressCode.toLowerCase()}
          </p>
        </header>

        {children}
      </main>
    </div>
  );
}
