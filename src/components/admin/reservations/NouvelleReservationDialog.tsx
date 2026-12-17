"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { OPTIONS_RESERVABLES, type CodeOption } from "@/lib/evenement";
import { parsePrix, prixAffiche } from "@/lib/format";
import { MODES_SUR_PLACE, partEspecesValide, type ModeSurPlace } from "@/lib/paiement";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { ChoixMoyen } from "@/components/admin/reservations/EncaissementDialog";

interface Props {
  restaurantId: string;
  onClose: () => void;
  /** Appelé avec la référence créée (et un avertissement si l'encaissement a échoué). */
  onDone: (reference: string, avertissement?: string) => void;
}

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;

function Compteur({ valeur, onChange, max, libelle }: { valeur: number; onChange: (v: number) => void; max: number; libelle: string }) {
  return (
    <div className="flex items-center gap-1" role="group" aria-label={libelle}>
      <Button type="button" size="icon-sm" variant="secondary" onClick={() => onChange(valeur - 1)} disabled={valeur <= 0} aria-label={`Retirer : ${libelle}`}>
        <Minus />
      </Button>
      <output className="tabular w-8 text-center text-base font-bold text-slate-950">{valeur}</output>
      <Button type="button" size="icon-sm" variant="secondary" onClick={() => onChange(valeur + 1)} disabled={valeur >= max} aria-label={`Ajouter : ${libelle}`}>
        <Plus />
      </Button>
    </div>
  );
}

/**
 * Réservation prise par l'équipe (téléphone, comptoir) : confirmée d'office,
 * avec, si le client a déjà payé, l'encaissement enregistré dans la foulée.
 */
