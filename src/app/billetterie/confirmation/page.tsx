import type { Metadata } from "next";
import { REVEILLON } from "@/lib/evenement";
import { stripe, traiterSessionPayee } from "@/lib/stripe";
import { chargerVitrine, lienTelephone, normaliserTelephone, telephoneAffiche } from "@/lib/vitrine";
import { Confirmation, type RetourPaiement } from "@/components/vitrine/Confirmation";

export const metadata: Metadata = {
  title: `Réservation — ${REVEILLON.titre}`,
  robots: { index: false },
};

/**
 * Confirmation d'une réservation. Retours depuis Stripe :
 *  - ?session_id=cs_…   paiement terminé : la session est relue CHEZ Stripe
 *    (jamais crue sur parole) et enregistrée si le webhook n'est pas encore passé ;
 *  - ?paiement=annule   le client a quitté la page de paiement.
 */
export default async function PageConfirmation({
  searchParams,
}: {
  searchParams: Promise<{ [cle: string]: string | string[] | undefined }>;
}) {
  const { session_id: sessionId, paiement } = await searchParams;
  const v = await chargerVitrine();
  const smsNox = normaliserTelephone(process.env.RESERVATION_SMS_TO || v.telephone) ?? v.telephone;

  let retour: RetourPaiement | null = null;
  if (paiement === "annule") retour = { etat: "annule" };
  if (typeof sessionId === "string" && /^cs_[A-Za-z0-9_]+$/.test(sessionId)) {
    const s = stripe();
    try {
      const resultat = s ? await traiterSessionPayee(await s.checkout.sessions.retrieve(sessionId)) : { etat: "inconnu" as const };
      retour =
        resultat.etat === "paye"
          ? { etat: "paye", reference: resultat.reference, montant: resultat.montant }
          : { etat: "en_attente" };
    } catch (e) {
      console.error("[paiement] retour Stripe illisible", sessionId, e);
      retour = { etat: "en_attente" };
    }
  }

  return (
    <Confirmation
      evenement={`${REVEILLON.titre}, ${REVEILLON.theme}`}
      telephoneNox={{ affiche: telephoneAffiche(v.telephone), lien: lienTelephone(v.telephone) }}
      smsNox={smsNox}
      retour={retour}
    />
  );
}
