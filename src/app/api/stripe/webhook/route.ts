import type Stripe from "stripe";
import { stripe, traiterSessionPayee } from "@/lib/stripe";

/**
 * POST /api/stripe/webhook — Stripe prévient ici quand un paiement aboutit.
 *
 * À déclarer dans Stripe > Développeurs > Webhooks :
 *   adresse  https://<site>/api/stripe/webhook
 *   événements  checkout.session.completed, checkout.session.async_payment_succeeded
 * puis copier le « secret de signature » (whsec_…) dans STRIPE_WEBHOOK_SECRET.
 *
 * La signature est vérifiée sur le corps BRUT de la requête : sans elle,
 * n'importe qui pourrait se déclarer « payé ». Le traitement est idempotent
 * (Stripe peut renvoyer le même événement plusieurs fois).
 */
export async function POST(request: Request) {
  const s = stripe();
  const secret = process.env.STRIPE_WEBHOOK_SECRET?.trim();
  if (!s || !secret) return new Response("Paiement en ligne non configuré", { status: 503 });

  const signature = request.headers.get("stripe-signature");
  if (!signature) return new Response("Signature absente", { status: 400 });

  let evenement: Stripe.Event;
  try {
    evenement = await s.webhooks.constructEventAsync(await request.text(), signature, secret);
  } catch (e) {
    console.error("[stripe] signature de webhook invalide", e);
    return new Response("Signature invalide", { status: 400 });
  }

  if (evenement.type === "checkout.session.completed" || evenement.type === "checkout.session.async_payment_succeeded") {
    try {
      await traiterSessionPayee(evenement.data.object);
    } catch (e) {
      // Réponse 500 : Stripe renverra l'événement plus tard (jusqu'à 3 jours).
      console.error("[stripe] paiement non enregistré", evenement.id, e);
      return new Response("Enregistrement impossible", { status: 500 });
    }
  }

  return Response.json({ recu: true });
}
