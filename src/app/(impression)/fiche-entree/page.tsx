"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Check, FileSpreadsheet, Printer, RefreshCw } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { prixAffiche } from "@/lib/format";
import { exporterFicheExcel } from "@/lib/export-excel";
import { chargerReservations, lignesFiche, messageErreurChargement, totauxFiche, type Reservation } from "@/lib/reservations";
import { cn } from "@/lib/utils";
import { Button, buttonClasses } from "@/components/ui/button";
import { useFeedback } from "@/components/ui/feedback";
import { PageSkeleton } from "@/components/ui/page";

const TITRE = "Réveillon 2027 — Le Bal Masqué";
const SOUS_TITRE = "Jeudi 31 décembre 2026 · Fiche d'entrée";

/** Case à cocher dessinée (imprimable), cochée si déjà réglé. */
function Case({ cochee, label }: { cochee?: boolean; label?: string }) {
  return (
    <span className="inline-flex items-center gap-1 whitespace-nowrap">
      <span
        className={cn(
          "inline-grid size-[15px] shrink-0 place-items-center rounded-[3px] border-[1.5px]",
          cochee ? "border-emerald-700 bg-emerald-700 text-white" : "border-slate-500",
        )}
        aria-hidden="true"
      >
        {cochee && <Check className="size-3" strokeWidth={3.5} />}
      </span>
      {label && <span>{label}</span>}
    </span>
  );
}

/**
 * Fiche d'entrée à imprimer la veille pour l'entrée (gardien, caisse) :
 * tous les noms par ordre alphabétique, ce qui est déjà payé (paiements en
 * ligne et encaissements saisis, cochés d'office) et ce qui reste à encaisser,
 * avec des cases à remplir au stylo.
 */
