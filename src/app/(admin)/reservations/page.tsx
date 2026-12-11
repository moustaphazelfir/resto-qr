"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Check, Mail, MessageCircle, Phone, RefreshCw, Ticket, Undo2, X } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/contexts/AuthContext";
import { prixAffiche } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button, buttonClasses } from "@/components/ui/button";
import { useFeedback } from "@/components/ui/feedback";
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

export default function ReservationsPage() {
  const { restaurantId } = useAuth();
  const { toast, confirm } = useFeedback();
  const [liste, setListe] = useState<Reservation[] | null>(null);
  const [filtre, setFiltre] = useState<Statut | "toutes">("toutes");
  const [occupe, setOccupe] = useState<string | null>(null);
  const [actualisation, setActualisation] = useState(false);

  const charger = useCallback(async () => {
    if (!restaurantId) return;
    const { data, error } = await supabase
      .from("reservations")
      .select("id, reference, nom, telephone, email, lignes, bouteilles, boisson, message, total_indicatif, statut, created_at")
      .eq("restaurant_id", restaurantId)
      .order("created_at", { ascending: false });
    if (error) {
      toast(
        error.code === "42P01"
          ? "La table des réservations n'existe pas encore : exécutez la migration 00008 dans Supabase."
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

  const visibles = filtre === "toutes" ? liste : liste.filter((r) => r.statut === filtre);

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

      {visibles.length === 0 ? (
        <EmptyState
          icon={Ticket}
          title={liste.length === 0 ? "Aucune demande pour l'instant" : "Aucune demande dans cette liste"}
          description="Les demandes envoyées depuis la page Réserver du site apparaissent ici, avec les coordonnées du client."
        />
      ) : (
        <ul className="space-y-3">
          {visibles.map((r) => {
            const badge = BADGE[r.statut];
            const chiffres = r.telephone.replace(/\D/g, "");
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
