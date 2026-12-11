"use client";

import { useMemo, useSyncExternalStore } from "react";
import Link from "next/link";
import { Check, MessageSquareText, Phone } from "lucide-react";
import { prixAffiche } from "@/lib/format";
import { CLE_DEMANDE, lireDemande } from "@/components/vitrine/demande-envoyee";
import { LienRetour } from "@/components/vitrine/navigation";

interface Props {
  evenement: string;
  telephoneNox: { affiche: string; lien: string };
  /** Numéro qui reçoit le SMS que le client peut envoyer après sa demande. */
  smsNox: string;
}

const abonner = (rappel: () => void) => {
  window.addEventListener("storage", rappel);
  return () => window.removeEventListener("storage", rappel);
};
const lireStockage = () => {
  try {
    return sessionStorage.getItem(CLE_DEMANDE);
  } catch {
    return null;
  }
};

export function Confirmation({ evenement, telephoneNox, smsNox }: Props) {
  // undefined côté serveur (rien à afficher tant que le navigateur n'a pas lu sa demande)
  const brut = useSyncExternalStore(abonner, lireStockage, () => undefined);
  const demande = useMemo(() => (brut === undefined ? undefined : lireDemande(brut)), [brut]);

  if (demande === undefined) return <div className="vt-panneau mx-auto min-h-[28rem] max-w-xl" aria-busy="true" />;

  if (demande === null) {
    return (
      <div className="vt-panneau mx-auto max-w-xl p-7 text-center sm:p-10">
        <h2 className="vt-display text-3xl font-semibold">Aucune demande en cours</h2>
        <p className="mt-3 text-[var(--encre-2)]">
          Vous avez déjà envoyé une demande ? Le NOX vous recontacte. Pour toute question, appelez-nous.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <Link href="/billetterie" className="vt-bouton vt-bouton--noir">
            Faire une demande
          </Link>
          <a href={telephoneNox.lien} className="vt-bouton vt-bouton--contour">
            <Phone className="size-4" aria-hidden="true" /> {telephoneNox.affiche}
          </a>
        </div>
      </div>
    );
  }

  const sms = `Bonjour, c'est ${demande.nom}. Je viens d'envoyer une demande de réservation pour le ${evenement} (réf. ${demande.reference}) : ${demande.recap.join(", ")}. Mon numéro : ${demande.telephone}.`;

  return (
    <div className="vt-panneau mx-auto max-w-xl p-7 text-center sm:p-10" role="status">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-[var(--or-clair)] text-[var(--noir)]">
        <Check className="size-7" aria-hidden="true" />
      </span>
      <h2 className="vt-display mt-6 text-3xl font-semibold">Demande envoyée</h2>
      <p className="mt-3 text-[var(--encre-2)]">
        Référence <strong className="text-[var(--encre)]">{demande.reference}</strong>
      </p>

      <ul className="mx-auto mt-6 max-w-sm space-y-1.5 text-left text-[0.9375rem]">
        {demande.recap.map((l) => (
          <li key={l} className="flex gap-2">
            <span className="text-[var(--or)]" aria-hidden="true">•</span> {l}
          </li>
        ))}
        <li className="flex justify-between border-t border-[var(--filet)] pt-2 font-medium">
          <span>Total indicatif</span> <span>{prixAffiche(demande.total)}</span>
        </li>
      </ul>

      <p className="mt-6 text-[0.9375rem] leading-relaxed text-[var(--encre-2)]">
        Votre réservation n&apos;est pas encore confirmée : le NOX vous recontacte au{" "}
        <strong className="text-[var(--encre)]">{demande.telephone}</strong> pour la confirmer. Le règlement se fait sur
        place, le soir même.
        {demande.emailClient ? ` Un récapitulatif vous a été envoyé à ${demande.email}.` : " Notez bien votre référence."}
      </p>

      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <a href={`sms:${smsNox}?&body=${encodeURIComponent(sms)}`} className="vt-bouton vt-bouton--or">
          <MessageSquareText className="size-4" aria-hidden="true" /> Prévenir aussi par SMS
        </a>
        <a href={telephoneNox.lien} className="vt-bouton vt-bouton--contour">
          <Phone className="size-4" aria-hidden="true" /> {telephoneNox.affiche}
        </a>
      </div>
      <LienRetour href="/" className="vt-nav-lien mt-6 inline-block">
        Retour à l&apos;accueil
      </LienRetour>
    </div>
  );
}
