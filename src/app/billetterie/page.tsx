import type { Metadata } from "next";
import { Phone } from "lucide-react";
import { bouteillesVip, toutesBoissons } from "@/lib/boissons";
import { OPTIONS_RESERVABLES, REVEILLON, reveillonVisible } from "@/lib/evenement";
import { paiementEnLigneActif } from "@/lib/stripe";
import { supabase } from "@/lib/supabase";
import { chargerCarteBrute, chargerVitrine, lienTelephone, telephoneAffiche } from "@/lib/vitrine";
import { ReservationForm } from "@/components/vitrine/ReservationForm";

export const revalidate = 60;

export const metadata: Metadata = {
  title: `Réserver — ${REVEILLON.titre}, ${REVEILLON.theme}`,
  description: REVEILLON.accroche,
};

/**
 * Demande de réservation du Réveillon : le client choisit ses places et, pour
 * une Table VIP, sa bouteille (listes issues de la carte, sans prix), puis son
 * règlement : en ligne par carte (Stripe, si configuré) ou sur place le soir
 * même. La confirmation est sur /billetterie/confirmation.
 */
export default async function Reservation() {
  const v = await chargerVitrine();
  const carte = v.carte ? await chargerCarteBrute(v.carte.menuId) : [];
  const ouvert = reveillonVisible() && !!v.restaurantId;
  // Quota Early Bird (migration 00010) ; la base le revérifie à l'envoi.
  const { data: restantes } = v.restaurantId
    ? await supabase.rpc("places_early_restantes", { p_restaurant_id: v.restaurantId })
    : { data: null };

  if (!ouvert) {
    return (
      <div className="vt-panneau max-w-xl p-8">
        <p className="text-[1.0625rem] leading-relaxed text-[var(--encre-2)]">
          Les réservations en ligne sont fermées. Pour toute demande, appelez-nous.
        </p>
        <a href={lienTelephone(v.telephone)} className="vt-bouton vt-bouton--noir mt-6">
          <Phone className="size-4" aria-hidden="true" /> {telephoneAffiche(v.telephone)}
        </a>
      </div>
    );
  }

  return (
    <ReservationForm
      options={[...OPTIONS_RESERVABLES]}
      bouteilles={bouteillesVip(carte, REVEILLON.exclusionsVip)}
      boissons={toutesBoissons(carte)}
      inclus={REVEILLON.inclus.replace(/ inclus$/, "")}
      paiementDisponible={paiementEnLigneActif()}
      telephoneNox={{ affiche: telephoneAffiche(v.telephone), lien: lienTelephone(v.telephone) }}
      earlyRestantes={typeof restantes === "number" ? restantes : null}
    />
  );
}
