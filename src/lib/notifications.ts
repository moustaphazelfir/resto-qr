import nodemailer from "nodemailer";
import { prixAffiche } from "@/lib/format";
import { telephoneAffiche, lienTelephone } from "@/lib/vitrine";

/**
 * Envoi des demandes de réservation — côté serveur uniquement.
 *
 * Gratuit, sans nom de domaine ni démarche :
 *  - Email : le compte Gmail du NOX, via un « mot de passe d'application »
 *    (GMAIL_USER, GMAIL_APP_PASSWORD). Le propriétaire reçoit la demande et
 *    peut répondre directement au client (Reply-To) ; le client reçoit un récapitulatif.
 *  - SMS au propriétaire : option gratuite « Notifications par SMS » de Free Mobile
 *    (FREE_MOBILE_USER, FREE_MOBILE_API_KEY), si sa ligne est chez Free.
 * Sans configuration, l'envoi est simplement ignoré : la demande reste
 * enregistrée en base et visible dans l'admin (page Réservations).
 */

export interface Demande {
  reference: string;
  total: number;
  nom: string;
  telephone: string;
  email: string;
  lignes: { nom: string; quantite: number; prix: number; unite: "place" | "table" }[];
  bouteilles: string[];
  boisson: string | null;
  message: string | null;
  /** Règlement annoncé pour le soir même, déjà mis en forme (« Carte bancaire »…). */
  paiement: string | null;
  /** Montant déjà payé par carte sur le site (Stripe) : la réservation est alors confirmée. */
  payeEnLigne?: number | null;
  etablissement: { nom: string; telephone: string };
  evenement: string;
}

const echapper = (t: string) =>
  t.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? "s" : ""}`;

/** « 2 places + 1 table VIP » */
export function resume(d: Pick<Demande, "lignes">): string {
  const places = d.lignes.filter((l) => l.unite === "place").reduce((n, l) => n + l.quantite, 0);
  const tables = d.lignes.filter((l) => l.unite === "table").reduce((n, l) => n + l.quantite, 0);
  return [places && pluriel(places, "place"), tables && `${pluriel(tables, "table")} VIP`].filter(Boolean).join(" + ");
}

function lignesTexte(d: Demande): string[] {
  return [
    ...d.lignes.map((l) => `• ${l.quantite} × ${l.nom} (${prixAffiche(l.prix)}) = ${prixAffiche(l.quantite * l.prix)}`),
    ...d.bouteilles.map((b, i) => `• Bouteille table VIP${d.bouteilles.length > 1 ? ` n°${i + 1}` : ""} : ${b}`),
    ...(d.boisson ? [`• Boisson souhaitée : ${d.boisson}`] : []),
    ...(d.payeEnLigne
      ? [`• PAYÉ EN LIGNE par carte : ${prixAffiche(d.payeEnLigne)}`]
      : d.paiement
        ? [`• Règlement sur place : ${d.paiement}`]
        : []),
  ];
}

// ------------------------------------------------------------------ email

function transporteur() {
  const user = process.env.GMAIL_USER;
  const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "");
  if (!user || !pass) return null;
  return { user, t: nodemailer.createTransport({ service: "gmail", auth: { user, pass } }) };
}

function gabarit(titre: string, corps: string): string {
  return `<!doctype html><html lang="fr"><body style="margin:0;background:#efeeeb;font-family:Arial,Helvetica,sans-serif;color:#16130f">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden">
<tr><td style="background:#0c0a08;padding:20px 28px;color:#f3ede1;font-size:22px;letter-spacing:2px">N<span style="color:#d6a956">◉</span>X</td></tr>
<tr><td style="padding:28px">
<h1 style="margin:0 0 16px;font-family:Georgia,serif;font-size:22px;font-weight:normal">${titre}</h1>
${corps}
</td></tr></table></td></tr></table></body></html>`;
}

const ligneHtml = (cle: string, valeur: string) =>
  `<tr><td style="padding:6px 0;color:#6b645c;width:140px;vertical-align:top">${cle}</td><td style="padding:6px 0">${valeur}</td></tr>`;

function detailHtml(d: Demande): string {
  return `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;font-size:15px;border-top:1px solid #e6e0d6;margin-top:8px">
