"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { AlertCircle, Check, Clock, Loader2, Lock, MessageSquareText, Phone } from "lucide-react";
import { prixAffiche } from "@/lib/format";
import { CLE_DEMANDE, lireDemande, type DemandeEnvoyee } from "@/components/vitrine/demande-envoyee";
import { LienRetour } from "@/components/vitrine/navigation";

interface Props {
  evenement: string;
  telephoneNox: { affiche: string; lien: string };
  /** Numéro qui reçoit le SMS que le client peut envoyer après sa demande. */
  smsNox: string;
  /** Retour depuis la page de paiement Stripe (null : demande sans paiement en ligne). */
  retour: RetourPaiement | null;
}

export type RetourPaiement =
  | { etat: "paye"; reference: string; montant: number }
  | { etat: "en_attente" }
  | { etat: "annule" };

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

function Recap({ demande, libelleTotal }: { demande: DemandeEnvoyee; libelleTotal: string }) {
  return (
    <ul className="mx-auto mt-6 max-w-sm space-y-1.5 text-left text-[0.9375rem]">
      {demande.recap.map((l) => (
        <li key={l} className="flex gap-2">
          <span className="text-[var(--or)]" aria-hidden="true">•</span> {l}
        </li>
      ))}
      <li className="flex justify-between border-t border-[var(--filet)] pt-2 font-medium">
        <span>{libelleTotal}</span> <span>{prixAffiche(demande.total)}</span>
      </li>
    </ul>
  );
}

/** Retour depuis Stripe : payé, en cours de vérification, ou abandonné. */
function ApresPaiement({
  retour,
  demande,
  telephoneNox,
}: {
  retour: RetourPaiement;
  demande: DemandeEnvoyee | null;
  telephoneNox: Props["telephoneNox"];
}) {
  const [reprise, setReprise] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);

  const reprendre = async () => {
    if (!demande) return;
    setReprise(true);
    setErreur(null);
    try {
      const res = await fetch("/api/paiement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reference: demande.reference, email: demande.email }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.paiementUrl) {
        window.location.assign(data.paiementUrl);
        return;
      }
      setErreur(data.erreur ?? "La page de paiement n'a pas pu s'ouvrir. Appelez-nous.");
    } catch {
      setErreur("Connexion impossible. Vérifiez votre réseau et réessayez.");
    }
    setReprise(false);
  };

  const appeler = (
    <a href={telephoneNox.lien} className="vt-bouton vt-bouton--contour">
      <Phone className="size-4" aria-hidden="true" /> {telephoneNox.affiche}
    </a>
  );

  if (retour.etat === "paye") {
    const memeDemande = demande?.reference === retour.reference ? demande : null;
    return (
      <div className="vt-panneau mx-auto max-w-xl p-7 text-center sm:p-10" role="status">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-[var(--or-clair)] text-[var(--noir)]">
          <Check className="size-7" aria-hidden="true" />
        </span>
        <h2 className="vt-display mt-6 text-3xl font-semibold">Réservation confirmée</h2>
        <p className="mt-3 text-[var(--encre-2)]">
          Paiement de <strong className="text-[var(--encre)]">{prixAffiche(retour.montant)}</strong> reçu · Référence{" "}
          <strong className="text-[var(--encre)]">{retour.reference}</strong>
        </p>
        {memeDemande && <Recap demande={memeDemande} libelleTotal="Total payé" />}
        <p className="mt-6 text-[0.9375rem] leading-relaxed text-[var(--encre-2)]">
          Tout est réglé : le soir même, donnez simplement votre nom à l&apos;entrée.
          {memeDemande ? ` Une confirmation vous est envoyée à ${memeDemande.email}.` : " Une confirmation vous est envoyée par email."}
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">{appeler}</div>
        <LienRetour href="/" className="vt-nav-lien mt-6 inline-block">
          Retour à l&apos;accueil
        </LienRetour>
      </div>
    );
  }

  if (retour.etat === "en_attente") {
    return (
      <div className="vt-panneau mx-auto max-w-xl p-7 text-center sm:p-10" role="status">
        <span className="mx-auto grid size-14 place-items-center rounded-full bg-[var(--or-clair)] text-[var(--noir)]">
          <Clock className="size-7" aria-hidden="true" />
        </span>
        <h2 className="vt-display mt-6 text-3xl font-semibold">Paiement en cours de vérification</h2>
        {demande && (
          <p className="mt-3 text-[var(--encre-2)]">
            Référence <strong className="text-[var(--encre)]">{demande.reference}</strong>
          </p>
        )}
        <p className="mt-6 text-[0.9375rem] leading-relaxed text-[var(--encre-2)]">
          Si votre paiement a abouti, vous recevrez la confirmation par email dans quelques minutes. Sans nouvelle de
          notre part, appelez-nous : nous vérifierons ensemble.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">{appeler}</div>
      </div>
    );
  }

  // Paiement abandonné : la réservation existe mais n'est pas réglée.
  return (
    <div className="vt-panneau mx-auto max-w-xl p-7 text-center sm:p-10" role="status">
      <span className="mx-auto grid size-14 place-items-center rounded-full bg-[var(--or-clair)] text-[var(--noir)]">
        <AlertCircle className="size-7" aria-hidden="true" />
      </span>
      <h2 className="vt-display mt-6 text-3xl font-semibold">Paiement non effectué</h2>
      {demande && (
        <>
          <p className="mt-3 text-[var(--encre-2)]">
            Référence <strong className="text-[var(--encre)]">{demande.reference}</strong>
          </p>
          <Recap demande={demande} libelleTotal="Total à payer" />
        </>
      )}
      <p className="mt-6 text-[0.9375rem] leading-relaxed text-[var(--encre-2)]">
        Aucun montant n&apos;a été débité et votre réservation n&apos;est pas encore confirmée.{" "}
        {demande ? "Vous pouvez reprendre le paiement, ou nous appeler pour régler sur place." : "Appelez-nous pour la finaliser."}
      </p>
      {erreur && (
        <p className="vt-erreur mx-auto mt-4 max-w-sm rounded-lg bg-red-50 px-3 py-2" role="alert">
          {erreur}
        </p>
      )}
      <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
        {demande && (
          <button type="button" onClick={reprendre} disabled={reprise} className="vt-bouton vt-bouton--noir">
            {reprise ? <Loader2 className="size-4 animate-spin" aria-hidden="true" /> : <Lock className="size-4" aria-hidden="true" />}
            Reprendre le paiement
          </button>
        )}
        {appeler}
      </div>
    </div>
  );
}

export function Confirmation({ evenement, telephoneNox, smsNox, retour }: Props) {
  // undefined côté serveur (rien à afficher tant que le navigateur n'a pas lu sa demande)
  const brut = useSyncExternalStore(abonner, lireStockage, () => undefined);
  const demande = useMemo(() => (brut === undefined ? undefined : lireDemande(brut)), [brut]);

  if (demande === undefined) return <div className="vt-panneau mx-auto min-h-[28rem] max-w-xl" aria-busy="true" />;

  if (retour) return <ApresPaiement retour={retour} demande={demande} telephoneNox={telephoneNox} />;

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

      <Recap demande={demande} libelleTotal="Total indicatif" />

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
