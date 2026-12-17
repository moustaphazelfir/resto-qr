import { nonConnecte, sessionCourante } from "@/lib/entree";
import { supabaseAdmin } from "@/lib/supabase-admin";

/** POST /api/entree/arrivee — { id, arrive } : coche / décoche « Arrivé ». */
export async function POST(request: Request) {
  const session = await sessionCourante();
  if (!session) return nonConnecte();
  const corps = (await request.json().catch(() => ({}))) as { id?: unknown; arrive?: unknown };
  if (typeof corps.id !== "string" || typeof corps.arrive !== "boolean") {
    return Response.json({ erreur: "Requête invalide." }, { status: 400 });
  }
  const { error } = await supabaseAdmin()!.rpc("entree_marquer_arrivee", {
    p_restaurant_id: session.restaurantId,
    p_reservation_id: corps.id,
    p_arrive: corps.arrive,
    p_par: session.prenom,
  });
  if (error) return Response.json({ erreur: error.code === "22023" ? error.message : "Action impossible." }, { status: 400 });
  return Response.json({ ok: true });
}