${d.lignes.map((l) => ligneHtml(`${l.quantite} ×`, `${echapper(l.nom)} <span style="color:#6b645c">(${prixAffiche(l.prix)})</span>`)).join("")}
${d.bouteilles.map((b, i) => ligneHtml(d.bouteilles.length > 1 ? `Bouteille n°${i + 1}` : "Bouteille", echapper(b))).join("")}
${d.boisson ? ligneHtml("Boisson souhaitée", echapper(d.boisson)) : ""}
${d.payeEnLigne ? ligneHtml("Payé en ligne", `<strong style="color:#1f7a4d">${prixAffiche(d.payeEnLigne)} ✓</strong>`) : d.paiement ? ligneHtml("Règlement sur place", echapper(d.paiement)) : ""}
${ligneHtml(d.payeEnLigne ? "Total" : "Total indicatif", `<strong>${prixAffiche(d.total)}</strong>`)}
</table>`;
}

async function emailProprietaire(d: Demande) {
  const tr = transporteur();
  if (!tr) return false;
  const destinataire = process.env.RESERVATION_EMAIL_TO || tr.user;
  const admin = process.env.NEXT_PUBLIC_BASE_URL ? `${process.env.NEXT_PUBLIC_BASE_URL.replace(/\/$/, "")}/reservations` : null;

  const paye = !!d.payeEnLigne;
  const texte = [
    paye ? `Réservation PAYÉE EN LIGNE — ${d.evenement}` : `Nouvelle demande de réservation — ${d.evenement}`,
    `Référence : ${d.reference}`,
    "",
    `Client : ${d.nom}`,
    `Téléphone : ${telephoneAffiche(d.telephone)}`,
    `Email : ${d.email}`,
    "",
    ...lignesTexte(d),
    `${paye ? "Total" : "Total indicatif"} : ${prixAffiche(d.total)}`,
    ...(paye ? ["", "Paiement reçu par Stripe : la réservation est confirmée automatiquement, inutile de rappeler le client."] : []),
    ...(d.message ? ["", `Message : ${d.message}`] : []),
    "",
    "Répondez à cet email pour écrire directement au client.",
    ...(admin ? [`Toutes les demandes : ${admin}`] : []),
  ].join("\n");

  const corps = `<p style="margin:0 0 4px;color:#6b645c">Référence <strong style="color:#16130f">${d.reference}</strong></p>
<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;font-size:15px;margin:12px 0">
${ligneHtml("Client", `<strong>${echapper(d.nom)}</strong>`)}
${ligneHtml("Téléphone", `<a href="${lienTelephone(d.telephone)}" style="color:#8f6320">${telephoneAffiche(d.telephone)}</a>`)}
${ligneHtml("Email", `<a href="mailto:${echapper(d.email)}" style="color:#8f6320">${echapper(d.email)}</a>`)}
</table>
${detailHtml(d)}
${paye ? `<p style="margin:16px 0 0;padding:12px 14px;background:#e8f5ee;border-radius:8px;color:#1f5e3d">Paiement reçu par Stripe : la réservation est <strong>confirmée automatiquement</strong>, inutile de rappeler le client.</p>` : ""}
${d.message ? `<p style="margin:16px 0 0;padding:12px 14px;background:#f6f3ee;border-radius:8px;white-space:pre-wrap">${echapper(d.message)}</p>` : ""}
<p style="margin:20px 0 0;color:#6b645c;font-size:14px">Répondez à cet email pour écrire directement au client${admin ? `, ou <a href="${admin}" style="color:#8f6320">ouvrez toutes les demandes</a>` : ""}.</p>`;

  await tr.t.sendMail({
    from: { name: `${d.etablissement.nom} — Réservations`, address: tr.user },
    to: destinataire,
    replyTo: { name: d.nom, address: d.email },
    subject: `${paye ? "PAYÉE ✓ " : ""}Réservation ${d.evenement} — ${d.nom} — ${resume(d)}`,
    text: texte,
    html: gabarit(paye ? "Réservation payée en ligne" : "Nouvelle demande de réservation", corps),
  });
  return true;
}

async function emailClient(d: Demande) {
  const tr = transporteur();
  if (!tr) return false;
  const tel = telephoneAffiche(d.etablissement.telephone);
  const paye = !!d.payeEnLigne;
  const suite = paye
    ? `Votre réservation est confirmée et réglée. Le soir même, donnez simplement votre nom (ou la référence ${d.reference}) à l'entrée.`
    : `Votre réservation n'est pas encore confirmée : le ${d.etablissement.nom} vous recontacte au ${telephoneAffiche(d.telephone)} pour la confirmer. Le règlement se fait sur place, le soir même.`;

  const texte = [
    `Bonjour ${d.nom},`,
    "",
    paye
      ? `Merci ! Votre paiement est bien reçu : votre réservation pour le ${d.evenement} est confirmée.`
      : `Nous avons bien reçu votre demande de réservation pour le ${d.evenement}.`,
    `Référence : ${d.reference}`,
    "",
    ...lignesTexte(d),
    `${paye ? "Total" : "Total indicatif"} : ${prixAffiche(d.total)}`,
    "",
    suite,
    `Une question ? Appelez le ${tel} ou répondez à cet email.`,
  ].join("\n");

  const corps = `<p style="margin:0 0 12px">Bonjour ${echapper(d.nom)},</p>
<p style="margin:0 0 12px">${
    paye
      ? `Merci ! Votre paiement est bien reçu : votre réservation pour le <strong>${echapper(d.evenement)}</strong> est <strong>confirmée</strong>.`
      : `Nous avons bien reçu votre demande pour le <strong>${echapper(d.evenement)}</strong>.`
  } Référence : <strong>${d.reference}</strong>.</p>
${detailHtml(d)}
<p style="margin:20px 0 0;padding:12px 14px;background:${paye ? "#e8f5ee" : "#f6f3ee"};border-radius:8px">${
    paye
      ? `Votre réservation est <strong>confirmée et réglée</strong>. Le soir même, donnez simplement votre nom (ou la référence ${d.reference}) à l'entrée.`
      : `Votre réservation <strong>n'est pas encore confirmée</strong> : nous vous recontactons au ${telephoneAffiche(d.telephone)} pour la confirmer. Le règlement se fait sur place, le soir même.`
  }</p>
