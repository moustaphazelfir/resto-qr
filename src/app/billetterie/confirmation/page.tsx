import type { Metadata } from "next";
import { REVEILLON } from "@/lib/evenement";
import { chargerVitrine, lienTelephone, normaliserTelephone, telephoneAffiche } from "@/lib/vitrine";
import { Confirmation } from "@/components/vitrine/Confirmation";

export const revalidate = 60;

export const metadata: Metadata = {
  title: `Demande envoyée — ${REVEILLON.titre}`,
  robots: { index: false },
};

export default async function PageConfirmation() {
  const v = await chargerVitrine();
  const smsNox = normaliserTelephone(process.env.RESERVATION_SMS_TO || v.telephone) ?? v.telephone;

  return (
    <Confirmation
      evenement={`${REVEILLON.titre}, ${REVEILLON.theme}`}
      telephoneNox={{ affiche: telephoneAffiche(v.telephone), lien: lienTelephone(v.telephone) }}
      smsNox={smsNox}
    />
  );
}
