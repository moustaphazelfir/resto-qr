import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Phone } from "lucide-react";
import { carteFontClasses } from "@/lib/carte-fonts";
import { chargerVitrine, lienTelephone, telephoneAffiche } from "@/lib/vitrine";
import { REVEILLON } from "@/lib/evenement";
import { LogoNox } from "@/components/vitrine/Logo";
import "../vitrine.css";

export const revalidate = 60;

export const metadata: Metadata = {
  title: `Billetterie — ${REVEILLON.titre}, ${REVEILLON.theme}`,
  description: REVEILLON.accroche,
};

/**
 * Provisoire : l'achat en ligne (paiement, billet QR par email) arrive à
 * l'étape « billetterie ». En attendant, réservation par téléphone.
 */
export default async function Billetterie() {
  const v = await chargerVitrine();
  const { date } = REVEILLON;

  return (
    <div className={`vt vt-heros flex min-h-screen flex-col ${carteFontClasses}`}>
      <nav className="mx-auto flex h-20 w-full max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link href="/" className="text-2xl" aria-label={`${v.nom}, accueil`}>
          <LogoNox nom={v.nom} />
        </Link>
        <Link href="/#reveillon" className="vt-nav-lien inline-flex items-center gap-2">
          <ArrowLeft className="size-4" aria-hidden="true" /> Retour
        </Link>
      </nav>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-5 pb-24 text-center">
        <p className="text-sm font-medium text-[var(--or)]">
          {date.jourSemaine} {date.jour} {date.mois} {date.annee}
        </p>
        <h1 className="vt-display vt-or vt-titre-evenement mt-4 font-semibold">{REVEILLON.titre}</h1>
        <p className="vt-display mt-3 text-2xl italic">{REVEILLON.theme}</p>

        <p className="mt-10 text-[1.0625rem] font-light leading-relaxed text-[var(--fumee)]">
          La vente des billets en ligne ouvre très prochainement sur cette page. En attendant, réservez votre place
          ou votre table VIP par téléphone.
        </p>
        <a href={lienTelephone(v.telephone)} className="vt-bouton vt-bouton--or mt-8">
          <Phone className="size-4" aria-hidden="true" /> Appeler le {telephoneAffiche(v.telephone)}
        </a>
      </main>
    </div>
  );
}
