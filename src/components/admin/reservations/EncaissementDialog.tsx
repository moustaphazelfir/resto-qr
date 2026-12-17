"use client";

import { useState } from "react";
import { Banknote, CreditCard } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { parsePrix, prixAffiche } from "@/lib/format";
import { bilan, type Reservation } from "@/lib/reservations";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input } from "@/components/ui/field";

type Moyen = "carte" | "especes";

export const MOYENS_COMPTOIR: { code: Moyen; nom: string; icone: typeof CreditCard }[] = [
  { code: "carte", nom: "Carte (TPE)", icone: CreditCard },
  { code: "especes", nom: "Espèces", icone: Banknote },
];

/** Choix Carte / Espèces en deux gros boutons (utilisable au téléphone, le soir même). */
export function ChoixMoyen({ valeur, onChange }: { valeur: Moyen; onChange: (m: Moyen) => void }) {
  return (
    <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Moyen de paiement">
      {MOYENS_COMPTOIR.map((m) => (
        <button
          key={m.code}
          type="button"
          role="radio"
          aria-checked={valeur === m.code}
          onClick={() => onChange(m.code)}
          className={cn(
            "flex h-11 items-center justify-center gap-2 rounded-xl text-sm font-semibold ring-1 ring-inset transition-colors",
            valeur === m.code ? "bg-noir text-[#f3ede1] ring-noir" : "bg-white text-slate-700 ring-line hover:bg-slate-50",
          )}
        >
          <m.icone className="size-4" aria-hidden="true" /> {m.nom}
        </button>
      ))}
    </div>
  );
}

/** Moyen proposé d'office selon le règlement annoncé par le client. */
export const moyenParDefaut = (r: Pick<Reservation, "paiement">): Moyen => (r.paiement === "especes" ? "especes" : "carte");

interface Props {
  reservation: Reservation;
  onClose: () => void;
  onDone: () => void;
}

/** Enregistrer une somme reçue au comptoir (carte au TPE ou espèces). */
export function EncaissementDialog({ reservation: r, onClose, onDone }: Props) {
  const { encaisse, reste } = bilan(r);
  const [montant, setMontant] = useState(String(reste).replace(".", ","));
  const [moyen, setMoyen] = useState<Moyen>(moyenParDefaut(r));
  const [note, setNote] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  const valeur = parsePrix(montant);
  const erreurMontant =
    valeur === null || valeur <= 0 ? "Indiquez un montant." : valeur > reste ? `Au maximum ${prixAffiche(reste)} (reste à encaisser).` : null;

  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (erreurMontant) {
      setErreur(erreurMontant);
      return;
    }
    setEnvoi(true);
    setErreur(null);
    const { error } = await supabase.rpc("enregistrer_paiement", {
      p_reservation_id: r.id,
      p_montant: valeur,
      p_moyen: moyen,
      p_note: note.trim() || null,
    });
    setEnvoi(false);
    if (error) {
      setErreur(error.code === "22023" ? error.message : "Le paiement n'a pas pu être enregistré. Réessayez.");
      return;
    }
    onDone();
  };

  return (
    <Dialog
      open
      onClose={onClose}
      busy={envoi}
      title={`Encaisser — ${r.nom}`}
      description={`${r.reference} · total ${prixAffiche(Number(r.total_indicatif))}${encaisse > 0 ? ` · déjà réglé ${prixAffiche(encaisse)}` : ""}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={envoi}>
            Fermer
          </Button>
          <Button type="submit" form="form-encaissement" loading={envoi}>
            Enregistrer {valeur && !erreurMontant ? prixAffiche(valeur) : ""}
          </Button>
        </>
      }
    >
      <form id="form-encaissement" onSubmit={enregistrer} className="space-y-5" noValidate>
        <Field
          label="Montant reçu"
          htmlFor="enc-montant"
          error={erreur && erreur === erreurMontant ? erreur : null}
          hint={valeur === reste ? "Tout le reste : la réservation sera marquée payée." : `Reste à encaisser : ${prixAffiche(reste)}`}
        >
          <div className="relative">
            <Input
              id="enc-montant"
              inputMode="decimal"
              value={montant}
              onChange={(e) => setMontant(e.target.value.replace(/[^\d,.]/g, "").slice(0, 8))}
              className="pr-9 text-lg"
              autoComplete="off"
            />
            <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 font-semibold text-slate-400">€</span>
          </div>
        </Field>
        <div className="space-y-1.5">
          <p className="text-sm font-semibold text-slate-800">Payé par</p>
          <ChoixMoyen valeur={moyen} onChange={setMoyen} />
        </div>
        <Field label="Note" htmlFor="enc-note" optional>
          <Input
            id="enc-note"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={200}
            placeholder="Ex. ticket TPE n°…, payé par un ami…"
          />
        </Field>
        {erreur && erreur !== erreurMontant && (
          <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
            {erreur}
          </p>
        )}
      </form>
    </Dialog>
  );
}
