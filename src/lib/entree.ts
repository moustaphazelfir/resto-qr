import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { supabaseAdmin } from "@/lib/supabase-admin";

/**
 * Accès « entrée » des gardiens — SERVEUR UNIQUEMENT.
 *
 * Le lien contient un jeton secret, le gardien tape un PIN à 6 chiffres et son
 * prénom ; il reçoit alors un cookie de session (httpOnly) valable jusqu'à
 * l'expiration de l'accès. En base, seuls des hachages sont conservés
 * (acces_entree, entree_sessions — migration 00011). 5 PIN faux → 15 min de blocage.
 */

export const COOKIE_ENTREE = "nox_entree";
const ESSAIS_MAX = 5;
const BLOCAGE_MIN = 15;

export const sha256 = (t: string) => createHash("sha256").update(t, "utf8").digest("hex");

function egal(a: string, b: string) {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && timingSafeEqual(x, y);
}

export interface SessionEntree {
  sessionId: string;
  accesId: string;
  restaurantId: string;
  prenom: string;
  libelle: string;
  expireLe: string;
}

interface Acces {
  id: string;
  restaurant_id: string;
  libelle: string;
  pin_sel: string;
  pin_hash: string;
  expire_le: string;
  revoque_le: string | null;
  echecs: number;
  verrouille_jusqua: string | null;
}

export type ResultatConnexion =
  | { ok: true; session: SessionEntree; jetonSession: string }
  | { ok: false; status: number; erreur: string };

/** Vérifie le lien + PIN et ouvre une session pour ce gardien. */
export async function connecter(jeton: string, pin: string, prenom: string): Promise<ResultatConnexion> {
  const db = supabaseAdmin();
  if (!db) return { ok: false, status: 503, erreur: "L'accès entrée n'est pas configuré sur le serveur." };

  const { data: acces } = await db
    .from("acces_entree")
    .select("id, restaurant_id, libelle, pin_sel, pin_hash, expire_le, revoque_le, echecs, verrouille_jusqua")
    .eq("jeton_hash", sha256(jeton))
    .maybeSingle<Acces>();

  if (!acces) return { ok: false, status: 404, erreur: "Ce lien n'est pas valide. Demandez un nouveau lien au responsable." };
  if (acces.revoque_le || Date.parse(acces.expire_le) <= Date.now()) {
    return { ok: false, status: 410, erreur: "Cet accès a expiré ou a été coupé. Demandez un nouveau lien au responsable." };
  }
  if (acces.verrouille_jusqua && Date.parse(acces.verrouille_jusqua) > Date.now()) {
    const min = Math.ceil((Date.parse(acces.verrouille_jusqua) - Date.now()) / 60_000);
    return { ok: false, status: 429, erreur: `Trop de codes faux. Réessayez dans ${min} min.` };
  }

  if (!/^\d{6}$/.test(pin) || !egal(sha256(acces.pin_sel + pin), acces.pin_hash)) {
    const echecs = acces.echecs + 1;
    const bloque = echecs >= ESSAIS_MAX;
    await db
      .from("acces_entree")
      .update(
        bloque
          ? { echecs: 0, verrouille_jusqua: new Date(Date.now() + BLOCAGE_MIN * 60_000).toISOString() }
          : { echecs },
      )
      .eq("id", acces.id);
    return {
      ok: false,
      status: 401,
      erreur: bloque
        ? `Code faux. Accès bloqué ${BLOCAGE_MIN} minutes.`
        : `Code faux. Encore ${ESSAIS_MAX - echecs} essai${ESSAIS_MAX - echecs > 1 ? "s" : ""}.`,
    };
  }

  const jetonSession = randomBytes(32).toString("base64url");
  const { data: session, error } = await db
    .from("entree_sessions")
    .insert({ acces_id: acces.id, prenom, jeton_hash: sha256(jetonSession) })
    .select("id")
    .single<{ id: string }>();
  if (error || !session) return { ok: false, status: 500, erreur: "Connexion impossible. Réessayez." };

  await db
    .from("acces_entree")
    .update({ echecs: 0, verrouille_jusqua: null, derniere_connexion: new Date().toISOString() })
    .eq("id", acces.id);

  return {
    ok: true,
    jetonSession,
    session: {
      sessionId: session.id,
      accesId: acces.id,
      restaurantId: acces.restaurant_id,
      prenom,
      libelle: acces.libelle,
      expireLe: acces.expire_le,
    },
  };
}

/** Session du gardien d'après son cookie, ou null (absente, expirée, accès coupé). */
export async function sessionCourante(): Promise<SessionEntree | null> {
  const db = supabaseAdmin();
  if (!db) return null;
  const jeton = (await cookies()).get(COOKIE_ENTREE)?.value;
  if (!jeton) return null;

  const { data } = await db
    .from("entree_sessions")
    .select("id, prenom, derniere_activite, acces_entree (id, restaurant_id, libelle, expire_le, revoque_le)")
    .eq("jeton_hash", sha256(jeton))
    .maybeSingle<{
      id: string;
      prenom: string;
      derniere_activite: string;
      acces_entree: { id: string; restaurant_id: string; libelle: string; expire_le: string; revoque_le: string | null } | null;
    }>();

  const a = data?.acces_entree;
  if (!data || !a || a.revoque_le || Date.parse(a.expire_le) <= Date.now()) return null;

  // Activité, au plus une écriture par minute.
  if (Date.now() - Date.parse(data.derniere_activite) > 60_000) {
    await db.from("entree_sessions").update({ derniere_activite: new Date().toISOString() }).eq("id", data.id);
  }
  return { sessionId: data.id, accesId: a.id, restaurantId: a.restaurant_id, prenom: data.prenom, libelle: a.libelle, expireLe: a.expire_le };
}

/** Pose le cookie de session (httpOnly, jusqu'à l'expiration de l'accès). */
export async function poserCookie(jetonSession: string, expireLe: string) {
  (await cookies()).set(COOKIE_ENTREE, jetonSession, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: new Date(expireLe),
  });
}

export async function deconnecter() {
  const store = await cookies();
  const jeton = store.get(COOKIE_ENTREE)?.value;
  const db = supabaseAdmin();
  if (jeton && db) await db.from("entree_sessions").delete().eq("jeton_hash", sha256(jeton));
  store.delete(COOKIE_ENTREE);
}

export const nonConnecte = () =>
  Response.json({ erreur: "Session terminée : reconnectez-vous avec le lien et le code." }, { status: 401 });