export function NouvelleReservationDialog({ restaurantId, onClose, onDone }: Props) {
  const [nom, setNom] = useState("");
  const [telephone, setTelephone] = useState("");
  const [email, setEmail] = useState("");
  const [quantites, setQuantites] = useState<Record<CodeOption, number>>({ early: 0, normal: 0, vip: 0 });
  const [bouteilles, setBouteilles] = useState<string[]>([]);
  const [reglement, setReglement] = useState<ModeSurPlace | "">("");
  const [partEspeces, setPartEspeces] = useState("");
  const [dejaPaye, setDejaPaye] = useState("");
  const [moyen, setMoyen] = useState<"carte" | "especes">("carte");
  const [note, setNote] = useState("");
  const [tente, setTente] = useState(false);
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  const total = OPTIONS_RESERVABLES.reduce((n, o) => n + quantites[o.code] * o.prix, 0);
  const paye = dejaPaye.trim() ? parsePrix(dejaPaye) : 0;
  const part = reglement === "mixte" && partEspeces ? Number(partEspeces) : null;

  const erreurs = {
    nom: nom.trim().length < 2 ? "Indiquez le nom du client." : null,
    places: total === 0 ? "Ajoutez au moins une place ou une table." : null,
    email: email.trim() && !EMAIL.test(email.trim()) ? "Adresse email invalide." : null,
    telephone: telephone.trim() && telephone.replace(/\D/g, "").length < 6 ? "Numéro invalide." : null,
    especes: reglement === "mixte" && (part === null || !partEspecesValide(part, total)) ? `Montant en espèces inférieur au total (${prixAffiche(total)}).` : null,
    paye: paye === null ? "Montant invalide." : paye > total ? `Au maximum ${prixAffiche(total)}.` : null,
  };
  const montrer = (c: keyof typeof erreurs) => (tente ? erreurs[c] : null);

  const changerQuantite = (code: CodeOption, v: number) => {
    setQuantites((q) => ({ ...q, [code]: v }));
    if (code === "vip") setBouteilles((b) => Array.from({ length: v }, (_, i) => b[i] ?? ""));
  };

  const enregistrer = async (e: React.FormEvent) => {
    e.preventDefault();
    setTente(true);
    setErreur(null);
    if (Object.values(erreurs).some(Boolean)) return;
    setEnvoi(true);

    const { data, error } = await supabase
      .rpc("ajouter_reservation", {
        p_restaurant_id: restaurantId,
        p_nom: nom.trim(),
        p_telephone: telephone.trim() || null,
        p_email: email.trim() || null,
        p_quantites: quantites,
        p_bouteilles: bouteilles.map((b) => b.trim() || "À choisir sur place"),
        p_message: note.trim() || null,
        p_paiement: reglement || null,
        p_part_especes: reglement === "mixte" ? part : null,
      })
      .single<{ id: string; ref: string; montant: number }>();

    if (error || !data) {
      setEnvoi(false);
      setErreur(error?.code === "22023" ? error.message : "La réservation n'a pas pu être enregistrée. Réessayez.");
      return;
    }

    if (paye && paye > 0) {
      const { error: errPaiement } = await supabase.rpc("enregistrer_paiement", {
        p_reservation_id: data.id,
        p_montant: paye,
        p_moyen: moyen,
        p_note: "Saisi à la création de la réservation",
      });
      if (errPaiement) {
        setEnvoi(false);
        onDone(data.ref, `Réservation ${data.ref} créée, mais le paiement n'a pas été enregistré : faites « Encaisser » sur sa fiche.`);
        return;
      }
    }
    setEnvoi(false);
    onDone(data.ref);
  };

  return (
    <Dialog
      open
      size="lg"
      onClose={onClose}
      busy={envoi}
      title="Ajouter une réservation"
      description="Réservation prise par téléphone ou au comptoir : elle est confirmée d'office et apparaît sur la fiche d'entrée."
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={envoi}>
            Annuler
          </Button>
          <Button type="submit" form="form-nouvelle-resa" loading={envoi}>
            Enregistrer{total > 0 ? ` · ${prixAffiche(total)}` : ""}
          </Button>
        </>
      }
    >
      <form id="form-nouvelle-resa" onSubmit={enregistrer} className="space-y-6" noValidate>
        <Field label="Nom et prénom" htmlFor="nr-nom" error={montrer("nom")}>
          <Input id="nr-nom" value={nom} onChange={(e) => setNom(e.target.value)} maxLength={80} autoComplete="off" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Téléphone" htmlFor="nr-tel" optional error={montrer("telephone")}>
            <Input id="nr-tel" type="tel" inputMode="tel" value={telephone} onChange={(e) => setTelephone(e.target.value)} maxLength={25} placeholder="06 12 34 56 78" />
          </Field>
          <Field label="Email" htmlFor="nr-email" optional error={montrer("email")}>
            <Input id="nr-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} maxLength={120} />
          </Field>
        </div>

        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-slate-800">Places</legend>
          <div className="divide-y divide-line rounded-xl ring-1 ring-inset ring-line">
            {OPTIONS_RESERVABLES.map((o) => (
              <div key={o.code} className="px-4 py-3">
                <div className="flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900">{o.nom}</p>
                    <p className="text-sm text-slate-500">
                      {prixAffiche(o.prix)} par {o.unite}
                    </p>
                  </div>
                  <Compteur valeur={quantites[o.code]} max={o.code === "vip" ? 10 : 50} onChange={(v) => changerQuantite(o.code, v)} libelle={o.nom} />
                </div>
                {o.code === "vip" &&
                  bouteilles.map((b, i) => (
                    <Input
                      key={i}
                      className="mt-2"
                      value={b}
                      onChange={(e) => setBouteilles((l) => l.map((x, j) => (j === i ? e.target.value : x)))}
                      maxLength={120}
                      placeholder={`Bouteille ${bouteilles.length > 1 ? `table ${i + 1}` : "de la table"} (vide : à choisir sur place)`}
                      aria-label={`Bouteille table ${i + 1}`}
                    />
                  ))}
              </div>
            ))}
          </div>
          {montrer("places") && <p className="mt-1.5 text-[13px] font-medium text-red-600">{erreurs.places}</p>}
        </fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Règlement prévu" htmlFor="nr-reglement" optional>
            <Select id="nr-reglement" value={reglement} onChange={(e) => setReglement(e.target.value as ModeSurPlace | "")}>
              <option value="">Non précisé</option>
              {MODES_SUR_PLACE.map((m) => (
                <option key={m.code} value={m.code}>
                  {m.nom}
                </option>
              ))}
            </Select>
          </Field>
          {reglement === "mixte" && (
            <Field label="Dont en espèces (€)" htmlFor="nr-especes" error={montrer("especes")}>
              <Input id="nr-especes" inputMode="numeric" value={partEspeces} onChange={(e) => setPartEspeces(e.target.value.replace(/\D/g, "").slice(0, 5))} />
            </Field>
          )}
        </div>

        <fieldset className="rounded-xl bg-mist p-4">
          <legend className="sr-only">Déjà payé</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Déjà payé (€)" htmlFor="nr-paye" optional error={montrer("paye")} hint="Si le client a déjà réglé, en tout ou en partie.">
              <Input id="nr-paye" inputMode="decimal" value={dejaPaye} onChange={(e) => setDejaPaye(e.target.value.replace(/[^\d,.]/g, "").slice(0, 8))} placeholder="0" />
            </Field>
            {paye !== null && paye > 0 && (
              <div className="space-y-1.5">
                <p className="text-sm font-semibold text-slate-800">Payé par</p>
                <ChoixMoyen valeur={moyen} onChange={setMoyen} />
              </div>
            )}
          </div>
          {total > 0 && paye !== total && (
            <Button type="button" size="sm" variant="ghost" className="mt-2" onClick={() => setDejaPaye(String(total))}>
              Tout est payé ({prixAffiche(total)})
            </Button>
          )}
        </fieldset>

        <Field label="Note" htmlFor="nr-note" optional>
          <Textarea id="nr-note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={600} placeholder="Heure d'arrivée, anniversaire, demande particulière…" />
        </Field>

        {erreur && (
          <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
            {erreur}
          </p>
        )}
      </form>
    </Dialog>
  );
}
