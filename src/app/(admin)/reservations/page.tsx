"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Mail, MessageCircle, Phone, RefreshCw, Search, SlidersHorizontal, Ticket, Undo2, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { prixAffiche } from "@/lib/format";
import { MODES_PAIEMENT, libellePaiement, type ModePaiement } from "@/lib/paiement";
import { cn } from "@/lib/utils";
import { Button, buttonClasses } from "@/components/ui/button";
import { useFeedback } from "@/components/ui/feedback";
import { Input, Select } from "@/components/ui/field";
import { EmptyState, PageHeader, PageSkeleton } from "@/components/ui/page";

type Statut = "nouvelle" | "confirmee" | "annulee";

interface Reservation {
  id: string;
  reference: string;
  nom: string;
  telephone: string;
  email: string;
  lignes: { code: string; nom: string; quantite: number; prix: number }[];
  bouteilles: string[];
  boisson: string | null;
  message: string | null;
  total_indicatif: number;
  paiement: ModePaiement | null;
  part_especes: number | null;
  statut: Statut;
  created_at: string;
}

const STATUTS: { valeur: Statut | "toutes"; libelle: string }[] = [
  { valeur: "toutes", libelle: "Toutes" },
  { valeur: "nouvelle", libelle: "À traiter" },
  { valeur: "confirmee", libelle: "Confirmées" },
  { valeur: "annulee", libelle: "Annulées" },
];

const BADGE: Record<Statut, { libelle: string; classes: string; point: string }> = {
  nouvelle: { libelle: "À traiter", classes: "bg-amber-50 text-amber-800 ring-amber-600/20", point: "bg-amber-500" },
  confirmee: { libelle: "Confirmée", classes: "bg-emerald-50 text-emerald-700 ring-emerald-600/15", point: "bg-emerald-500" },
  annulee: { libelle: "Annulée", classes: "bg-slate-100 text-slate-500 ring-slate-400/20", point: "bg-slate-400" },
};

/** « +33612345678 » → « 06 12 34 56 78 » */
function telFr(t: string) {
  return t.startsWith("+33") ? `0${t.slice(3)}`.replace(/(\d{2})(?=\d)/g, "$1 ") : t;
}

/** Objet et début de message pré-remplis pour répondre au client. */
function brouillon(r: { nom: string; reference: string }) {
  return {
    objet: `Votre réservation ${r.reference} au NOX`,
    texte: `Bonjour ${r.nom},\n\nMerci pour votre demande de réservation ${r.reference} pour le Réveillon au NOX.\n\n`,
  };
}

function lienGmail(r: { nom: string; reference: string; email: string }) {
  const { objet, texte } = brouillon(r);
  const e = encodeURIComponent;
  return `https://mail.google.com/mail/?view=cm&fs=1&to=${e(r.email)}&su=${e(objet)}&body=${e(texte)}`;
}

function lienMailto(r: { nom: string; reference: string; email: string }) {
  const { objet, texte } = brouillon(r);
  return `mailto:${r.email}?subject=${encodeURIComponent(objet)}&body=${encodeURIComponent(texte)}`;
}

const dateHeure = (iso: string) =>
  new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

// ------------------------------------------------------------------ filtres

type Tri = "recentes" | "anciennes" | "montant-desc" | "montant-asc" | "nom";

const TRIS: { valeur: Tri; libelle: string }[] = [
  { valeur: "recentes", libelle: "Plus récentes d'abord" },
  { valeur: "anciennes", libelle: "Plus anciennes d'abord" },
  { valeur: "montant-desc", libelle: "Montant décroissant" },
  { valeur: "montant-asc", libelle: "Montant croissant" },
  { valeur: "nom", libelle: "Nom (A → Z)" },
];

interface Filtres {
  recherche: string;
  du: string; // AAAA-MM-JJ, date de la demande
  au: string;
  min: string; // euros
  max: string;
  paiement: ModePaiement | "tous";
  tri: Tri;
}

const FILTRES_VIDES: Filtres = { recherche: "", du: "", au: "", min: "", max: "", paiement: "tous", tri: "recentes" };

