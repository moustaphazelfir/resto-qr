# Guide de test : billetterie, encaissements et accès entrée

Réveillon 2027 « Le Bal Masqué » au NOX, jeudi 31 décembre 2026.

Ce guide se suit dans l'ordre et prend environ 30 minutes. Cochez chaque case quand le résultat attendu est bien là. Si quelque chose ne correspond pas, notez le numéro de l'étape et ce que vous voyez (une capture d'écran aide beaucoup).

**Il vous faut :**
- un ordinateur, connecté à l'admin ;
- un téléphone, qui jouera le rôle du gardien ;
- 30 minutes sans clients réels qui arrivent en même temps.

> **Important : ce sont les vraies données.** Les tests se font sur la vraie base. Tout ce que vous créez pendant le test doit être annulé à l'étape 7 (ménage). Les noms commencent tous par « TEST » pour les retrouver facilement.

---

## 0. Préparation (une seule fois)

### Si vous testez sur le site en ligne
La clé `SUPABASE_SERVICE_ROLE_KEY` doit être déclarée dans Vercel, sinon la page gardien affiche « L'accès entrée n'est pas configuré sur le serveur ».

1. Copiez la clé secrète de Supabase. Elle se trouve dans Supabase, sous **Project Settings → API Keys** : c'est la même que celle mise dans `.env.local`.
2. Dans Vercel, ouvrez le projet **resto-qr**, puis **Settings → Environment Variables**.
3. Ajoutez la variable `SUPABASE_SERVICE_ROLE_KEY` avec cette clé, pour l'environnement **Production**. N'ajoutez jamais le préfixe `NEXT_PUBLIC_`.
4. Allez dans **Deployments**, ouvrez le menu **⋯** du dernier déploiement et cliquez sur **Redeploy**. Une variable ajoutée ne s'applique qu'après un nouveau déploiement.
5. Attendez que le déploiement soit « Ready ».

Adresses :
- site : https://resto-qr-zenos-king.vercel.app
- admin : https://resto-qr-zenos-king.vercel.app/reservations

### Si vous testez sur l'ordinateur (local)
Le serveur local doit tourner : c'est la commande `npm run dev` dans le dossier `resto-qr`.

Adresses :
- site : http://localhost:3000
- admin : http://localhost:3000/reservations

Un téléphone ne peut pas ouvrir « localhost ». En local, ouvrez donc le lien gardien dans un **autre onglet de l'ordinateur**. Ce n'est pas une fenêtre de navigation privée : on fait ce test-là exprès à l'étape 4.8.

---

## 1. Billetterie (côté client)

Ouvrez le site, puis **Réserver**.

| # | Action | Résultat attendu | OK |
|---|--------|------------------|----|
| 1.1 | Ajoutez 1 place « Tarif normal ». Remplissez : nom `TEST Client En Ligne`, votre téléphone, votre email. | Le récapitulatif à droite affiche 35 €. | ☐ |
| 1.2 | À l'étape 4, choisissez **« Payer maintenant en ligne »**, puis cliquez sur **« Payer 35 € en ligne »**. | Une **bulle noire** apparaît en bas : « Paiement en ligne indisponible ». Elle contient le **numéro du NOX** sur un bouton doré et le lien « Régler sur place ». | ☐ |
| 1.3 | Sur téléphone, appuyez sur le numéro. | L'appli Téléphone s'ouvre avec le numéro du NOX. Raccrochez. | ☐ |
| 1.4 | Cliquez sur **« Régler sur place »** dans la bulle. | La bulle se ferme et « Carte bancaire » (sur place) est coché. Rien n'est à retaper. | ☐ |
| 1.5 | Cliquez sur **« Envoyer ma demande »**. | Une page de confirmation s'affiche, avec une référence `NOX-XXXXX`. Notez-la : ______ | ☐ |
| 1.6 | Vérifiez votre boîte mail (et vos SMS si activés). | L'email du NOX et celui du client sont bien arrivés. | ☐ |

> Tant que Stripe n'est pas branché, la bulle de l'étape 1.2 est **normale** : c'est voulu. Le jour où les clés Stripe sont posées, ce bouton envoie directement sur la page de paiement (voir la partie 8).

---

## 2. Admin : réservations et encaissements

Ouvrez l'admin, menu **Réservations**.

| # | Action | Résultat attendu | OK |
|---|--------|------------------|----|
| 2.1 | Cliquez sur **Actualiser**. | La demande de l'étape 1.5 apparaît en haut, avec le badge « À encaisser ». | ☐ |
| 2.2 | Cliquez sur **Ajouter**. Nom `TEST Ajout Manuel`, 2 places Tarif normal, **Déjà payé (€)** : `30`, moyen Espèces. Enregistrez. | La réservation apparaît avec le badge « Ajoutée à la main » et le badge « Paiement partiel » (30 € encaissés sur 70 €). | ☐ |
| 2.3 | Sur cette réservation, cliquez sur **Encaisser**. Le montant proposé est le reste (40 €) ; choisissez **Carte** et validez. | Message « Encaissement enregistré ». Le badge passe à **Payé**, et l'historique montre les 2 paiements avec votre nom et l'heure. | ☐ |
| 2.4 | Cliquez sur **Fiche d'entrée** (un nouvel onglet s'ouvre). | Une fiche A4 en paysage, triée par nom. `TEST Ajout Manuel` est **en vert**, avec « Rien à encaisser » coché. | ☐ |
| 2.5 | Cliquez sur **Imprimer** (ou faites un aperçu avant impression). | Le tableau tient sur la page en paysage, les couleurs sont visibles, et l'encadré de caisse est en bas. N'imprimez pas pour de vrai si ce n'est pas utile. | ☐ |
| 2.6 | Revenez sur Réservations et cliquez sur **Excel**. | Un fichier `.xlsx` est téléchargé. À l'ouverture : les colonnes « Arrivé », « Encaissé sur place », « Mode » et « Reste à payer » sont présentes, les lignes payées sont en vert et les totaux sont en bas. | ☐ |
| 2.7 | Dans le fichier Excel, tapez `10` dans « Encaissé sur place » sur une ligne non payée. | « Reste à payer » diminue de 10 € tout seul (c'est une formule). Fermez **sans enregistrer**. | ☐ |

---

## 3. Créer l'accès du gardien (admin)

| # | Action | Résultat attendu | OK |
|---|--------|------------------|----|
| 3.1 | Dans Réservations, cliquez sur **Accès entrée**. | La fenêtre « Accès entrée (gardiens) » s'ouvre. | ☐ |
| 3.2 | Nom de l'accès : `TEST Gardien`, puis **Créer le lien et le code**. | Un **code PIN à 6 chiffres**, un **lien**, un **QR code** et les boutons « Copier le lien » et WhatsApp s'affichent. | ☐ |
| 3.3 | **Notez le code** : ______ | Le code ne sera **plus jamais affiché** après fermeture. C'est voulu, pour la sécurité. | ☐ |
| 3.4 | Scannez le QR code avec le téléphone, ou envoyez-vous le lien par WhatsApp. | Le message WhatsApp contient le lien **mais pas le code**. | ☐ |
| 3.5 | Cliquez sur **Retour aux accès**. | `TEST Gardien` est listé avec le statut « Actif ». | ☐ |

> Le jour J, envoyez le lien et le code **séparément** : le lien par WhatsApp, le code de vive voix ou par SMS.

---

## 4. Le gardien (sur le téléphone)

Ouvrez le lien de l'étape 3.4 sur le téléphone.

| # | Action | Résultat attendu | OK |
|---|--------|------------------|----|
| 4.1 | Prénom : `Test`, code : **un code faux** (ex. 000000). | Le message « Code faux. Encore 4 essais. » s'affiche. | ☐ |
| 4.2 | Retapez le **bon code**. | La liste s'ouvre. En haut, le prénom « Test » s'affiche, avec les compteurs « Arrivés X / Y », « Reste à encaisser », « Carte ce soir » et « Espèces ce soir ». | ☐ |
| 4.3 | Vérifiez une fiche client. | On voit le nom, le nombre de personnes, la bouteille, le reste à payer et la référence. On ne voit **ni email ni téléphone**. | ☐ |
| 4.4 | Tapez `TEST` dans la recherche. | Seules les réservations de test restent affichées. | ☐ |
| 4.5 | Sur `TEST Client En Ligne` (étape 1), appuyez sur la grande case **Arrivé**. | La case devient verte, avec l'heure. Le compteur « Arrivés » augmente de 1. | ☐ |
| 4.6 | Appuyez sur **Encaisser** pour ce client. Le montant proposé est 35 € ; choisissez **Espèces** et validez. | La fiche affiche **PAYÉ**, et « Espèces ce soir » passe à 35 €. | ☐ |
| 4.7 | Appuyez sur le bouton doré du bas **« Entrée sur place · 40 € »**. Mettez 2 personnes, Carte, nom `TEST Porte`, puis validez. | Le message de confirmation affiche « 80 € ». `TEST Porte` apparaît dans la liste, déjà arrivé et payé ; « Carte ce soir » passe à 80 €. | ☐ |
| 4.8 | Ouvrez le même lien dans une **navigation privée** (sur l'ordinateur) et connectez-vous avec un autre prénom, `Test2`. | Les deux appareils voient la même liste. Une case cochée sur l'un apparaît sur l'autre en **10 secondes environ**. | ☐ |
| 4.9 | Sur `TEST Ajout Manuel`, décochez puis recochez **Arrivé**. | Une confirmation est demandée avant de décocher, pour éviter les erreurs de doigt. | ☐ |

---

## 5. Vérifier côté admin

Revenez sur l'ordinateur, page Réservations, et cliquez sur **Actualiser**.

| # | Action | Résultat attendu | OK |
|---|--------|------------------|----|
| 5.1 | Regardez `TEST Client En Ligne`. | Le badge vert « Arrivé HH:MM · Test » s'affiche. L'historique montre un paiement de 35 € en espèces enregistré par « Test (entrée) ». | ☐ |
| 5.2 | Regardez `TEST Porte`. | Les badges « Vendue à l'entrée » et Payé s'affichent, pour 80 € par carte. | ☐ |
| 5.3 | Rouvrez **Fiche d'entrée**. | La case « Arrivé » des clients de test est **cochée avec l'heure**. | ☐ |
| 5.4 | Rouvrez **Accès entrée**. | `TEST Gardien` affiche les prénoms qui l'ont utilisé (Test, Test2) et la dernière connexion. | ☐ |

---

## 6. Couper l'accès

| # | Action | Résultat attendu | OK |
|---|--------|------------------|----|
| 6.1 | Dans **Accès entrée**, cliquez sur **Couper** pour `TEST Gardien` et confirmez. | Le statut passe à « Coupé ». | ☐ |
| 6.2 | Sur le téléphone du gardien, appuyez sur Actualiser (ou attendez 10 secondes). | Le gardien est **déconnecté**. S'il réessaie avec le code, il voit « Cet accès a expiré ou a été coupé ». | ☐ |

---

## 7. Ménage (obligatoire)

Dans Réservations, tapez `TEST` dans la recherche, puis :

- ☐ Pour chaque encaissement de test, ouvrez l'historique et cliquez sur **Annuler** à côté de l'encaissement. Il reste visible mais barré : c'est la traçabilité, rien n'est effacé.
- ☐ Annulez chaque réservation de test : `TEST Client En Ligne`, `TEST Ajout Manuel`, `TEST Porte` et l'ancienne `TEST site - à annuler` (NOX-W2A42).
- ☐ Vérifiez que l'accès `TEST Gardien` est bien « Coupé ».
- ☐ Vérifiez que les compteurs (personnes, montants) sont revenus aux vrais chiffres.

---

## 8. Plus tard : test du paiement Stripe (quand les clés arrivent)

Le superviseur crée le compte Stripe et fournit **en mode Test d'abord** :

1. La **clé secrète** `sk_test_…`, qui va dans la variable Vercel `STRIPE_SECRET_KEY`.
2. Un **webhook** créé dans Stripe (Développeurs → Webhooks) :
   - URL : `https://resto-qr-zenos-king.vercel.app/api/stripe/webhook`
   - événements : `checkout.session.completed` et `checkout.session.async_payment_succeeded`
   - son secret `whsec_…` va dans la variable Vercel `STRIPE_WEBHOOK_SECRET`.
3. Ensuite, faites un **Redeploy** dans Vercel.

Ne jamais envoyer ces clés par WhatsApp ou email en clair : elles se collent directement dans Vercel.

| # | Action | Résultat attendu | OK |
|---|--------|------------------|----|
| 8.1 | Réservez `TEST Stripe`, 1 place, et choisissez « Payer en ligne ». | **Plus de bulle** : on arrive sur la page de paiement Stripe. | ☐ |
| 8.2 | Payez avec la carte de test `4242 4242 4242 4242`, une date future quelconque et un code quelconque (ex. 123). | Retour sur le site avec « Réservation confirmée ». Les emails « PAYÉE ✓ » sont envoyés. | ☐ |
| 8.3 | Recommencez avec la carte `4000 0027 6000 3184` (3D Secure). | Une fenêtre de validation bancaire de test apparaît ; acceptez. Le paiement passe. | ☐ |
| 8.4 | Recommencez, puis cliquez sur **« Retour »** sur la page Stripe, sans payer. | Le site affiche « Paiement non effectué », avec le bouton « Reprendre le paiement ». | ☐ |
| 8.5 | Dans l'admin, puis sur la fiche d'entrée et dans la vue gardien. | La réservation payée affiche « Payé en ligne » et « ✓ PAYÉ EN LIGNE ». Il n'y a rien à encaisser à l'entrée. | ☐ |
| 8.6 | Dans Stripe, ouvrez Webhooks et le dernier événement. | Statut **200** (succès). | ☐ |

Quand tout est validé, remplacez les clés de test par les **clés Live** (`sk_live_…` et un nouveau webhook Live avec son `whsec_…`), puis faites un **Redeploy**. Annulez ensuite les réservations `TEST Stripe`, et remboursez-les dans Stripe si elles ont été payées en Live.

---

## En cas de problème

| Ce que vous voyez | Cause probable | Que faire |
|-------------------|----------------|-----------|
| Page gardien : « L'accès entrée n'est pas configuré sur le serveur » | `SUPABASE_SERVICE_ROLE_KEY` absente de Vercel, ou déploiement pas relancé | Faire l'étape 0, puis Redeploy. |
| « Ce lien n'est pas valide » | Lien mal copié (coupé en deux) ou accès supprimé | Couper l'accès et en recréer un. |
| « Trop de codes faux. Réessayez dans X min. » | 5 codes faux d'affilée | Attendre 15 minutes, ou couper l'accès et en créer un nouveau. |
| Code oublié | Le code n'est affiché qu'une fois | Couper l'accès et en créer un nouveau. |
| La bulle « Paiement en ligne indisponible » s'affiche encore alors que les clés Stripe sont posées | Pas de Redeploy après l'ajout des clés | Faire un Redeploy dans Vercel. |
| Admin : « Exécutez d'abord la migration 00011 » | Migration non passée sur cette base | Exécuter `supabase/migrations/00011_entree.sql` dans le SQL Editor. |
| Les changements du gardien ne s'affichent pas dans l'admin | La page admin ne se met pas à jour toute seule | Cliquer sur **Actualiser**. |
