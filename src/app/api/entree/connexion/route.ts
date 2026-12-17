import { connecter, poserCookie } from "@/lib/entree";

/** POST /api/entree/connexion — { jeton, pin, prenom } → cookie de session du gardien. */
export async function POST(request: Request) {
  let corps: Record<string, unknown>;
  try {
    corps = await request.json();
  } catch {
    return Response.json({ erreur: "Requête invalide." }, { status: 400 });
  }
  const jeton = typeof corps.jeton === "string" ? corps.jeton.trim().slice(0, 128) : "";
  const pin = typeof corps.pin === "string" ? corps.pin.replace(/\D/g, "").slice(0, 6) : "";
  const prenom = typeof corps.prenom === "string" ? corps.prenom.trim().replace(/\s+/g, " ").slice(0, 40) : "";

  if (!/^[0-9a-f]{64}$/.test(jeton)) return Response.json({ erreur: "Ce lien n'est pas valide." }, { status: 404 });
  if (prenom.length < 2) return Response.json({ erreur: "Indiquez votre prénom." }, { status: 400 });
  if (pin.length !== 6) return Response.json({ erreur: "Le code comporte 6 chiffres." }, { status: 400 });

  const r = await connecter(jeton, pin, prenom);
  if (!r.ok) return Response.json({ erreur: r.erreur }, { status: r.status });
  await poserCookie(r.jetonSession, r.session.expireLe);
  return Response.json({ ok: true });
}
