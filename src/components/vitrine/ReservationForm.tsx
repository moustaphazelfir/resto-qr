"use client";

import { useId, useState } from "react";
import { ArrowRight, Loader2, Minus, Plus } from "lucide-react";
import type { GroupeBoissons } from "@/lib/boissons";
import type { CodeOption, OptionReservable } from "@/lib/evenement";
import { prixAffiche } from "@/lib/format";
import { MODES_PAIEMENT, libellePaiement, partEspecesValide, type ModePaiement } from "@/lib/paiement";
import { memoriserDemande } from "@/components/vitrine/demande-envoyee";
import { useRemplacerPage } from "@/components/vitrine/navigation";

interface Props {
  options: OptionReservable[];
  bouteilles: GroupeBoissons[];
  boissons: GroupeBoissons[];
  inclus: string;
}

type Champ = "places" | "bouteilles" | "nom" | "telephone" | "email" | "paiement" | "especes";
const ORDRE_CHAMPS: Champ[] = ["places", "bouteilles", "nom", "telephone", "email", "paiement", "especes"];

/** « 0612345678 » → « 06 12 34 56 78 » (les numéros étrangers restent tels quels). */
const telephoneLisible = (t: string) => {
  const d = t.replace(/\D/g, "");
  return /^0\d{9}$/.test(d) ? d.replace(/(\d{2})(?=\d)/g, "$1 ") : t.trim();
};

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;
const telephoneValide = (t: string) => {
  const d = t.replace(/\D/g, "");
  return (t.trim().startsWith("+") ? d.length >= 9 : d.length === 10) && d.length <= 15;
};

