import Stripe from "stripe";
import { REVEILLON } from "@/lib/evenement";
import { notifierReservation, type Demande } from "@/lib/notifications";
import { supabaseAdmin } from "@/lib/supabase-admin";
import { chargerVitrine } from "@/lib/vitrine";

/**
 * Paiement en ligne par carte — Stripe Checkout (page de paiement hébergée par
 * Stripe : CB, Visa, Mastercard, Apple Pay, Google Pay, 3D Secure).
 * SERVEUR UNIQUEMENT.
 *
 * Le montant envoyé à Stripe vient TOUJOURS de la base (total recalculé par
 * creer_reservation) ; le paiement n'est enregistré qu'après vérification
 * auprès de Stripe (webhook signé, ou lecture de la session au retour du client).
 *
 * Variables : STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, SUPABASE_SERVICE_ROLE_KEY.
 */

let instance: Stripe | null | undefined;

export function stripe(): Stripe | null {
  if (instance !== undefined) return instance;
  const cle = process.env.STRIPE_SECRET_KEY?.trim();
  instance = cle ? new Stripe(cle) : null;
  return instance;
}

/** Le paiement en ligne n'est proposé que si tout est configuré. */
export const paiementEnLigneActif = () => !!stripe() && !!supabaseAdmin();

/** Durée de validité de la page de paiement (minimum imposé par Stripe : 30 min). */
const VALIDITE_MIN = 30;

export interface LigneReservation {
  code: string;
  nom: string;
  quantite: number;
  prix: number;
}

export interface ReservationAPayer {
  reference: string;
  email: string;
  lignes: LigneReservation[];
  /** Déjà encaissé (ex. tentative précédente) : déduit du montant demandé. */
  dejaEncaisse?: number;
}

/** Crée la page de paiement Stripe et renvoie son adresse. */
export async function creerPagePaiement(r: ReservationAPayer, origine: string): Promise<string> {
  const s = stripe();
  if (!s) throw new Error("Stripe n'est pas configuré");

  const total = r.lignes.reduce((n, l) => n + l.quantite * l.prix, 0);
  const aPayer = Math.round((total - (r.dejaEncaisse ?? 0)) * 100);
  if (aPayer <= 0) throw new Error("Rien à payer");

  // Ligne par formule ; si une partie est déjà réglée, une seule ligne « solde ».
  const line_items: Stripe.Checkout.SessionCreateParams.LineItem[] =
    r.dejaEncaisse && r.dejaEncaisse > 0
      ? [{ quantity: 1, price_data: { currency: "eur", unit_amount: aPayer, product_data: { name: `Solde réservation ${r.reference}` } } }]
      : r.lignes.map((l) => ({
          quantity: l.quantite,
          price_data: {
            currency: "eur",
            unit_amount: Math.round(l.prix * 100),
            product_data: {
              name: `${l.nom} — ${REVEILLON.titre}`,
              description: `${REVEILLON.theme} · ${REVEILLON.date.jourSemaine} ${REVEILLON.date.jour} ${REVEILLON.date.mois} ${REVEILLON.date.annee}`,
            },
          },
        }));

  const session = await s.checkout.sessions.create({
      mode: "payment",
      locale: "fr",
      line_items,
      customer_email: r.email,
      client_reference_id: r.reference,
      metadata: { reference: r.reference },
      payment_intent_data: {
        description: `${REVEILLON.titre} — réservation ${r.reference}`,
        metadata: { reference: r.reference },
      },
      expires_at: Math.floor(Date.now() / 1000) + VALIDITE_MIN * 60 + 60,
      success_url: `${origine}/billetterie/confirmation?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origine}/billetterie/confirmation?paiement=annule`,
  });
  if (!session.url) throw new Error("Stripe n'a pas renvoyé de page de paiement");
  return session.url;
}

export type ResultatPaiement =
  | { etat: "paye"; reference: string; montant: number }
  | { etat: "en_attente"; reference: string | null }
  | { etat: "inconnu" };

/**
 * Enregistre en base une session Stripe payée (idempotent) et, la première
 * fois seulement, envoie les emails « réservation payée ». Appelé par le
 * webhook ET par la page de confirmation : le premier arrivé enregistre.
 */
export async function traiterSessionPayee(session: Stripe.Checkout.Session): Promise<ResultatPaiement> {
  const reference = session.metadata?.reference ?? session.client_reference_id ?? null;
  if (!reference) return { etat: "inconnu" };
  if (session.payment_status !== "paid") return { etat: "en_attente", reference };

  const db = supabaseAdmin();
  if (!db) throw new Error("SUPABASE_SERVICE_ROLE_KEY manquante : paiement Stripe non enregistré");

  const montant = (session.amount_total ?? 0) / 100;
  const intent = typeof session.payment_intent === "string" ? session.payment_intent : (session.payment_intent?.id ?? null);

  const { data: nouveau, error } = await db.rpc("enregistrer_paiement_stripe", {
    p_reference: reference,
    p_session_id: session.id,
    p_payment_intent: intent,
    p_montant: montant,
  });
  if (error) throw new Error(`Enregistrement du paiement ${reference} refusé : ${error.message}`);

  if (nouveau === true) {
    try {
      await notifierPaiement(reference, montant);
    } catch (e) {
      console.error("[paiement] emails non envoyés", reference, e);
    }
  }
  return { etat: "paye", reference, montant };
}

/** Relit la réservation pour envoyer les emails « payée en ligne ». */
async function notifierPaiement(reference: string, montant: number) {
  const db = supabaseAdmin()!;
  const { data: r } = await db
    .from("reservations")
    .select("reference, nom, telephone, email, lignes, bouteilles, boisson, message, total_indicatif")
    .eq("reference", reference)
    .single<{
      reference: string;
      nom: string;
      telephone: string;
      email: string;
      lignes: LigneReservation[];
      bouteilles: string[];
      boisson: string | null;
      message: string | null;
      total_indicatif: number;
    }>();
  if (!r) return;
  const vitrine = await chargerVitrine();
  const demande: Demande = {
    reference: r.reference,
    total: Number(r.total_indicatif),
    nom: r.nom,
    telephone: r.telephone,
    email: r.email,
    lignes: r.lignes.map((l) => ({ nom: l.nom, quantite: l.quantite, prix: l.prix, unite: l.code === "vip" ? "table" : "place" })),
    bouteilles: r.bouteilles,
    boisson: r.boisson,
    message: r.message,
    paiement: "Carte bancaire, en ligne",
    payeEnLigne: montant,
    etablissement: { nom: vitrine.nom, telephone: vitrine.telephone },
    evenement: `${REVEILLON.titre}, ${REVEILLON.theme}`,
  };
  await notifierReservation(demande);
}

/** Adresse publique du site pour les retours depuis Stripe. */
export function origineSite(request: Request): string {
  const base = process.env.NEXT_PUBLIC_BASE_URL?.trim().replace(/\/$/, "");
  return base || new URL(request.url).origin;
}
