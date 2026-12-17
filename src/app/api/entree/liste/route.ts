import { nonConnecte, sessionCourante } from "@/lib/entree";
import type { FicheEntree, LigneEntree } from "@/lib/entree-types";
import { libellePaiement } from "@/lib/paiement";
import { bilan, entrees, nbPersonnes, type Reservation } from "@/lib/reservations";
import { supabaseAdmin } from "@/lib/supabase-admin";

/**
 * GET /api/entree/liste — fiche du gardien connecté : réservations non annulées
 * de son établissement, triées par nom. Ni email ni téléphone.
 */
export async function GET() {
  const session = await sessionCourante();
  if (!session) return nonConnecte();

  const { data, error } = await supabaseAdmin()!
    .from("reservations")
    .select(
      "id, reference, nom, lignes, bouteilles, boisson, message, total_indicatif, paiement, part_especes, statut, source, arrive_le, arrive_par, " +
        "reservation_paiements (id, montant, moyen, annule_le, via_entree)",
    )
    .eq("restaurant_id", session.restaurantId)
    .neq("statut", "annulee");
  if (error) {
    console.error("[entrée] liste", error);
    return Response.json({ erreur: "Impossible de charger la liste." }, { status: 500 });
  }

  const reservations = (data ?? []) as unknown as Reservation[];
  const lignes: LigneEntree[] = reservations
    .sort((a, b) => a.nom.localeCompare(b.nom, "fr", { sensitivity: "base" }))
    .map((r) => {
      const b = bilan(r);
      return {
        id: r.id,
        nom: r.nom,
        reference: r.reference,
        entrees: entrees(r),
        personnes: nbPersonnes(r),
        bouteilles: r.bouteilles.join(", "),
        total: Number(r.total_indicatif),
        encaisse: b.encaisse,
        enLigne: b.enLigne,
        reste: b.reste,
        etat: b.etat,
        reglementPrevu:
          r.paiement === "en_ligne" && b.reste > 0
            ? "Paiement en ligne non abouti"
            : (libellePaiement(r.paiement, r.part_especes === null ? null : Number(r.part_especes), Number(r.total_indicatif)) ?? ""),
        aConfirmer: r.statut === "nouvelle",
        surPlace: r.source === "sur_place",
        arriveLe: r.arrive_le,
        arrivePar: r.arrive_par,
        note: [r.boisson && `Boisson : ${r.boisson}`, r.message].filter(Boolean).join(" · "),
      };
    });

  const paiementsEntree = reservations.flatMap((r) => r.reservation_paiements.filter((p) => p.via_entree && !p.annule_le));
  const fiche: FicheEntree = {
    prenom: session.prenom,
    libelle: session.libelle,
    lignes,
    totaux: {
      attendus: lignes.reduce((n, l) => n + l.personnes, 0),
      arrives: lignes.filter((l) => l.arriveLe).reduce((n, l) => n + l.personnes, 0),
      resteAEncaisser: lignes.reduce((n, l) => n + l.reste, 0),
      carte: paiementsEntree.filter((p) => p.moyen === "carte").reduce((n, p) => n + Number(p.montant), 0),
      especes: paiementsEntree.filter((p) => p.moyen === "especes").reduce((n, p) => n + Number(p.montant), 0),
      surPlace: lignes.filter((l) => l.surPlace).reduce((n, l) => n + l.personnes, 0),
    },
  };
  return Response.json(fiche, { headers: { "Cache-Control": "no-store" } });
}
