import { creerPagePaiement, origineSite, paiementEnLigneActif, type LigneReservation } from "@/lib/stripe";
import { supabaseAdmin } from "@/lib/supabase-admin";

/**
 * POST /api/paiement — reprendre un paiement en ligne abandonné ou refusé
 * (bouton « Reprendre le paiement » de la page de confirmation).
 *
 * Le client doit donner la référence ET l'email de la réservation : une
 * référence seule ne suffit pas à ouvrir une page de paiement à son nom.
 */
const texte = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

function erreur(message: string, status = 400) {
  return Response.json({ erreur: message }, { status });
}

export async function POST(request: Request) {
  if (!paiementEnLigneActif()) return erreur("Le paiement en ligne est momentanément indisponible.", 503);

  let corps: Record<string, unknown>;
  try {
    corps = await request.json();
  } catch {
    return erreur("Requête invalide.");
  }
  const reference = texte(corps.reference, 20).toUpperCase();
  const email = texte(corps.email, 120).toLowerCase();
  if (!/^NOX-[0-9A-Z]{5}$/.test(reference) || !email) return erreur("Réservation introuvable.", 404);

  const db = supabaseAdmin()!;
  const { data: r } = await db
    .from("reservations")
    .select("id, reference, email, lignes, statut, total_indicatif, reservation_paiements (montant, annule_le)")
    .eq("reference", reference)
    .maybeSingle<{
      id: string;
      reference: string;
      email: string | null;
      lignes: LigneReservation[];
      statut: string;
      total_indicatif: number;
      reservation_paiements: { montant: number; annule_le: string | null }[];
    }>();

  if (!r || r.email !== email) return erreur("Réservation introuvable.", 404);
  if (r.statut === "annulee") return erreur("Cette réservation a été annulée. Appelez-nous pour la reprendre.", 409);

  const encaisse = r.reservation_paiements.filter((p) => !p.annule_le).reduce((n, p) => n + Number(p.montant), 0);
  if (encaisse >= Number(r.total_indicatif)) return erreur("Cette réservation est déjà réglée.", 409);

  try {
    const paiementUrl = await creerPagePaiement(
      { reference: r.reference, email, lignes: r.lignes, dejaEncaisse: encaisse },
      origineSite(request),
    );
    return Response.json({ paiementUrl });
  } catch (e) {
    console.error("[paiement] reprise impossible", reference, e);
    return erreur("La page de paiement n'a pas pu s'ouvrir. Réessayez dans un instant ou appelez-nous.", 502);
  }
}
