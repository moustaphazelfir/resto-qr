import { supabase } from "@/lib/supabase";
import { bouteillesVip, toutesBoissons } from "@/lib/boissons";
import { OPTIONS_RESERVABLES, REVEILLON, reveillonVisible, type CodeOption } from "@/lib/evenement";
import { notifierReservation } from "@/lib/notifications";
import { estModePaiement, libellePaiement, partEspecesValide } from "@/lib/paiement";
import { creerPagePaiement, origineSite, paiementEnLigneActif } from "@/lib/stripe";
import { chargerCarteBrute, chargerVitrine, normaliserTelephone } from "@/lib/vitrine";

/**
 * POST /api/reservations — réservation publique.
 *  - Règlement sur place : la demande est enregistrée et notifiée (email / SMS).
 *  - Paiement en ligne : la réservation est enregistrée, puis le client est
 *    envoyé sur la page de paiement Stripe ({ paiementUrl }). Les emails partent
 *    seulement une fois le paiement reçu (webhook /api/stripe/webhook).
 * Tout est revalidé ici puis par la base (creer_reservation) : le navigateur
 * n'est jamais cru sur parole (quantités, prix, bouteilles, établissement).
 */

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/;

function erreur(message: string, status = 400) {
  return Response.json({ erreur: message }, { status });
}

const texte = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(request: Request) {
  if (!reveillonVisible()) return erreur("Les réservations pour cet événement sont closes.", 410);

  let corps: Record<string, unknown>;
  try {
    corps = await request.json();
  } catch {
    return erreur("Requête invalide.");
  }

  // Pot de miel : champ invisible pour un humain, rempli par les robots.
  if (texte(corps.site, 200)) return Response.json({ reference: "NOX-00000", total: 0 });

  const nom = texte(corps.nom, 80);
  const email = texte(corps.email, 120).toLowerCase();
  const telephone = normaliserTelephone(texte(corps.telephone, 30));
  const message = texte(corps.message, 600) || null;
  const boisson = texte(corps.boisson, 120) || null;

  if (nom.length < 2) return erreur("Indiquez votre nom et prénom.");
  if (!telephone) return erreur("Indiquez un numéro de téléphone valide.");
  if (!EMAIL.test(email)) return erreur("Indiquez une adresse email valide.");

  // Quantités : entiers bornés par la configuration de l'événement.
  const brutes = (corps.quantites ?? {}) as Record<string, unknown>;
  const quantites = {} as Record<CodeOption, number>;
  for (const o of OPTIONS_RESERVABLES) {
    const q = Number(brutes[o.code] ?? 0);
    if (!Number.isInteger(q) || q < 0 || q > o.max) return erreur("Quantité invalide.");
    quantites[o.code] = q;
  }
  if (Object.values(quantites).every((q) => q === 0)) return erreur("Choisissez au moins une place ou une table.");

  // Règlement le soir même (indication) : carte, espèces, ou les deux avec la part en espèces.
  const total = OPTIONS_RESERVABLES.reduce((n, o) => n + quantites[o.code] * o.prix, 0);
  const paiement = corps.paiement;
  if (!estModePaiement(paiement)) return erreur("Indiquez comment vous réglerez : en ligne, carte, espèces ou les deux.");
  if (paiement === "en_ligne" && !paiementEnLigneActif()) {
    return erreur("Le paiement en ligne est momentanément indisponible : choisissez un règlement sur place.", 503);
  }
  const partEspeces = paiement === "mixte" ? Number(corps.partEspeces) : null;
  if (partEspeces !== null && !partEspecesValide(partEspeces, total)) {
    return erreur("Indiquez la part réglée en espèces, en euros, inférieure au total.");
  }

  // Bouteilles et boisson : uniquement des choix présents sur la carte publiée.
  const vitrine = await chargerVitrine();
  if (!vitrine.restaurantId || !vitrine.carte) return erreur("Les réservations sont momentanément indisponibles.", 503);
  const carte = await chargerCarteBrute(vitrine.carte.menuId);
  const bouteillesPermises = new Set(bouteillesVip(carte, REVEILLON.exclusionsVip).flatMap((g) => g.choix));
  const boissonsPermises = new Set(toutesBoissons(carte).flatMap((g) => g.choix));

  const bouteilles = Array.isArray(corps.bouteilles) ? corps.bouteilles.map((b) => texte(b, 120)) : [];
  if (bouteilles.length !== quantites.vip) return erreur("Choisissez une bouteille pour chaque Table VIP.");
  if (bouteilles.some((b) => !bouteillesPermises.has(b))) return erreur("Une bouteille choisie n'est pas disponible.");
  if (boisson && !boissonsPermises.has(boisson)) return erreur("La boisson choisie n'est pas disponible.");

  const { data, error } = await supabase
    .rpc("creer_reservation", {
      p_restaurant_id: vitrine.restaurantId,
      p_nom: nom,
      p_telephone: telephone,
      p_email: email,
      p_quantites: quantites,
      p_bouteilles: bouteilles,
      p_boisson: boisson,
      p_message: message,
      p_paiement: paiement,
      p_part_especes: partEspeces,
    })
    .single<{ ref: string; montant: number }>();

  if (error || !data) {
    console.error("[réservation] enregistrement refusé", error);
    if (error?.code === "54000") return erreur("Trop de demandes depuis ce numéro. Réessayez dans quelques minutes.", 429);
    if (error?.code === "22023") return erreur(error.message);
    return erreur("Votre demande n'a pas pu être enregistrée. Réessayez ou appelez-nous.", 500);
  }

  if (paiement === "en_ligne") {
    try {
      const paiementUrl = await creerPagePaiement(
        {
          reference: data.ref,
          email,
          lignes: OPTIONS_RESERVABLES.filter((o) => quantites[o.code] > 0).map((o) => ({
            code: o.code,
            nom: o.code === "vip" ? "Table VIP (4 personnes)" : o.nom,
            quantite: quantites[o.code],
            prix: o.prix,
          })),
        },
        origineSite(request),
      );
      return Response.json({ reference: data.ref, total: Number(data.montant), paiementUrl });
    } catch (e) {
      console.error("[réservation] page de paiement Stripe impossible", data.ref, e);
      return erreur(
        `Votre réservation ${data.ref} est enregistrée, mais la page de paiement n'a pas pu s'ouvrir. Réessayez dans un instant ou appelez-nous.`,
        502,
      );
    }
  }

  const envois = await notifierReservation({
    reference: data.ref,
    total: Number(data.montant),
    nom,
    telephone,
    email,
    lignes: OPTIONS_RESERVABLES.filter((o) => quantites[o.code] > 0).map((o) => ({
      nom: o.code === "vip" ? "Table VIP (4 personnes)" : o.nom,
      quantite: quantites[o.code],
      prix: o.prix,
      unite: o.unite,
    })),
    bouteilles,
    boisson,
    message,
    paiement: libellePaiement(paiement, partEspeces, Number(data.montant)),
    etablissement: { nom: vitrine.nom, telephone: vitrine.telephone },
    evenement: `${REVEILLON.titre}, ${REVEILLON.theme}`,
  });

  return Response.json({ reference: data.ref, total: Number(data.montant), emailClient: envois.emailClient });
}
