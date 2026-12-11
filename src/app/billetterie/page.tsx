import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, Phone } from "lucide-react";
import { carteFontClasses } from "@/lib/carte-fonts";
import { bouteillesVip, toutesBoissons } from "@/lib/boissons";
import { OPTIONS_RESERVABLES, REVEILLON, reveillonVisible } from "@/lib/evenement";
import { chargerCarteBrute, chargerVitrine, lienTelephone, normaliserTelephone, telephoneAffiche } from "@/lib/vitrine";
import { LogoNox } from "@/components/vitrine/Logo";
import { ReservationForm } from "@/components/vitrine/ReservationForm";
import "../vitrine.css";

export const revalidate = 60;

export const metadata: Metadata = {
  title: `Réserver — ${REVEILLON.titre}, ${REVEILLON.theme}`,
  description: REVEILLON.accroche,
};

/**
 * Demande de réservation du Réveillon : le client choisit ses places et, pour
 * une Table VIP, sa bouteille (listes issues de la carte, sans prix). Pas de
 * paiement en ligne : le NOX reçoit la demande et rappelle le client.
 */
export default async function Reservation() {
  const v = await chargerVitrine();
  const { date } = REVEILLON;
  const carte = v.carte ? await chargerCarteBrute(v.carte.menuId) : [];
  const ouvert = reveillonVisible() && !!v.restaurantId;
  const smsNox = normaliserTelephone(process.env.RESERVATION_SMS_TO || v.telephone) ?? v.telephone;

  return (
    <div className={`vt flex min-h-screen flex-col ${carteFontClasses}`}>
      <nav className="mx-auto flex h-20 w-full max-w-6xl items-center justify-between px-5 sm:px-8">
        <Link href="/" className="text-2xl" aria-label={`${v.nom}, accueil`}>
          <LogoNox nom={v.nom} />
        </Link>
        <Link href="/#reveillon" className="vt-nav-lien inline-flex items-center gap-2">
          <ArrowLeft className="size-4" aria-hidden="true" /> Retour
        </Link>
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

        {ouvert ? (
          <ReservationForm
            options={[...OPTIONS_RESERVABLES]}
            bouteilles={bouteillesVip(carte, REVEILLON.exclusionsVip)}
            boissons={toutesBoissons(carte)}
            inclus={REVEILLON.inclus.replace(/ inclus$/, "")}
            evenement={`${REVEILLON.titre}, ${REVEILLON.theme}`}
            telephoneNox={{ affiche: telephoneAffiche(v.telephone), lien: lienTelephone(v.telephone) }}
            smsNox={smsNox}
          />
        ) : (
          <div className="vt-panneau max-w-xl p-8">
            <p className="text-[1.0625rem] leading-relaxed text-[var(--encre-2)]">
              Les réservations en ligne sont fermées. Pour toute demande, appelez-nous.
            </p>
            <a href={lienTelephone(v.telephone)} className="vt-bouton vt-bouton--noir mt-6">
              <Phone className="size-4" aria-hidden="true" /> {telephoneAffiche(v.telephone)}
            </a>
          </div>
        )}
      </main>
    </div>
  );
}