const sansAccents = (t: string) => t.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
const deuxChiffres = (n: number) => String(n).padStart(2, "0");
/** Jour de la demande à l'heure locale, au format des champs date (AAAA-MM-JJ). */
const jourLocal = (iso: string) => {
  const d = new Date(iso);
  return `${d.getFullYear()}-${deuxChiffres(d.getMonth() + 1)}-${deuxChiffres(d.getDate())}`;
};

function correspond(r: Reservation, f: Filtres): boolean {
  const recherche = f.recherche.trim();
  if (recherche) {
    const chiffres = recherche.replace(/[\s.+-]/g, "");
    if (/^\d{2,}$/.test(chiffres)) {
      // Numéro de téléphone, saisi avec ou sans espaces (« 06 12 », « 612… »)
      if (!r.telephone.replace(/\D/g, "").includes(chiffres) && !telFr(r.telephone).replace(/\D/g, "").includes(chiffres)) return false;
    } else {
      // Nom, prénom (dans n'importe quel ordre), référence ou email, sans tenir compte des accents
      const texte = sansAccents(`${r.nom} ${r.reference} ${r.email}`);
      if (!sansAccents(recherche).split(/\s+/).every((mot) => texte.includes(mot))) return false;
    }
  }
  const jour = jourLocal(r.created_at);
  if (f.du && jour < f.du) return false;
  if (f.au && jour > f.au) return false;
  const total = Number(r.total_indicatif);
  if (f.min !== "" && total < Number(f.min)) return false;
  if (f.max !== "" && total > Number(f.max)) return false;
  if (f.paiement !== "tous" && r.paiement !== f.paiement) return false;
  return true;
}

function trier(liste: Reservation[], tri: Tri): Reservation[] {
  const t = [...liste];
  switch (tri) {
    case "anciennes":
      return t.sort((a, b) => a.created_at.localeCompare(b.created_at));
    case "montant-desc":
      return t.sort((a, b) => Number(b.total_indicatif) - Number(a.total_indicatif));
    case "montant-asc":
      return t.sort((a, b) => Number(a.total_indicatif) - Number(b.total_indicatif));
    case "nom":
      return t.sort((a, b) => a.nom.localeCompare(b.nom, "fr", { sensitivity: "base" }));
    default:
      return t.sort((a, b) => b.created_at.localeCompare(a.created_at));
  }
}

/** Champs « Montant » : euros entiers uniquement. */
const euros = (v: string) => v.replace(/\D/g, "").slice(0, 6);

