import { nonConnecte, sessionCourante } from "@/lib/entree";
import { supabaseAdmin } from "@/lib/supabase-admin";

/** POST /api/entree/encaisser — { id, montant, moyen } : paiement reçu à l'entrée. */
export async function POST(request: Request) {
  const session = await sessionCourante();
  if (!session) return nonConnecte();
  const corps = (await request.json().catch(() => ({}))) as { id?: unknown; montant?: unknown; moyen?: unknown };
  const montant = Number(corps.montant);
  if (typeof corps.id !== "string" || !Number.isFinite(montant) || (corps.moyen !== "carte" && corps.moyen !== "especes")) {
    return Response.json({ erreur: "Requête invalide." }, { status: 400 });
  }
  const { error } = await supabaseAdmin()!.rpc("entree_encaisser", {
    p_restaurant_id: session.restaurantId,
    p_reservation_id: corps.id,
    p_montant: Math.round(montant * 100) / 100,
    p_moyen: corps.moyen,
    p_par: `${session.prenom} (entrée)`,
  });
  if (error) {
    return Response.json({ erreur: error.code === "22023" ? error.message : "L'encaissement n'a pas pu être enregistré." }, { status: 400 });
  }
  return Response.json({ ok: true });
}