<p style="margin:16px 0 0;color:#6b645c;font-size:14px">Une question ? Appelez le <a href="${lienTelephone(d.etablissement.telephone)}" style="color:#8f6320">${tel}</a> ou répondez à cet email.</p>`;

  await tr.t.sendMail({
    from: { name: d.etablissement.nom, address: tr.user },
    to: { name: d.nom, address: d.email },
    replyTo: process.env.RESERVATION_EMAIL_TO || tr.user,
    subject: paye
      ? `Réservation confirmée au ${d.etablissement.nom} (${d.reference})`
      : `Votre demande de réservation au ${d.etablissement.nom} (${d.reference})`,
    text: texte,
    html: gabarit(paye ? "Réservation confirmée" : "Demande bien reçue", corps),
  });
  return true;
}

// -------------------------------------------------------------------- SMS

async function smsProprietaire(d: Demande) {
  const user = process.env.FREE_MOBILE_USER;
  const pass = process.env.FREE_MOBILE_API_KEY;
  if (!user || !pass) return false;
  const msg = `${d.etablissement.nom} - ${d.payeEnLigne ? "PAYÉE EN LIGNE " : ""}Réservation ${d.reference}\n${d.nom} - ${telephoneAffiche(d.telephone)}\n${resume(d)} - ${prixAffiche(d.total)}${
    d.bouteilles.length ? `\nBouteille(s) : ${d.bouteilles.join(", ")}` : ""
  }${d.paiement ? `\nRèglement : ${d.paiement}` : ""}`;
  const url = `https://smsapi.free-mobile.fr/sendmsg?user=${encodeURIComponent(user)}&pass=${encodeURIComponent(pass)}&msg=${encodeURIComponent(msg)}`;
  const res = await fetch(url, { cache: "no-store" });
  return res.ok;
}

/** Envoie tout ce qui est configuré ; un échec n'empêche jamais la réservation. */
export async function notifierReservation(d: Demande) {
  const [proprio, client, sms] = await Promise.allSettled([emailProprietaire(d), emailClient(d), smsProprietaire(d)]);
  for (const r of [proprio, client, sms]) {
    if (r.status === "rejected") console.error("[réservation] notification échouée", d.reference, r.reason);
  }
  const ok = (r: PromiseSettledResult<boolean>) => r.status === "fulfilled" && r.value;
  return { emailProprietaire: ok(proprio), emailClient: ok(client), smsProprietaire: ok(sms) };
}