export default function FicheEntree() {
  const { restaurantId } = useAuth();
  const { toast } = useFeedback();
  const [liste, setListe] = useState<Reservation[] | null>(null);
  const [chargement, setChargement] = useState(false);
  const [edition, setEdition] = useState(() => new Date());

  const charger = useCallback(async () => {
    if (!restaurantId) return;
    setChargement(true);
    const { data, error } = await chargerReservations(restaurantId);
    setChargement(false);
    if (error) {
      toast(messageErreurChargement(error), "error");
      setListe([]);
      return;
    }
    setListe(data);
    setEdition(new Date());
  }, [restaurantId, toast]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- chargement initial des données
    charger();
  }, [charger]);

  const lignes = useMemo(() => lignesFiche(liste ?? []), [liste]);
  const totaux = useMemo(() => totauxFiche(lignes), [lignes]);

  if (!liste) return <PageSkeleton label="Chargement de la fiche" />;

  return (
    <div className="min-h-screen bg-mist print:bg-white">
      <style>{`@page { size: A4 landscape; margin: 9mm; } @media print { * { -webkit-print-color-adjust: exact; print-color-adjust: exact; } }`}</style>

      {/* Barre d'outils (non imprimée) */}
      <div className="sticky top-0 z-10 border-b border-line bg-white/90 backdrop-blur print:hidden">
        <div className="mx-auto flex max-w-[1400px] flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <Link href="/reservations" className={buttonClasses("ghost")}>
            <ArrowLeft className="size-4" /> Réservations
          </Link>
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={charger} loading={chargement}>
              <RefreshCw className="size-4" /> Actualiser
            </Button>
            <Button
              variant="secondary"
              onClick={() => exporterFicheExcel(liste, `${TITRE} · ${SOUS_TITRE}`).catch(() => toast("Le fichier Excel n'a pas pu être créé.", "error"))}
              disabled={lignes.length === 0}
            >
              <FileSpreadsheet className="size-4" /> Excel
            </Button>
            <Button onClick={() => window.print()} disabled={lignes.length === 0}>
              <Printer className="size-4" /> Imprimer
            </Button>
          </div>
        </div>
      </div>

      <main className="mx-auto max-w-[1400px] p-4 sm:p-6 print:max-w-none print:p-0">
        <div className="rounded-[1.25rem] border border-line bg-white p-5 shadow-soft sm:p-8 print:rounded-none print:border-0 print:p-0 print:shadow-none">
          <header className="flex flex-wrap items-end justify-between gap-4 border-b-2 border-noir pb-3">
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.2em] text-primary">NOX · Mâcon</p>
              <h1 className="text-2xl font-extrabold tracking-tight text-slate-950 print:text-xl">{TITRE}</h1>
              <p className="text-sm font-semibold text-slate-600">{SOUS_TITRE}</p>
            </div>
            <dl className="grid grid-cols-3 gap-x-6 gap-y-0.5 text-right text-sm sm:grid-cols-5 print:grid-cols-5 print:text-xs">
              {[
                ["Réservations", String(totaux.reservations)],
                ["Personnes", String(totaux.personnes)],
                ["Total attendu", prixAffiche(totaux.total)],
                ["Déjà encaissé", prixAffiche(totaux.encaisse)],
                ["Reste à encaisser", prixAffiche(totaux.reste)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">{k}</dt>
                  <dd className="tabular text-lg font-extrabold text-slate-950 print:text-base">{v}</dd>
                </div>
              ))}
            </dl>
          </header>
          <p className="mt-2 text-xs text-slate-500">
            Édité le {edition.toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })} · triée par nom · réservations annulées
            exclues · <strong className="text-emerald-700">vert = déjà payé, rien à encaisser</strong>
          </p>

          {lignes.length === 0 ? (
            <p className="py-16 text-center font-medium text-slate-500">Aucune réservation pour l&apos;instant.</p>
          ) : (
            <div className="mt-4 overflow-x-auto print:overflow-visible">
              <table className="w-full min-w-[980px] border-collapse text-[13px] print:min-w-0 print:text-[10.5px]">
                <thead className="print:table-header-group">
                  <tr className="bg-noir text-left text-[11px] uppercase tracking-wider text-[#f3ede1] print:text-[9px]">
                    <th className="px-2 py-2 text-center font-bold">Arrivé</th>
                    <th className="px-2 py-2 font-bold">Nom</th>
                    <th className="px-2 py-2 font-bold">Entrées</th>
                    <th className="px-2 py-2 text-center font-bold">Pers.</th>
                    <th className="px-2 py-2 font-bold">Bouteille</th>
                    <th className="px-2 py-2 text-right font-bold">Total</th>
                    <th className="px-2 py-2 font-bold">Déjà payé</th>
                    <th className="px-2 py-2 text-right font-bold">Reste</th>
                    <th className="px-2 py-2 font-bold">Encaissé ce soir</th>
                    <th className="px-2 py-2 font-bold">Remarques</th>
                  </tr>
                </thead>
                <tbody>
                  {lignes.map((l, i) => {
                    const paye = l.etat === "paye";
                    return (
                      <tr
                        key={l.reference}
                        className={cn(
                          "break-inside-avoid border-b border-line align-top",
                          paye ? "bg-emerald-50 print:bg-emerald-50" : i % 2 === 1 && "bg-[#faf8f4]",
                        )}
                      >
                        <td className="px-2 py-2 text-center">
                          <Case cochee={!!l.arrivee} />
                          {l.arrivee && <p className="mt-0.5 text-[10px] text-emerald-700">{l.arrivee}</p>}
                        </td>
                        <td className="px-2 py-2">
                          <p className="text-[14px] font-bold text-slate-950 print:text-[11.5px]">{l.nom}</p>
                          <p className="text-slate-500">
                            {l.reference}
                            {l.telephone && ` · ${l.telephone}`}
                          </p>
                          {l.aConfirmer && <p className="font-semibold text-amber-700">À confirmer</p>}
                        </td>
                        <td className="px-2 py-2">{l.entrees}</td>
                        <td className="tabular px-2 py-2 text-center font-bold">{l.personnes}</td>
                        <td className="px-2 py-2">{l.bouteilles || "—"}</td>
                        <td className="tabular whitespace-nowrap px-2 py-2 text-right">{prixAffiche(l.total)}</td>
                        <td className="px-2 py-2">
                          {paye ? (
                            <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border-[1.5px] border-emerald-700 px-1.5 py-0.5 font-extrabold uppercase tracking-wide text-emerald-800">
                              <Check className="size-3.5" strokeWidth={3} aria-hidden="true" />
                              {l.enLigne >= l.total ? "Payé en ligne" : "Payé"}
                            </span>
                          ) : l.encaisse > 0 ? (
                            <span className="font-semibold text-amber-800">{prixAffiche(l.encaisse)}</span>
                          ) : (
                            <span className="text-slate-400">—</span>
                          )}
                          {l.detailEncaisse && !(paye && l.enLigne >= l.total) && (
                            <p className="mt-0.5 text-slate-500">{l.detailEncaisse}</p>
                          )}
                        </td>
                        <td className="tabular whitespace-nowrap px-2 py-2 text-right text-[15px] font-extrabold text-slate-950 print:text-[12px]">
                          {paye ? <span className="text-emerald-700">0 €</span> : prixAffiche(l.reste)}
                        </td>
                        <td className="px-2 py-2">
                          {paye ? (
                            <Case cochee label="Rien à encaisser" />
                          ) : (
                            <div className="space-y-1">
                              <div className="flex gap-3">
                                <Case label="Carte" />
                                <Case label="Espèces" />
                              </div>
                              <p className="whitespace-nowrap text-slate-400">Montant : ………… €</p>
                              {l.reglementPrevu && <p className="text-slate-500">Prévu : {l.reglementPrevu}</p>}
                            </div>
                          )}
                        </td>
                        <td className="max-w-[16rem] px-2 py-2 text-slate-600">{l.note}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-noir bg-glacier font-extrabold text-slate-950">
                    <td className="px-2 py-2" />
                    <td className="px-2 py-2">TOTAL</td>
                    <td className="px-2 py-2" />
                    <td className="tabular px-2 py-2 text-center">{totaux.personnes}</td>
                    <td className="px-2 py-2" />
                    <td className="tabular whitespace-nowrap px-2 py-2 text-right">{prixAffiche(totaux.total)}</td>
                    <td className="tabular whitespace-nowrap px-2 py-2">{prixAffiche(totaux.encaisse)}</td>
                    <td className="tabular whitespace-nowrap px-2 py-2 text-right">{prixAffiche(totaux.reste)}</td>
                    <td className="px-2 py-2" colSpan={2} />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}

          {/* Clôture de caisse, à remplir à la main */}
          <section className="mt-6 grid break-inside-avoid gap-4 rounded-xl border-[1.5px] border-slate-400 p-4 text-sm sm:grid-cols-4 print:grid-cols-4 print:text-xs">
            <p className="font-bold uppercase tracking-wider text-slate-700 sm:col-span-4 print:col-span-4">Clôture de la soirée</p>
            <p>Total carte (TPE) : ……………… €</p>
            <p>Total espèces : ……………… €</p>
            <p>Entrées sur place (40 €) : ……… pers.</p>
            <p>Signature : ……………………………</p>
          </section>
        </div>
      </main>
    </div>
  );
}
