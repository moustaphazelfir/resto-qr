"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, CircleDollarSign, KeyRound, LogOut, Minus, Plus, RefreshCw, Search, UserPlus } from "lucide-react";
import type { FicheEntree, LigneEntree } from "@/lib/entree-types";
import { parsePrix, prixAffiche } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { FeedbackProvider, useFeedback } from "@/components/ui/feedback";
import { Field, Input } from "@/components/ui/field";
import { LogoNox } from "@/components/vitrine/Logo";
import { ChoixMoyen } from "@/components/admin/reservations/EncaissementDialog";

const PRIX_SUR_PLACE = 40;
const ACTUALISATION_MS = 10_000;

type Moyen = "carte" | "especes";
type Filtre = "tous" | "a_encaisser" | "pas_arrives" | "arrives";

const FILTRES: { valeur: Filtre; libelle: string }[] = [
  { valeur: "tous", libelle: "Tous" },
  { valeur: "pas_arrives", libelle: "Pas arrivés" },
  { valeur: "a_encaisser", libelle: "À encaisser" },
  { valeur: "arrives", libelle: "Arrivés" },
];

const sansAccents = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const heure = (iso: string) => new Date(iso).toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });

async function appel(url: string, corps?: unknown) {
  const res = await fetch(url, {
    method: corps === undefined ? "GET" : "POST",
    headers: corps === undefined ? undefined : { "Content-Type": "application/json" },
    body: corps === undefined ? undefined : JSON.stringify(corps),
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok, status: res.status, data };
}

export function EntreeApp({ jeton }: { jeton: string }) {
  return (
    <FeedbackProvider>
      <Entree jeton={jeton} />
    </FeedbackProvider>
  );
}

// =============================================================== connexion

function Connexion({ jeton, onConnecte }: { jeton: string; onConnecte: () => void }) {
  const [prenom, setPrenom] = useState("");
  const [pin, setPin] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);

  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault();
    setErreur(null);
    if (prenom.trim().length < 2) return setErreur("Indiquez votre prénom.");
    if (pin.length !== 6) return setErreur("Le code comporte 6 chiffres.");
    setEnvoi(true);
    const r = await appel("/api/entree/connexion", { jeton, pin, prenom });
    setEnvoi(false);
    if (!r.ok) {
      setPin("");
      return setErreur(r.data.erreur ?? "Connexion impossible.");
    }
    onConnecte();
  };

  return (
    <div className="grid min-h-dvh place-items-center bg-noir px-5 py-10">
      <form onSubmit={envoyer} className="w-full max-w-sm rounded-[1.5rem] bg-white p-7 shadow-pop" noValidate>
        <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-glacier text-primary">
            <KeyRound className="size-5" aria-hidden="true" />
          </span>
          <div>
            <h1 className="text-lg font-bold text-slate-950">Accès entrée</h1>
            <p className="text-sm text-slate-500">Réveillon 2027 · NOX</p>
          </div>
        </div>
        <div className="mt-6 space-y-4">
          <Field label="Votre prénom" htmlFor="e-prenom" hint="Il apparaît à côté de chaque encaissement.">
            <Input id="e-prenom" value={prenom} onChange={(e) => setPrenom(e.target.value)} maxLength={40} autoComplete="given-name" autoFocus />
          </Field>
          <Field label="Code à 6 chiffres" htmlFor="e-pin">
            <Input
              id="e-pin"
              value={pin}
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
              inputMode="numeric"
              autoComplete="one-time-code"
              className="text-center text-2xl font-bold tracking-[0.5em]"
              placeholder="••••••"
            />
          </Field>
          {erreur && (
            <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
              {erreur}
            </p>
          )}
          <Button type="submit" size="lg" className="w-full" loading={envoi}>
            Ouvrir la fiche
          </Button>
        </div>
      </form>
    </div>
  );
}

// ================================================================== fiche