export default function ReservationsPage() {
  const { restaurantId } = useAuth();
  const { toast, confirm } = useFeedback();
  const [liste, setListe] = useState<Reservation[] | null>(null);
  const [filtre, setFiltre] = useState<Statut | "toutes">("toutes");
  const [filtres, setFiltres] = useState<Filtres>(FILTRES_VIDES);
  const [panneauFiltres, setPanneauFiltres] = useState(false);
  const [occupe, setOccupe] = useState<string | null>(null);
  const [actualisation, setActualisation] = useState(false);

  const charger = useCallback(async () => {
    if (!restaurantId) return;
    const { data, error } = await supabase
      .from("reservations")
      .select("id, reference, nom, telephone, email, lignes, bouteilles, boisson, message, total_indicatif, paiement, part_especes, statut, created_at")
      .eq("restaurant_id", restaurantId)
      .order("created_at", { ascending: false });
    if (error) {
      toast(
        error.code === "42P01"
          ? "La table des réservations n'existe pas encore : exécutez la migration 00008 dans Supabase."
          : error.code === "42703"
            ? "Il manque le mode de règlement dans la base : exécutez la migration 00009 dans Supabase."
            : "Impossible de charger les réservations.",
        "error",
      );
      setListe([]);
      return;
    }
    setListe((data ?? []) as Reservation[]);
  }, [restaurantId, toast]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial des données
    charger();
  }, [charger]);

  const stats = useMemo(() => {
    const actives = (liste ?? []).filter((r) => r.statut !== "annulee");
    const somme = (rs: Reservation[], code: string) =>
      rs.reduce((n, r) => n + r.lignes.filter((l) => l.code === code).reduce((m, l) => m + l.quantite, 0), 0);
    const confirmees = actives.filter((r) => r.statut === "confirmee");
    return {
      aTraiter: actives.filter((r) => r.statut === "nouvelle").length,
      early: somme(actives, "early"),
      places: somme(confirmees, "early") + somme(confirmees, "normal") + somme(confirmees, "vip") * 4,
      tables: somme(confirmees, "vip"),
      montant: confirmees.reduce((n, r) => n + Number(r.total_indicatif), 0),
    };
  }, [liste]);

  const changerStatut = async (r: Reservation, statut: Statut) => {
    if (statut === "annulee") {
      const ok = await confirm({
        title: `Annuler la demande ${r.reference} ?`,
        description: `${r.nom} ne sera pas prévenu automatiquement : pensez à l'appeler.`,
        confirmLabel: "Annuler la demande",
        danger: true,
      });
      if (!ok) return;
    }
    setOccupe(r.id);
    const { error } = await supabase.from("reservations").update({ statut }).eq("id", r.id);
    setOccupe(null);
    if (error) {
      toast("Le statut n'a pas pu être modifié.", "error");
      return;
    }
    setListe((l) => (l ?? []).map((x) => (x.id === r.id ? { ...x, statut } : x)));
    toast(statut === "confirmee" ? `${r.reference} confirmée.` : statut === "annulee" ? `${r.reference} annulée.` : `${r.reference} remise à traiter.`);
  };

  const actualiser = async () => {
    setActualisation(true);
    await charger();
    setActualisation(false);
  };

  if (!liste) return <PageSkeleton label="Chargement des réservations" />;

  const changerFiltre = <K extends keyof Filtres>(cle: K, valeur: Filtres[K]) => setFiltres((f) => ({ ...f, [cle]: valeur }));
  const nbFiltres = [filtres.du || filtres.au, filtres.min || filtres.max, filtres.paiement !== "tous"].filter(Boolean).length;
  const filtresActifs = nbFiltres > 0 || filtres.recherche.trim() !== "";
  const effacerFiltres = () => setFiltres((f) => ({ ...FILTRES_VIDES, tri: f.tri }));

  const visibles = trier(
    liste.filter((r) => (filtre === "toutes" || r.statut === filtre) && correspond(r, filtres)),
    filtres.tri,
  );

  return (
    <div>
      <PageHeader
        title="Réservations"
        description="Demandes envoyées depuis le site pour le Réveillon. Appelez le client pour confirmer, puis changez le statut."
        actions={
          <Button variant="secondary" onClick={actualiser} loading={actualisation}>
            <RefreshCw className="size-4" /> Actualiser
          </Button>
        }
      />

      <div className="mb-8 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          { libelle: "À traiter", valeur: String(stats.aTraiter) },
          { libelle: "Early Bird demandées", valeur: `${stats.early} / 50` },
          { libelle: "Personnes confirmées", valeur: String(stats.places), aide: `dont ${stats.tables} table${stats.tables > 1 ? "s" : ""} VIP` },
          { libelle: "Montant confirmé", valeur: prixAffiche(stats.montant) },
        ].map((s) => (
          <div key={s.libelle} className="rounded-[1.25rem] border border-line bg-white p-5 shadow-soft">
            <p className="text-sm font-semibold text-slate-500">{s.libelle}</p>
            <p className="tabular mt-1 text-2xl font-extrabold tracking-tight text-slate-950">{s.valeur}</p>
            {s.aide && <p className="mt-0.5 text-xs font-medium text-slate-500">{s.aide}</p>}
          </div>
        ))}
      </div>

      {/* Recherche + filtres */}
      <div className="mb-4 flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-slate-400" aria-hidden="true" />
          <Input
            type="search"
            value={filtres.recherche}
            onChange={(e) => changerFiltre("recherche", e.target.value)}
            placeholder="Nom, prénom, référence ou téléphone"
            aria-label="Rechercher une réservation"
            className="pl-10"
          />
        </div>
        <Button
          variant="secondary"
          onClick={() => setPanneauFiltres((o) => !o)}
          aria-expanded={panneauFiltres}
          aria-controls="filtres-reservations"
          className="shrink-0"
        >
          <SlidersHorizontal className="size-4" />
          <span className="max-sm:sr-only">Filtres</span>
          {nbFiltres > 0 && (
            <span className="grid size-5 place-items-center rounded-full bg-noir text-[11px] font-bold text-[#f3ede1]">{nbFiltres}</span>
          )}
        </Button>
      </div>

      {panneauFiltres && (
        <div id="filtres-reservations" className="mb-5 rounded-[1.25rem] border border-line bg-white p-5 shadow-soft">
          <div className="grid gap-5 sm:grid-cols-2">
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold text-slate-800">Demande reçue</legend>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-500">Du</span>
                  <Input type="date" className="px-2.5 sm:px-3.5" value={filtres.du} max={filtres.au || undefined} onChange={(e) => changerFiltre("du", e.target.value)} />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-500">Au</span>
                  <Input type="date" className="px-2.5 sm:px-3.5" value={filtres.au} min={filtres.du || undefined} onChange={(e) => changerFiltre("au", e.target.value)} />
                </label>
              </div>
            </fieldset>
            <fieldset>
              <legend className="mb-1.5 text-sm font-semibold text-slate-800">Montant</legend>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-500">De (€)</span>
                  <Input inputMode="numeric" placeholder="0" value={filtres.min} onChange={(e) => changerFiltre("min", euros(e.target.value))} />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-500">À (€)</span>
                  <Input inputMode="numeric" placeholder="Sans limite" value={filtres.max} onChange={(e) => changerFiltre("max", euros(e.target.value))} />
                </label>
              </div>
            </fieldset>
            <label className="space-y-1.5">
              <span className="block text-sm font-semibold text-slate-800">Règlement prévu</span>
              <Select value={filtres.paiement} onChange={(e) => changerFiltre("paiement", e.target.value as Filtres["paiement"])}>
                <option value="tous">Tous</option>
                {MODES_PAIEMENT.map((m) => (
                  <option key={m.code} value={m.code}>
                    {m.nom}
                  </option>
                ))}
              </Select>
            </label>
            <label className="space-y-1.5">
              <span className="block text-sm font-semibold text-slate-800">Trier par</span>
              <Select value={filtres.tri} onChange={(e) => changerFiltre("tri", e.target.value as Tri)}>
                {TRIS.map((t) => (
                  <option key={t.valeur} value={t.valeur}>
                    {t.libelle}
                  </option>
                ))}
              </Select>
            </label>
          </div>
        </div>
      )}

      <div className="mb-5 flex flex-wrap gap-2" role="tablist" aria-label="Filtrer par statut">
        {STATUTS.map((s) => (
          <button
            key={s.valeur}
            role="tab"
            aria-selected={filtre === s.valeur}
            onClick={() => setFiltre(s.valeur)}
            className={cn(
              "rounded-full px-4 py-2 text-sm font-semibold transition-colors",
              filtre === s.valeur ? "bg-noir text-[#f3ede1]" : "bg-white text-slate-600 ring-1 ring-inset ring-line hover:text-slate-950",
            )}
          >
            {s.libelle}
          </button>
        ))}
      </div>

      {filtresActifs && (
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-sm font-medium text-slate-500">
          <p aria-live="polite">
            {visibles.length} demande{visibles.length > 1 ? "s" : ""} trouvée{visibles.length > 1 ? "s" : ""}
          </p>
          <Button size="sm" variant="ghost" onClick={effacerFiltres}>
            <X className="size-4" /> Effacer les filtres
          </Button>
        </div>
      )}

      {visibles.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title={
            liste.length === 0
              ? "Aucune demande pour l'instant"
              : filtresActifs
                ? "Aucune demande ne correspond"
                : "Aucune demande dans cette liste"
          }
          description={
            filtresActifs && liste.length > 0
              ? "Modifiez la recherche ou les filtres, ou effacez-les pour tout revoir."
              : "Les demandes envoyées depuis la page Réserver du site apparaissent ici, avec les coordonnées du client."
          }
          action={
            filtresActifs && liste.length > 0 ? (
              <Button variant="secondary" onClick={effacerFiltres}>
                Effacer les filtres
              </Button>
            ) : undefined
          }
        />
      ) : (
        <ul className="space-y-3">
          {visibles.map((r) => {
            const badge = BADGE[r.statut];
            const chiffres = r.telephone.replace(/\D/g, "");
            const reglement = libellePaiement(r.paiement, r.part_especes === null ? null : Number(r.part_especes), Number(r.total_indicatif));
            return (
              <li key={r.id} className={cn("rounded-[1.25rem] border border-line bg-white p-5 shadow-soft", r.statut === "annulee" && "opacity-60")}>
                <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-lg font-bold text-slate-950">{r.nom}</h2>
                      <span className={cn("inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ring-1 ring-inset", badge.classes)}>
                        <span className={cn("size-1.5 rounded-full", badge.point)} aria-hidden="true" />
                        {badge.libelle}
                      </span>
                    </div>
                    <p className="text-sm font-medium text-slate-500">
                      {r.reference} · {dateHeure(r.created_at)}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <a href={`tel:${r.telephone}`} className={buttonClasses("secondary", "sm")}>
                      <Phone className="size-4" /> {telFr(r.telephone)}
                    </a>
                    <a href={`https://wa.me/${chiffres}`} target="_blank" rel="noopener noreferrer" className={buttonClasses("secondary", "sm")}>
                      <MessageCircle className="size-4" /> WhatsApp
                    </a>
                    {/* Ordinateur : nouveau message dans Gmail (un lien mailto: ne fait rien sans
                        logiciel de messagerie installé). Téléphone : l'application de messagerie. */}
                    <a
                      href={lienGmail(r)}
                      target="_blank"
                      rel="noopener noreferrer"
                      title={r.email}
                      className={cn(buttonClasses("secondary", "sm"), "pointer-coarse:hidden")}
                    >
                      <Mail className="size-4" /> Email
                    </a>
                    <a href={lienMailto(r)} title={r.email} className={cn(buttonClasses("secondary", "sm"), "hidden pointer-coarse:inline-flex")}>
                      <Mail className="size-4" /> Email
                    </a>
                  </div>
                </div>

                <div className="mt-4 grid gap-4 border-t border-line pt-4 md:grid-cols-[minmax(0,1fr)_auto]">
                  <div className="space-y-1.5 text-[15px] text-slate-700">
                    {r.lignes.map((l) => (
                      <p key={l.code}>
                        <span className="font-bold text-slate-950">{l.quantite} ×</span> {l.nom}
                      </p>
                    ))}
                    {r.bouteilles.map((b, i) => (
                      <p key={i}>
                        <span className="font-semibold text-primary">Bouteille{r.bouteilles.length > 1 ? ` table ${i + 1}` : ""} :</span> {b}
                      </p>
                    ))}
                    {r.boisson && (
                      <p>
                        <span className="font-semibold text-primary">Boisson souhaitée :</span> {r.boisson}
                      </p>
                    )}
                    {reglement && (
                      <p>
                        <span className="font-semibold text-primary">Règlement prévu :</span> {reglement}
                      </p>
                    )}
                    {r.message && <p className="whitespace-pre-wrap rounded-xl bg-mist px-3 py-2 text-sm text-slate-600">{r.message}</p>}
                    <p className="text-sm text-slate-500">{r.email}</p>
                  </div>
                  <div className="flex flex-col items-start gap-3 md:items-end">
                    <p className="tabular text-xl font-extrabold text-slate-950">{prixAffiche(Number(r.total_indicatif))}</p>
                    <div className="flex flex-wrap gap-2">
                      {r.statut !== "confirmee" && r.statut !== "annulee" && (
                        <Button size="sm" onClick={() => changerStatut(r, "confirmee")} loading={occupe === r.id}>
                          <Check className="size-4" /> Confirmer
                        </Button>
                      )}
                      {r.statut === "nouvelle" && (
                        <Button size="sm" variant="ghost" onClick={() => changerStatut(r, "annulee")} disabled={occupe === r.id}>
                          <X className="size-4" /> Annuler
                        </Button>
                      )}
                      {r.statut !== "nouvelle" && (
                        <Button size="sm" variant="ghost" onClick={() => changerStatut(r, "nouvelle")} disabled={occupe === r.id}>
                          <Undo2 className="size-4" /> Remettre à traiter
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
