import { nonConnecte, sessionCourante } from "@/lib/entree";
import { supabaseAdmin } from "@/lib/supabase-admin";

/** POST /api/entree/sur-place — { nombre, moyen, nom? } : entrées vendues à la porte (40 €). */
export async function POST(request: Request) {
  const session = await sessionCourante();
  if (!session) return nonConnecte();
  const corps = (await request.json().catch(() => ({}))) as { nombre?: unknown; moyen?: unknown; nom?: unknown };
  const nombre = Number(corps.nombre);
  if (!Number.isInteger(nombre) || nombre < 1 || nombre > 20 || (corps.moyen !== "carte" && corps.moyen !== "especes")) {
    return Response.json({ erreur: "Requête invalide." }, { status: 400 });
  }
  const { data, error } = await supabaseAdmin()!
    .rpc("entree_sur_place", {
      p_restaurant_id: session.restaurantId,
      p_nombre: nombre,
      p_moyen: corps.moyen,
      p_nom: typeof corps.nom === "string" ? corps.nom.slice(0, 80) : null,
      p_par: `${session.prenom} (entrée)`,
    })
    .single<{ ref: string; montant: number }>();
  if (error || !data) {
    return Response.json({ erreur: error?.code === "22023" ? error.message : "La vente n'a pas pu être enregistrée." }, { status: 400 });
  }
  return Response.json({ reference: data.ref, montant: Number(data.montant) });
}