function Entree({ jeton }: { jeton: string }) {
  const { toast, confirm } = useFeedback();
  const [fiche, setFiche] = useState<FicheEntree | null>(null);
  const [connecte, setConnecte] = useState<boolean | null>(null);
  const [recherche, setRecherche] = useState("");
  const [filtre, setFiltre] = useState<Filtre>("tous");
  const [occupe, setOccupe] = useState<string | null>(null);
  const [aEncaisser, setAEncaisser] = useState<LigneEntree | null>(null);
  const [venteSurPlace, setVenteSurPlace] = useState(false);
  const [actualisation, setActualisation] = useState(false);

  const charger = useCallback(async () => {
    const r = await appel("/api/entree/liste");
    if (r.status === 401) {
      setConnecte(false);
      return;
    }
    if (!r.ok) return;
    setConnecte(true);
    setFiche(r.data as FicheEntree);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial
    charger();
  }, [charger]);

  // Mise à jour automatique (plusieurs gardiens, paiements en ligne, admin).
  useEffect(() => {
    if (!connecte) return;
    const id = window.setInterval(() => document.visibilityState === "visible" && charger(), ACTUALISATION_MS);
    const auRetour = () => document.visibilityState === "visible" && charger();
    document.addEventListener("visibilitychange", auRetour);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", auRetour);
    };
  }, [connecte, charger]);

  const visibles = useMemo(() => {
    if (!fiche) return [];
    const mots = sansAccents(recherche.trim()).split(/\s+/).filter(Boolean);
    return fiche.lignes.filter((l) => {
      if (mots.length && !mots.every((m) => sansAccents(`${l.nom} ${l.reference}`).includes(m))) return false;
      if (filtre === "a_encaisser") return l.reste > 0;
      if (filtre === "pas_arrives") return !l.arriveLe;
      if (filtre === "arrives") return !!l.arriveLe;
      return true;
    });
  }, [fiche, recherche, filtre]);

  if (connecte === false) return <Connexion jeton={jeton} onConnecte={charger} />;
  if (!fiche) {
    return (
      <div className="grid min-h-dvh place-items-center bg-mist" role="status" aria-label="Chargement">
        <RefreshCw className="size-6 animate-spin text-primary" />
      </div>
    );
  }

  const basculerArrivee = async (l: LigneEntree) => {
    if (l.arriveLe) {
      const ok = await confirm({
        title: `Décocher l'arrivée de ${l.nom} ?`,
        description: `Arrivé à ${heure(l.arriveLe)}${l.arrivePar ? ` (${l.arrivePar})` : ""}. À faire seulement en cas d'erreur.`,
        confirmLabel: "Décocher",
      });
      if (!ok) return;
    }
    setOccupe(l.id);
    const r = await appel("/api/entree/arrivee", { id: l.id, arrive: !l.arriveLe });
    setOccupe(null);
    if (r.status === 401) return setConnecte(false);
    if (!r.ok) return toast(r.data.erreur ?? "Action impossible.", "error");
    if (!l.arriveLe && l.reste > 0) toast(`${l.nom} : reste ${prixAffiche(l.reste)} à encaisser.`, "info");
    charger();
  };

  const deconnexion = async () => {
    await appel("/api/entree/deconnexion", {});
    setFiche(null);
    setConnecte(false);
  };

  const actualiser = async () => {
    setActualisation(true);
    await charger();
    setActualisation(false);
  };

  const { totaux } = fiche;

  return (
    <div className="min-h-dvh bg-mist pb-28">
      {/* En-tête */}
      <header className="sticky top-0 z-20 bg-noir text-[#f3ede1] shadow-[0_8px_24px_-16px_rgb(0_0_0/0.8)]">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3">
          <div className="flex min-w-0 items-center gap-3">
            <LogoNox className="text-[22px]" />
            <div className="min-w-0 leading-tight">
              <p className="truncate text-sm font-bold">Entrée · Réveillon</p>
              <p className="truncate text-xs text-or/80">{fiche.prenom}</p>
            </div>
          </div>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={actualiser}
              className="grid size-10 place-items-center rounded-xl text-[#f3ede1]/80 hover:bg-white/10"
              aria-label="Actualiser"
            >
              <RefreshCw className={cn("size-[18px]", actualisation && "animate-spin")} />
            </button>
            <button
              type="button"
              onClick={deconnexion}
              className="grid size-10 place-items-center rounded-xl text-[#f3ede1]/80 hover:bg-white/10"
              aria-label="Se déconnecter"
            >
              <LogOut className="size-[18px]" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 pt-4">
        {/* Compteurs */}
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {[
            { libelle: "Arrivés", valeur: `${totaux.arrives} / ${totaux.attendus}`, aide: "personnes" },
            { libelle: "Reste à encaisser", valeur: prixAffiche(totaux.resteAEncaisser) },
            { libelle: "Carte ce soir", valeur: prixAffiche(totaux.carte) },
            { libelle: "Espèces ce soir", valeur: prixAffiche(totaux.especes), aide: totaux.surPlace ? `dont ${totaux.surPlace} entrée(s) sur place` : undefined },
          ].map((s) => (
            <div key={s.libelle} className="rounded-2xl border border-line bg-white px-4 py-3 shadow-soft">
              <p className="text-xs font-semibold text-slate-500">{s.libelle}</p>
              <p className="tabular text-xl font-extrabold text-slate-950">{s.valeur}</p>
              {s.aide && <p className="text-[11px] font-medium text-slate-500">{s.aide}</p>}
            </div>
          ))}
        </div>

        {/* Recherche + filtres */}
        <div className="sticky top-[64px] z-10 -mx-4 mt-4 bg-mist/95 px-4 pb-3 pt-1 backdrop-blur">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
            <Input
              type="search"
              value={recherche}
              onChange={(e) => setRecherche(e.target.value)}
              placeholder="Nom ou référence"
              aria-label="Rechercher un client"
              className="h-12 pl-10 text-base"
            />
          </div>
          <div className="mt-2 flex gap-2 overflow-x-auto hide-scrollbar" role="tablist" aria-label="Filtrer">
            {FILTRES.map((f) => (
              <button
                key={f.valeur}
                role="tab"
                aria-selected={filtre === f.valeur}
                onClick={() => setFiltre(f.valeur)}
                className={cn(
                  "shrink-0 rounded-full px-4 py-2 text-sm font-semibold transition-colors",
                  filtre === f.valeur ? "bg-noir text-[#f3ede1]" : "bg-white text-slate-600 ring-1 ring-inset ring-line",
                )}
              >
                {f.libelle}
              </button>
            ))}
          </div>
        </div>

        {/* Liste */}
        {visibles.length === 0 ? (
          <p className="py-16 text-center font-medium text-slate-500">
            {fiche.lignes.length === 0 ? "Aucune réservation pour l'instant." : "Personne ne correspond."}
          </p>
        ) : (
          <ul className="space-y-2">
            {visibles.map((l) => {
              const paye = l.etat === "paye";
              return (
                <li
                  key={l.id}
                  className={cn(
                    "flex items-stretch gap-3 rounded-2xl border bg-white p-3 shadow-soft",
                    paye ? "border-emerald-200" : "border-line",
                    l.arriveLe && "bg-slate-50",
                  )}
                >
                  <button
                    type="button"
                    onClick={() => basculerArrivee(l)}
                    disabled={occupe === l.id}
                    aria-pressed={!!l.arriveLe}
                    aria-label={l.arriveLe ? `${l.nom} est arrivé (décocher)` : `Marquer ${l.nom} comme arrivé`}
                    className={cn(
                      "grid w-14 shrink-0 place-items-center rounded-xl border-2 transition-colors disabled:opacity-50",
                      l.arriveLe ? "border-emerald-600 bg-emerald-600 text-white" : "border-slate-300 bg-white text-slate-300 hover:border-slate-500",
                    )}
                  >
                    <span className="grid justify-items-center gap-0.5">
                      <Check className="size-6" strokeWidth={3} aria-hidden="true" />
                      <span className="text-[10px] font-bold uppercase tracking-wide">{l.arriveLe ? heure(l.arriveLe) : "Arrivé"}</span>
                    </span>
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <p className="text-[17px] font-bold leading-tight text-slate-950">{l.nom}</p>
                      {l.aConfirmer && <span className="rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-bold text-amber-800 ring-1 ring-inset ring-amber-600/20">À confirmer</span>}
                      {l.surPlace && <span className="rounded-full bg-glacier px-2 py-0.5 text-[11px] font-bold text-primary">Sur place</span>}
                    </div>
                    <p className="mt-0.5 text-sm text-slate-600">
                      <span className="font-semibold text-slate-900">{l.personnes} pers.</span> · {l.entrees}
                    </p>
                    {l.bouteilles && <p className="text-sm text-slate-600">Bouteille : {l.bouteilles}</p>}
                    {l.note && <p className="mt-0.5 line-clamp-2 text-[13px] text-slate-500">{l.note}</p>}
                    <p className="mt-0.5 text-xs text-slate-400">
                      {l.reference}
                      {!paye && l.reglementPrevu ? ` · prévu : ${l.reglementPrevu}` : ""}
                      {l.arrivePar ? ` · arrivé (${l.arrivePar})` : ""}
                    </p>
                  </div>

                  <div className="flex shrink-0 flex-col items-end justify-between gap-2 text-right">
                    {paye ? (
                      <span className="inline-flex items-center gap-1 rounded-lg border-2 border-emerald-600 px-2 py-1 text-xs font-extrabold uppercase text-emerald-700">
                        <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                        {l.enLigne >= l.total ? "Payé en ligne" : "Payé"}
                      </span>
                    ) : (
                      <div>
                        <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Reste</p>
                        <p className="tabular text-xl font-extrabold text-slate-950">{prixAffiche(l.reste)}</p>
                        {l.encaisse > 0 && <p className="text-[11px] text-slate-500">déjà {prixAffiche(l.encaisse)}</p>}
                      </div>
                    )}
                    {!paye && (
                      <Button size="sm" variant="dark" onClick={() => setAEncaisser(l)}>
                        <CircleDollarSign className="size-4" /> Encaisser
                      </Button>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </main>

      {/* Vente à la porte */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t border-line bg-white/95 px-4 py-3 backdrop-blur">
        <div className="mx-auto max-w-5xl">
          <Button size="lg" className="w-full" onClick={() => setVenteSurPlace(true)}>
            <UserPlus className="size-5" /> Entrée sur place · {prixAffiche(PRIX_SUR_PLACE)}
          </Button>
        </div>
      </div>

      {aEncaisser && (
        <EncaisserEntree
          ligne={aEncaisser}
          onClose={() => setAEncaisser(null)}
          onDone={(message) => {
            setAEncaisser(null);
            toast(message);
            charger();
          }}
          onDeconnecte={() => setConnecte(false)}
        />
      )}
      {venteSurPlace && (
        <VenteSurPlace
          onClose={() => setVenteSurPlace(false)}
          onDone={(message) => {
            setVenteSurPlace(false);
            toast(message);
            charger();
          }}
          onDeconnecte={() => setConnecte(false)}
        />
      )}
    </div>
  );
}

// ============================================================= fenêtres

function EncaisserEntree({
  ligne: l,
  onClose,
  onDone,
  onDeconnecte,
}: {
  ligne: LigneEntree;
  onClose: () => void;
  onDone: (message: string) => void;
  onDeconnecte: () => void;
}) {
  const [montant, setMontant] = useState(String(l.reste).replace(".", ","));
  const [moyen, setMoyen] = useState<Moyen>(l.reglementPrevu === "Espèces" ? "especes" : "carte");
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const valeur = parsePrix(montant);

  const valider = async (e: React.FormEvent) => {
    e.preventDefault();
    if (valeur === null || valeur <= 0) return setErreur("Indiquez le montant reçu.");
    if (valeur > l.reste) return setErreur(`Au maximum ${prixAffiche(l.reste)}.`);
    setEnvoi(true);
    setErreur(null);
    const r = await appel("/api/entree/encaisser", { id: l.id, montant: valeur, moyen });
    setEnvoi(false);
    if (r.status === 401) return onDeconnecte();
    if (!r.ok) return setErreur(r.data.erreur ?? "Encaissement impossible.");
    onDone(`${prixAffiche(valeur)} encaissés (${moyen === "carte" ? "carte" : "espèces"}) pour ${l.nom}.`);
  };

  return (
    <Dialog
      open
      onClose={onClose}
      busy={envoi}
      title={`Encaisser — ${l.nom}`}
      description={`${l.personnes} pers. · total ${prixAffiche(l.total)}${l.encaisse > 0 ? ` · déjà payé ${prixAffiche(l.encaisse)}` : ""}`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={envoi}>
            Fermer
          </Button>
          <Button type="submit" form="form-encaisser-entree" loading={envoi}>
            Valider {valeur ? prixAffiche(valeur) : ""}
          </Button>
        </>
      }
    >
      <form id="form-encaisser-entree" onSubmit={valider} className="space-y-5" noValidate>
        <Field label="Montant reçu" htmlFor="ee-montant" hint={`Reste à payer : ${prixAffiche(l.reste)}`}>
          <div className="relative">
            <Input
              id="ee-montant"
              inputMode="decimal"
              value={montant}
              onChange={(e) => setMontant(e.target.value.replace(/[^\d,.]/g, "").slice(0, 8))}
              className="h-14 pr-9 text-2xl font-bold"
              autoComplete="off"
            />
            <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-lg font-semibold text-slate-400">€</span>
          </div>
        </Field>
        <div className="space-y-1.5">
          <p className="text-sm font-semibold text-slate-800">Payé par</p>
          <ChoixMoyen valeur={moyen} onChange={setMoyen} />
        </div>
        {erreur && (
          <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
            {erreur}
          </p>
        )}
      </form>
    </Dialog>
  );
}

function VenteSurPlace({
  onClose,
  onDone,
  onDeconnecte,
}: {
  onClose: () => void;
  onDone: (message: string) => void;
  onDeconnecte: () => void;
}) {
  const [nombre, setNombre] = useState(1);
  const [moyen, setMoyen] = useState<Moyen>("carte");
  const [nom, setNom] = useState("");
  const [erreur, setErreur] = useState<string | null>(null);
  const [envoi, setEnvoi] = useState(false);
  const total = nombre * PRIX_SUR_PLACE;

  const valider = async (e: React.FormEvent) => {
    e.preventDefault();
    setEnvoi(true);
    setErreur(null);
    const r = await appel("/api/entree/sur-place", { nombre, moyen, nom: nom.trim() || null });
    setEnvoi(false);
    if (r.status === 401) return onDeconnecte();
    if (!r.ok) return setErreur(r.data.erreur ?? "Vente impossible.");
    onDone(`${nombre} entrée${nombre > 1 ? "s" : ""} sur place : ${prixAffiche(total)} encaissés (${moyen === "carte" ? "carte" : "espèces"}).`);
  };

  return (
    <Dialog
      open
      onClose={onClose}
      busy={envoi}
      title="Entrée sur place"
      description={`${prixAffiche(PRIX_SUR_PLACE)} par personne, 1 consommation et l'apéro dînatoire inclus.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={envoi}>
            Fermer
          </Button>
          <Button type="submit" form="form-sur-place" loading={envoi}>
            Encaisser {prixAffiche(total)}
          </Button>
        </>
      }
    >
      <form id="form-sur-place" onSubmit={valider} className="space-y-5" noValidate>
        <div className="flex items-center justify-between rounded-xl bg-mist px-4 py-3">
          <p className="font-semibold text-slate-900">Personnes</p>
          <div className="flex items-center gap-2" role="group" aria-label="Nombre de personnes">
            <Button type="button" size="icon" variant="secondary" onClick={() => setNombre((n) => Math.max(1, n - 1))} disabled={nombre <= 1} aria-label="Une personne de moins">
              <Minus />
            </Button>
            <output className="tabular w-10 text-center text-2xl font-extrabold text-slate-950">{nombre}</output>
            <Button type="button" size="icon" variant="secondary" onClick={() => setNombre((n) => Math.min(20, n + 1))} disabled={nombre >= 20} aria-label="Une personne de plus">
              <Plus />
            </Button>
          </div>
        </div>
        <p className="text-center text-sm text-slate-500">
          Total : <strong className="text-lg text-slate-950">{prixAffiche(total)}</strong>
        </p>
        <div className="space-y-1.5">
          <p className="text-sm font-semibold text-slate-800">Payé par</p>
          <ChoixMoyen valeur={moyen} onChange={setMoyen} />
        </div>
        <Field label="Nom" htmlFor="sp-nom" optional>
          <Input id="sp-nom" value={nom} onChange={(e) => setNom(e.target.value)} maxLength={80} placeholder="Entrée sur place" />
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