function Quantite({
  valeur,
  max,
  onChange,
  libelle,
}: {
  valeur: number;
  max: number;
  onChange: (v: number) => void;
  libelle: string;
}) {
  return (
    <div className="vt-quantite" role="group" aria-label={libelle}>
      <button type="button" onClick={() => onChange(valeur - 1)} disabled={valeur <= 0} aria-label={`Retirer : ${libelle}`}>
        <Minus className="size-4" aria-hidden="true" />
      </button>
      <output aria-live="polite">{valeur}</output>
      <button type="button" onClick={() => onChange(valeur + 1)} disabled={valeur >= max} aria-label={`Ajouter : ${libelle}`}>
        <Plus className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}

function ListeBoissons({ groupes, vide }: { groupes: GroupeBoissons[]; vide: string }) {
  return (
    <>
      <option value="">{vide}</option>
      {groupes.map((g) => (
        <optgroup key={g.categorie} label={g.categorie}>
          {g.choix.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </optgroup>
      ))}
    </>
  );
}

export function ReservationForm({ options, bouteilles, boissons, inclus }: Props) {
  const id = useId();
  const remplacerPage = useRemplacerPage();
  const [quantites, setQuantites] = useState<Record<CodeOption, number>>({ early: 0, normal: 0, vip: 0 });
  const [choixBouteilles, setChoixBouteilles] = useState<string[]>([]);
  const [boisson, setBoisson] = useState("");
  const [nom, setNom] = useState("");
  const [telephone, setTelephone] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");
  const [paiement, setPaiement] = useState<ModePaiement | null>(null);
  const [especes, setEspeces] = useState(""); // part en espèces, euros entiers
  const [site, setSite] = useState(""); // pot de miel anti-robots
  const [tente, setTente] = useState(false);
  const [envoi, setEnvoi] = useState(false);
  const [erreurServeur, setErreurServeur] = useState<string | null>(null);

  const lignes = options.filter((o) => quantites[o.code] > 0);
  const total = lignes.reduce((n, o) => n + quantites[o.code] * o.prix, 0);
  const nbPlaces = options.filter((o) => o.unite === "place").reduce((n, o) => n + quantites[o.code], 0);
  const nbTables = quantites.vip;
  const partEspeces = paiement === "mixte" && especes ? Number(especes) : null;
  const partOk = partEspeces !== null && partEspecesValide(partEspeces, total);
  const reglement = libellePaiement(paiement, partOk ? partEspeces : null, total);

  const erreurs: Partial<Record<Champ, string>> = {};
  if (nbPlaces + nbTables === 0) erreurs.places = "Choisissez au moins une place ou une table.";
  if (choixBouteilles.slice(0, nbTables).some((b) => !b) || choixBouteilles.length < nbTables)
    erreurs.bouteilles = "Choisissez une bouteille pour chaque table.";
  if (nom.trim().length < 2) erreurs.nom = "Indiquez votre nom et prénom.";
  if (!telephoneValide(telephone)) erreurs.telephone = "Indiquez un numéro valide, par exemple 06 12 34 56 78.";
  if (!EMAIL.test(email.trim())) erreurs.email = "Indiquez une adresse email valide.";
  if (!paiement) erreurs.paiement = "Choisissez comment vous réglerez sur place.";
  if (paiement === "mixte" && !partOk)
    erreurs.especes =
      partEspeces === null
        ? "Indiquez le montant que vous réglerez en espèces."
        : `Le montant en espèces doit être inférieur au total (${prixAffiche(total)}).`;
  const montrer = (c: Champ) => (tente ? erreurs[c] : undefined);

  const changerQuantite = (code: CodeOption, v: number) => {
    setQuantites((q) => ({ ...q, [code]: v }));
    if (code === "vip") setChoixBouteilles((b) => Array.from({ length: v }, (_, i) => b[i] ?? ""));
  };

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    setTente(true);
    setErreurServeur(null);
    if (Object.keys(erreurs).length > 0) {
      const premier = ORDRE_CHAMPS.find((c) => erreurs[c]);
      document.getElementById(`${id}-${premier}`)?.focus();
      return;
    }
    setEnvoi(true);
    try {
      const res = await fetch("/api/reservations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quantites,
          bouteilles: choixBouteilles.slice(0, nbTables),
          boisson,
          nom,
          telephone,
          email,
          message,
          paiement,
          partEspeces: partOk ? partEspeces : null,
          site,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErreurServeur(data.erreur ?? "Votre demande n'a pas pu être envoyée. Réessayez ou appelez-nous.");
        setEnvoi(false);
        return;
      }
      memoriserDemande({
        reference: data.reference,
        total: data.total,
        emailClient: !!data.emailClient,
        recap: [
          ...lignes.map((o) => `${quantites[o.code]} × ${o.nom}`),
          ...choixBouteilles.slice(0, nbTables).map((b) => `Bouteille : ${b}`),
          ...(boisson ? [`Boisson : ${boisson}`] : []),
          ...(reglement ? [`Règlement : ${reglement}`] : []),
        ],
        nom: nom.trim(),
        telephone: telephoneLisible(telephone),
        email: email.trim(),
      });
      // La confirmation REMPLACE le formulaire dans l'historique : le bouton retour
      // ramène à la page d'avant, sans repasser par un formulaire vide (ni renvoi en double).
      remplacerPage("/billetterie/confirmation");
    } catch {
      setErreurServeur("Connexion impossible. Vérifiez votre réseau et réessayez.");
      setEnvoi(false);
    }
  };

  // ---------------------------------------------------------------- saisie
  return (
    <form onSubmit={envoyer} noValidate className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,22rem)] lg:gap-10">
      <div className="space-y-10">
        {/* 1. Places */}
        <fieldset>
          <legend className="vt-display text-2xl font-semibold">1. Vos places</legend>
          <p className="vt-aide mt-1">Chaque place comprend {inclus}.</p>
          <div
            id={`${id}-places`}
            tabIndex={-1}
            className="mt-5 space-y-3 outline-none"
            aria-describedby={montrer("places") ? `${id}-places-err` : undefined}
          >
            {options.map((o) => {
              const q = quantites[o.code];
              return (
                <div key={o.code} className="vt-panneau vt-option p-5" data-actif={q > 0}>
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-medium">{o.nom}</p>
                      {o.detail && <p className="vt-aide mt-0.5">{o.detail}</p>}
                      <p className="vt-display mt-1 text-lg font-semibold text-[var(--bronze)]">
                        {prixAffiche(o.prix)}
                        <span className="ml-1 font-[family-name:var(--body)] text-sm font-normal text-[var(--encre-2)]">
                          par {o.unite}
                        </span>
                      </p>
                    </div>
                    <Quantite valeur={q} max={o.max} onChange={(v) => changerQuantite(o.code, v)} libelle={o.nom} />
                  </div>

                  {o.code === "vip" && q > 0 && (
                    <div className="mt-5 space-y-3 border-t border-[var(--filet)] pt-5">
                      {Array.from({ length: q }, (_, i) => {
                        const champ = `${id}-bouteille-${i}`;
                        const manque = tente && !choixBouteilles[i];
                        return (
                          <div key={i}>
                            <label htmlFor={champ} className="vt-label">
                              Bouteille {q > 1 ? `de la table ${i + 1}` : "de votre table"}
                            </label>
                            <select
                              id={i === 0 ? `${id}-bouteilles` : champ}
                              className="vt-champ mt-1.5"
                              value={choixBouteilles[i] ?? ""}
                              aria-invalid={manque || undefined}
                              onChange={(e) =>
                                setChoixBouteilles((b) => {
                                  const n = [...b];
                                  n[i] = e.target.value;
                                  return n;
                                })
                              }
                            >
                              <ListeBoissons groupes={bouteilles} vide="Choisir une bouteille…" />
                            </select>
                          </div>
                        );
                      })}
                      {montrer("bouteilles") && <p className="vt-erreur">{erreurs.bouteilles}</p>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          {montrer("places") && (
            <p id={`${id}-places-err`} className="vt-erreur mt-2">
              {erreurs.places}
            </p>
          )}
        </fieldset>

        {/* 2. Boisson */}
        <fieldset>
          <legend className="vt-display text-2xl font-semibold">2. Une boisson en particulier ?</legend>
          <p className="vt-aide mt-1">Facultatif : dites-nous ce que vous aimeriez boire, nous le prévoirons.</p>
          <select
            id={`${id}-boisson`}
            className="vt-champ mt-4"
            value={boisson}
            onChange={(e) => setBoisson(e.target.value)}
            aria-label="Boisson souhaitée"
          >
            <ListeBoissons groupes={boissons} vide="Pas de préférence" />
          </select>
        </fieldset>

        {/* 3. Coordonnées */}
        <fieldset className="space-y-5">
          <legend className="vt-display text-2xl font-semibold">3. Vos coordonnées</legend>
          <p className="vt-aide -mt-3">Elles servent uniquement à vous recontacter pour cette réservation.</p>

          <div>
            <label htmlFor={`${id}-nom`} className="vt-label">
              Nom et prénom
            </label>
            <input
              id={`${id}-nom`}
              className="vt-champ mt-1.5"
              value={nom}
              onChange={(e) => setNom(e.target.value)}
              autoComplete="name"
              maxLength={80}
              aria-invalid={!!montrer("nom") || undefined}
            />
            {montrer("nom") && <p className="vt-erreur mt-1.5">{erreurs.nom}</p>}
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor={`${id}-telephone`} className="vt-label">
                Téléphone
              </label>
              <input
                id={`${id}-telephone`}
                type="tel"
                className="vt-champ mt-1.5"
                value={telephone}
                onChange={(e) => setTelephone(e.target.value)}
                autoComplete="tel"
                inputMode="tel"
                placeholder="06 12 34 56 78"
                maxLength={25}
                aria-invalid={!!montrer("telephone") || undefined}
              />
              {montrer("telephone") && <p className="vt-erreur mt-1.5">{erreurs.telephone}</p>}
            </div>
            <div>
              <label htmlFor={`${id}-email`} className="vt-label">
                Email
              </label>
              <input
                id={`${id}-email`}
                type="email"
                className="vt-champ mt-1.5"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                inputMode="email"
                placeholder="vous@exemple.fr"
                maxLength={120}
                aria-invalid={!!montrer("email") || undefined}
              />
              {montrer("email") && <p className="vt-erreur mt-1.5">{erreurs.email}</p>}
            </div>
          </div>

          <div>
            <label htmlFor={`${id}-message`} className="vt-label">
              Message <span className="font-normal text-[var(--encre-2)]">(facultatif)</span>
            </label>
            <textarea
              id={`${id}-message`}
              className="vt-champ mt-1.5"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              maxLength={600}
              placeholder="Anniversaire, heure d'arrivée, demande particulière…"
            />
          </div>

          {/* Invisible pour un humain ; les robots le remplissent. */}
          <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
            <label>
              Site web
              <input tabIndex={-1} autoComplete="off" value={site} onChange={(e) => setSite(e.target.value)} />
            </label>
          </div>
        </fieldset>

        {/* 4. Règlement */}
        <fieldset>
          <legend className="vt-display text-2xl font-semibold">4. Votre règlement</legend>
          <p className="vt-aide mt-1">
            Aucun paiement en ligne : vous réglez sur place, le soir même. Dites-nous comment, pour que nous préparions
            votre arrivée.
          </p>
          <div
            id={`${id}-paiement`}
            tabIndex={-1}
            className="mt-5 grid gap-3 outline-none sm:grid-cols-3"
            aria-describedby={montrer("paiement") ? `${id}-paiement-err` : undefined}
          >
            {MODES_PAIEMENT.map((m) => (
              <label key={m.code} className="vt-panneau vt-option vt-choix p-4" data-actif={paiement === m.code}>
                <input
                  type="radio"
                  name={`${id}-mode`}
                  value={m.code}
                  checked={paiement === m.code}
                  onChange={() => setPaiement(m.code)}
                />
                <span>
                  <span className="block font-medium">{m.nom}</span>
                  <span className="vt-aide block">{m.detail}</span>
                </span>
              </label>
            ))}
          </div>
          {montrer("paiement") && (
            <p id={`${id}-paiement-err`} className="vt-erreur mt-2">
              {erreurs.paiement}
            </p>
          )}

          {paiement === "mixte" && (
            <div className="vt-panneau mt-3 p-5">
              <label htmlFor={`${id}-especes`} className="vt-label">
                Montant réglé en espèces
              </label>
              <div className="vt-montant mt-1.5 max-w-[12rem]">
                <input
                  id={`${id}-especes`}
                  className="vt-champ"
                  value={especes}
                  onChange={(e) => setEspeces(e.target.value.replace(/\D/g, "").slice(0, 5))}
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="0"
                  aria-invalid={!!montrer("especes") || undefined}
                  aria-describedby={`${id}-especes-aide`}
                />
                <span aria-hidden="true">€</span>
              </div>
              {montrer("especes") ? (
                <p id={`${id}-especes-aide`} className="vt-erreur mt-1.5">
                  {erreurs.especes}
                </p>
              ) : (
                <p id={`${id}-especes-aide`} className="vt-aide mt-1.5">
                  {total === 0
                    ? "Choisissez d'abord vos places : le total s'affichera ici."
                    : partOk
                      ? `Le reste, ${prixAffiche(total - partEspeces!)}, par carte.`
                      : `Sur un total indicatif de ${prixAffiche(total)} ; le reste par carte.`}
                </p>
              )}
            </div>
          )}
        </fieldset>
      </div>

      {/* Récapitulatif */}
      <aside className="lg:sticky lg:top-6 lg:self-start">
        <div className="vt-panneau p-6">
          <p className="vt-display text-xl font-semibold">Récapitulatif</p>
          {lignes.length === 0 ? (
            <p className="vt-aide mt-3">Ajoutez des places ou une table pour commencer.</p>
          ) : (
            <ul className="mt-4 space-y-2 text-[0.9375rem]">
              {lignes.map((o) => (
                <li key={o.code} className="flex justify-between gap-3">
                  <span>
                    {quantites[o.code]} × {o.nom}
                  </span>
                  <span className="tabular-nums">{prixAffiche(quantites[o.code] * o.prix)}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-4 flex items-baseline justify-between border-t border-[var(--filet)] pt-4">
            <span className="font-medium">Total indicatif</span>
            <span className="vt-display text-2xl font-semibold tabular-nums">{prixAffiche(total)}</span>
          </div>
          {reglement && (
            <p className="mt-3 flex justify-between gap-3 text-[0.9375rem]">
              <span className="text-[var(--encre-2)]">Règlement</span>
              <span className="text-right">{reglement}</span>
            </p>
          )}
          <p className="vt-aide mt-3 leading-relaxed">
            Aucun paiement en ligne : le NOX vous recontacte pour confirmer, et vous réglez sur place le soir même.
          </p>

          {erreurServeur && (
            <p className="vt-erreur mt-4 rounded-lg bg-red-50 px-3 py-2" role="alert">
              {erreurServeur}
            </p>
          )}

          <button type="submit" className="vt-bouton vt-bouton--noir mt-5 w-full" disabled={envoi}>
            {envoi ? (
              <>
                <Loader2 className="size-4 animate-spin" aria-hidden="true" /> Envoi en cours…
              </>
            ) : (
              <>
                Envoyer ma demande <ArrowRight className="size-4" aria-hidden="true" />
              </>
            )}
          </button>
        </div>
      </aside>
    </form>
  );
}
