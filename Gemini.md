# 🧠 Carte LeNox SaaS - Contexte et Directives IA (Gemini.md)

> **IMPORTANT POUR L'IA (Maintien de Contexte)** : Ce fichier est la source de vérité absolue (Source of Truth) de l'architecture, du modèle de données et des choix techniques du module **SaaS de Menu & QR Code**. Toute IA qui intervient sur ce projet **doit lire ce fichier en premier** avant d'apporter des modifications afin de garantir la cohérence absolue.

---

## 🎯 1. Description du Projet
Nous développons le module central d'une plateforme SaaS B2B2C destinée aux restaurateurs et gérants de bars (ex: Le NOX). Ce module permet la **création, la gestion et la diffusion de menus/cartes** via des **QR Codes**.
L'objectif est d'offrir une expérience de consultation de menu ultra-rapide, mobile-first, esthétique et sans contact pour les clients finaux, tout en fournissant une interface d'administration puissante et flexible pour les professionnels.

---

## 📊 2. Analyse des Données (Basée sur la Carte "Le NOX")
L'analyse de l'exemple "Le NOX" révèle les complexités métier suivantes :
1. **Catégorisation Hiérarchique** : Des catégories principales (ex: VINS) et potentiellement des sous-catégories implicites ou sections (ex: VINS ROUGES, VINS BLANCS).
2. **Multi-Tarification (Variantes/Formats)** : Un même article peut avoir plusieurs prix selon le volume ou le format (ex: Bière Pression "Blonde" à 3,50€ pour 25cl et 6,00€ pour 50cl ; Vins avec prix au Verre 12cl vs Bouteille 75cl).
3. **Méta-données des Articles** : Les articles possèdent des descriptions riches, des origines ou millésimes (ex: "Gamay · Cru Beaujolais · fruité & élégant", "AOC Chiroubles").

---

## 🏗️ 3. Modèle de Données (Architecture de la Base de Données)
La structure relationnelle principale (PostgreSQL) doit modéliser précisément cette complexité :

### Entités Core
- **`users`** : Gérants d'établissements.
- **`restaurants`** : Établissements physiques (Nom, Adresse, Logo, Configuration du thème).
- **`menus`** : Les cartes (ex: "Carte des Boissons", "Carte du Soir").
- **`categories`** : Sections de la carte (ex: "Bières", "Vins").
- **`items`** : Les articles de la carte (ex: "Blonde", "Chiroubles", "Mojito").
  - *Champs* : `name`, `description`, `category_id`, `sort_order`, `is_available`.
- **`item_variants`** (ou stocké en `JSONB` dans `items`) : Les différentes déclinaisons de prix.
  - *Champs* : `item_id`, `label` (ex: "25 cl", "Bouteille"), `price` (TTC).
- **`qr_codes`** : Points d'accès générés pour le menu (associé à une table, ou global à l'établissement).

---

## 🛠️ 4. Choix Techniques et Architecture SaaS
- **Framework Front/Back** : Next.js 14+ (App Router) pour bénéficier du SSR/SSG.
- **Base de Données & Auth** : Supabase (PostgreSQL, Authentification, RLS).
- **Styling** : Tailwind CSS.
- **Stratégie de Rendu du Menu (Client Final)** : 
  - **PAS de PDF statique rigide.**
  - **Rendu Web Dynamique** (HTML/CSS) pour une UX mobile parfaite (Responsive, Mode Sombre, Animations).
  - Génération statique (ISR ou CDN Edge) lors de la publication du menu par le restaurateur pour garantir une latence de **< 200ms** au scan du QR Code.

---

## 💎 5. Design System & UX (Règles d'or)

L'application repose sur un style **Modern SaaS Premium** avec des règles strictes :

### A. Principes et Typographie
- **Police Unique** : Google Font **`Plus Jakarta Sans`** (`font-sans antialiased`).
  - Textes secondaires / descriptions : `font-medium` (500)
  - Noms des plats / catégories : `font-semibold` (600)
  - Titres de section / Prix totaux : `font-bold` (700) ou `font-extrabold` (800)

### B. Couleurs — thème « Noir & Or » (déc. 2026, repris de l'affiche officielle du NOX)
- **Or (accent)** : token `primary` = `#8f6320` (texte, icônes, liens ; AA sur blanc), `or` = `#d6a956`, `or-clair` = `#f0d491`. Bouton principal : dégradé `or-clair → or`, texte `noir`.
- **Noir** : token `noir` = `#0c0a08` (barre latérale admin, bouton `dark`, panneau de connexion).
- **Ivoire** : fond console `mist` = `#f7f4ee`, bordures `line` = `#ebe4d8`, pastilles `glacier` = champagne `#f3e9d4` (noms historiques conservés, valeurs changées).
- **Neutres** : les classes `slate-*` sont redéfinies sur la gamme chaude `stone` dans `globals.css` — continuer à écrire `slate-*`.
- **Logo** : composant `LogoNox` (`src/components/vitrine/Logo.tsx`), capitales Jost, le O en anneau d'or (`.logo-nox` dans `globals.css`). Plus de « RestoQR ».
- **Logo officiel (16/12/2026)** : médaillon fourni par le NOX, détouré en rond dans `public/img/logo-nox.png` (composant `LogoRond`), utilisé sur la vitrine (barre, bandeau d'accueil en médaillon cerclé d'or, pied de page) et comme favicon (`src/app/icon.png`, `apple-icon.png`). `LogoNox` (dessiné en CSS) reste dans la console admin.
- **Bande Réveillon de la vitrine** (`.vt-soiree`, fond noir & or) : uniquement le compte à rebours en cases jours/heures/min/sec (`DecompteCases`) et les boutons, centrés (titre, date et accroche retirés le 18/12 : ils doublaient l'affiche ; h2 `sr-only` gardé pour l'accessibilité). L'**affiche officielle** (`public/img/affiche-reveillon-2027.jpg`, original 1088×1446, déclarée dans `REVEILLON.affiche`, qualité 90 autorisée dans `next.config.ts` `images.qualities`) est dans le **bandeau d'accueil sous « Mâcon »**, à la place du médaillon logo, tant que le Réveillon est visible (`AfficheReveillon variante="face"`, légère bascule 3D fixe) ; après l'événement, le médaillon logo revient. Programme + tarifs dessous (`#tarifs`).

### C. Géométrie, Bordures & Animations
- **Cartes** : `rounded-[1.5rem]` avec bordures subtiles (`border-slate-100` ou `border-blue-100/60`). **Toujours utiliser `overflow-hidden` et spécifier les arrondis sur les enfants** pour éviter les bugs de clipping sur mobile.
- **Hover/Active** : `transition-all duration-300 ease-out`. Élévation douce au survol (`hover:scale-[1.02]`, `hover:shadow-md`). Effet tactile d'enfoncement (`active:scale-[0.99]`).
- **Animations d'entrée** : Utiliser un composant `ScrollReveal` avec délai en cascade (`Staggered`) pour l'apparition des plats sur la carte.

> **Vitrine publique** (`/` et `/billetterie`) : fond **gris cassé** `#efeeeb` (lisibilité), encre noire, or foncé `#8a5f1e` pour les accents de texte, or vif réservé au décor ; Bodoni Moda (titres, prix) + Jost. Styles dans `src/app/vitrine.css` (préfixe `.vt`). Données lues en base (`src/lib/vitrine.ts`), événement dans `src/lib/evenement.ts`. Lien « Espace gérant » → `/login`.
> **Aucun prix de consommation sur la vitrine** (décision du NOX : les prix peuvent changer pendant la soirée). Seuls les tarifs d'entrée de l'événement y figurent ; les listes de boissons du formulaire n'affichent jamais de prix.
>
> **Réservations (déc. 2026)** : `/billetterie` = formulaire (places, bouteille par Table VIP issue de la carte, boisson souhaitée, coordonnées) → `POST /api/reservations` → RPC `creer_reservation` (migration 00008, prix recalculés en base) → email Gmail au NOX (Reply-To client) + récapitulatif au client (`src/lib/notifications.ts`), SMS Free Mobile facultatif. Les demandes sont listées dans l'admin `/reservations` (recherche nom/prénom/référence/téléphone, filtres date de demande, montant, règlement, tri). Le client indique son règlement sur place (carte, espèces, ou les deux avec la part en espèces : migration 00009, colonnes `paiement`/`part_especes`). Après envoi, la confirmation REMPLACE le formulaire (`/billetterie/confirmation`, données en sessionStorage) ; les liens « Retour » de la vitrine reviennent réellement en arrière (`components/vitrine/navigation.tsx`). Variables : voir `.env.example`.
>
> **Paiement en ligne + suivi des encaissements (16/12/2026, migration 00010)** — décision du NOX : Stripe ajouté. Choix « Payer maintenant en ligne » (`paiement = 'en_ligne'`) en plus des règlements sur place, **toujours affiché** (17/12, demande du superviseur). Tant que `STRIPE_SECRET_KEY` et `SUPABASE_SERVICE_ROLE_KEY` ne sont pas posées (`paiementEnLigneActif()` faux), ou si Stripe répond 502/503, valider affiche une bulle en bas (`BulleIndisponible` dans `ReservationForm.tsx`, `.vt-bulle`) avec le numéro du NOX et « Régler sur place » ; aucune réservation n'est créée dans ce cas. Flux : `POST /api/reservations` → `creer_reservation` → Stripe Checkout (`src/lib/stripe.ts`, montant lu en base, jamais du navigateur) → retour `/billetterie/confirmation?session_id=…` (session relue chez Stripe) et webhook signé `POST /api/stripe/webhook` (`checkout.session.completed`, `…async_payment_succeeded`). Les deux appellent `traiterSessionPayee()` → RPC `enregistrer_paiement_stripe` (service_role uniquement, idempotente par `stripe_session_id`) → réservation confirmée d'office + emails « payée » envoyés une seule fois. Paiement abandonné : `?paiement=annule` → bouton « Reprendre le paiement » (`POST /api/paiement`, référence + email exigés). **Journal des encaissements** `reservation_paiements` (montant, moyen `stripe`/`carte`/`especes`, qui, quand) : saisie admin via RPC `enregistrer_paiement` (bouton « Encaisser »), correction via `annuler_paiement` (ligne barrée, jamais supprimée ; Stripe → remboursement dans Stripe). Réservations ajoutées à la main : RPC `ajouter_reservation` (`source = 'manuel'`, email/téléphone facultatifs, confirmée d'office). **Fiche d'entrée** imprimable `/fiche-entree` (groupe `(impression)`, sans barre latérale, A4 paysage, triée par nom, payés en vert et cochés) + **export Excel** `.xlsx` (`src/lib/export-excel.ts`, exceljs chargé à la demande, colonnes à remplir le soir, reste à payer en formule). Quota Early Bird **50** vérifié sous verrou dans `creer_reservation` (paiements en ligne abandonnés > 35 min libérés) ; `places_early_restantes()` affiche « Complet » / « Plus que N places ». Données partagées : `src/lib/reservations.ts`.
>
> **Contrôle à l'entrée — gardiens (17/12/2026, migration 00011)** : page mobile `/entree/[jeton]` sans compte. L'admin (Réservations > « Accès entrée ») crée un accès via RPC `creer_acces_entree` → lien secret (jeton 64 hex) + PIN 6 chiffres + QR code, affichés **une seule fois** (seuls des sha256 sont stockés dans `acces_entree`) ; expiration auto le 01/01/2027 8 h, `revoquer_acces_entree` coupe et déconnecte. Connexion `POST /api/entree/connexion` (prénom + PIN, 5 échecs → blocage 15 min) → cookie httpOnly `nox_entree` → `entree_sessions`. Actions serveur (service_role, `src/lib/entree.ts`) : `GET /api/entree/liste` (sans email ni téléphone), `/arrivee` (RPC `entree_marquer_arrivee`), `/encaisser` (`entree_encaisser`, marque aussi l'arrivée, `via_entree = true`), `/sur-place` (`entree_sur_place` : réservation `source = 'sur_place'`, ligne `sur_place` à 40 €, arrivée + encaissement). Le gardien ne peut ni annuler ni corriger un encaissement. Actualisation toutes les 10 s. Colonnes `reservations.arrive_le / arrive_par` reprises dans l'admin (badge « Arrivé »), la fiche imprimable et l'Excel.
>
> **Mise à jour déc. 2026 — identités assumées** : les règles ci-dessus s'appliquent à la **console restaurateur**. La **carte publique** (`/m/[shortCode]`) a sa propre direction « étiquette de spiritueux » : Bodoni Moda + Jost, fond sable `#f4f1ea`, laiton `#946b2d`, liste à filets de prix (pas de grille 2 colonnes). Styles isolés dans `src/app/carte.css` (préfixe `.nox`), polices dans `src/lib/carte-fonts.ts`.

### D. Expérience Mobile (Côté Client)
- **100% Read-Only (Consultation pure)** : Le client ne fait que scanner et consulter. Aucune prise de commande ou création de compte.
- **Grille** : Strictement 2 plats par ligne (`grid-cols-2`) sur mobile.
- **No Wrap** : Utiliser `whitespace-nowrap` pour les prix et badges.

### E. Expérience Admin (Côté Restaurateur)
- Interface de gestion Dashboard (type SaaS premium), éditeur fluide.
- **Sidebar** : Masquée sous `1024px` (`lg`), remplacée par un menu tiroir (`Sheet`) avec bouton hamburger.

---

## 🚀 6. Roadmap (Prochaines Étapes)
1. Initialisation du projet Next.js avec Tailwind et Supabase.
2. Modélisation SQL et mise en place des tables / RLS sur Supabase.
3. Développement du Dashboard Restaurateur (CRUD complet pour les Menus, Catégories, Articles et Variantes).
4. Développement de la Web-App Client (Le rendu du menu côté mobile).
5. Module de génération de QR Codes pointant vers l'URL dynamique du menu.
6. Module Billetterie Événementielle (ex: Réveillon 2027) avec paiement en ligne France & contrôle QR à l'entrée.

---

## 🎟️ 7. Module Billetterie Événementielle (Spécification & Revue Sécurité)

> **Note pour Claude / Revue Sécurité** : Cette section consigne l'analyse métier, l'architecture technique, les moyens de paiement en France et les exigences de sécurité pour la future section Billetterie. Merci d'auditer particulièrement la partie sécurité (concurrence Early Bird, webhooks, anti-fraude QR, RGPD/RLS).

### A. Cas d'usage initial : « Réveillon 2027 — Le Bal Masqué (Noir & Or) »
- **Établissement** : NOX (Bar Lounge · Tapas · Braséro · Brunch) — 24 Rue des Essards, 71000 Mâcon (`06 79 71 34 46`).
- **Date** : Jeudi 31 décembre 2026.
- **Programme** :
  - `20h00 – 22h30` : Apéro dînatoire & ambiance lounge
  - `Minuit` : Décompte de minuit
  - `23h00 – à l'aube` : Mix **DJ FRECH**
- **Formules & Tarifs** (tous incluent *1 consommation + 1 apéro dînatoire*) :
  1. **Prévente Early Bird** : `25 €` (quota strict limité aux **50 premières places**)
  2. **Tarif Normal** : `35 €` (prévente en ligne)
  3. **Sur Place** : `40 €` (affiché à titre informatif sur la page événement, non vendu en ligne par défaut)
  4. **Table VIP** : `180 €` (4 personnes + 1 bouteille au choix, hors Ruinart et Chivas 18 ans — quota de tables limité)

### B. Parcours Utilisateur (End-to-End)
1. **Page Événement Publique** (ex: `/events/[slug]` ou lien depuis la carte `/m/[shortCode]`) :
   - Présentation de l'affiche, du programme, des conditions et des jauges en temps réel (ex: places Early Bird restantes).
2. **Sélection & Coordonnées** :
   - Choix de la formule et quantité + saisie acheteur (`Nom`, `Prénom`, `Email`, `Téléphone`).
3. **Verrouillage temporaire du stock** :
   - Création d'une commande `pending` avec expiration (`TTL` 10–15 min) via transaction atomique PostgreSQL pour éviter la survente (critique sur les 50 places Early Bird).
4. **Paiement en ligne (France)** :
   - Intégration **Stripe Checkout** (ou Stripe Payment Element) en `EUR`.
   - **Moyens de paiement à activer pour la France** :
     - **Cartes Bancaires (CB / Visa / Mastercard)** avec authentification forte **3D Secure 2 (DSP2 / SCA)**.
     - **Apple Pay** & **Google Pay** (prioritaires sur mobile après scan QR / réseaux sociaux).
     - **Link (Stripe)** et éventuellement **PayPal** (en option).
5. **Confirmation & Émission des Billets** :
   - Validation **exclusivement** par Webhook Stripe (`checkout.session.completed`) côté serveur.
   - Génération des billets individuels (`tickets`) avec QR Code unique signé.
   - Envoi automatique par email (Resend / Brevo) avec récapitulatif + QR Code affichable sur smartphone.
6. **Contrôle d'accès le jour J (`/scanner`)** :
   - Interface admin protégée utilisant la caméra mobile.
   - Validation instantanée en base (`valid` → `used`) avec affichage : **Valide** (nom + formule), **Déjà scanné** (avec heure du 1er scan), ou **Invalide**.

### C. Modèle de Données (Extension Supabase / PostgreSQL)
- **`events`** : `id`, `restaurant_id`, `slug`, `title`, `subtitle`, `event_date`, `description`, `poster_url`, `schedule_jsonb`, `is_published`.
- **`ticket_tiers`** : `id`, `event_id`, `name`, `description`, `price_cents`, `currency` (`'eur'`), `max_quantity`, `sold_quantity`, `reserved_quantity`, `is_online`, `sort_order`.
- **`orders`** : `id`, `event_id`, `customer_name`, `customer_email`, `customer_phone`, `total_cents`, `status` (`pending` | `paid` | `expired` | `refunded` | `cancelled`), `stripe_session_id`, `stripe_payment_intent_id`, `expires_at`, `created_at`.
- **`order_items`** : `id`, `order_id`, `tier_id`, `quantity`, `unit_price_cents`.
- **`tickets`** : `id`, `order_id`, `tier_id`, `ticket_code` (UUIDv4), `qr_signature` (HMAC), `holder_name`, `status` (`valid` | `used` | `cancelled`), `checked_in_at`, `checked_in_by`.

### D. Exigences & Points d'Audit Sécurité (À valider par Claude)
1. **Zéro confiance côté client (Intégrité des prix)** : Le montant facturé à Stripe est calculé **uniquement côté serveur** à partir de `ticket_tiers.price_cents`. Aucun prix envoyé par le navigateur n'est accepté.
2. **Authenticité & Idempotence des Webhooks** : Vérification obligatoire de l'en-tête `stripe-signature` via `stripe.webhooks.constructEvent` avec le `STRIPE_WEBHOOK_SECRET`. Le traitement doit être idempotent (ne pas émettre de doublons de billets si Stripe réessaie l'appel).
3. **Gestion de la concurrence (Anti-survente)** : La réservation des places (notamment les 50 Early Bird) doit passer par une **RPC PostgreSQL atomique** (`SELECT ... FOR UPDATE`) vérifiant `sold_quantity + reserved_quantity + qty <= max_quantity`. Un cron/nettoyage libère les commandes `pending` expirées.
4. **Non-prédictibilité & Anti-falsification des QR Codes** : Les billets ne doivent jamais utiliser d'ID séquentiel (`1, 2, 3`). Le QR code contient un identifiant aléatoire (`UUIDv4`) associé à une **signature HMAC-SHA256** (`SECRET_KEY` serveur) vérifiée avant toute interrogation/validation.
5. **Anti-rejeu au scan (Check-in atomique)** : La validation à l'entrée doit exécuter une requête atomique : `UPDATE tickets SET status = 'used', checked_in_at = now() WHERE ticket_code = $1 AND status = 'valid' RETURNING *`. Si `0` ligne est retournée, le billet est soit inexistant soit déjà utilisé (empêche deux entrées simultanées avec une capture d'écran).
6. **Protection des données personnelles (RLS & RGPD France)** : `orders` et `tickets` contiennent des PII (`nom`, `email`, `téléphone`). RLS strict : **aucun accès `SELECT` anonyme** sur ces tables. L'accès aux billets côté client passe par une route serveur sécurisée (token de commande non devinable) et le `/scanner` exige une session admin/staff authentifiée et autorisée pour l'établissement.
7. **Rate Limiting & Anti-DoS sur le stock** : Limiter la création de commandes `pending` par IP/email pour empêcher un attaquant de bloquer artificiellement les 50 places Early Bird sans payer.
8. **Conformité France** : Respect DSP2 / SCA (géré nativement par Stripe), mentions légales & CGV billetterie (remboursement, droit de rétractation non applicable aux loisirs datés selon l'art. L221-28 du Code de la consommation), et taux de TVA adaptés à valider avec l'expert-comptable.


---

## 🔐 8. Sécurité & conventions de code (état au 11/12/2026)

- **Appartenance** : un utilisateur appartient à un établissement via `profiles.restaurant_id`, et **seulement** ainsi. Toutes les policies RLS passent par `is_restaurant_member()` / `can_manage_menu()` (fonctions `SECURITY DEFINER`, migration `00007`).
- **Colonnes verrouillées** : le navigateur ne peut pas écrire `profiles.restaurant_id`, `profiles.role`, `restaurants.user_id`. L'onboarding passe par la RPC `ensure_my_restaurant()`.
- **Opérations atomiques (RPC)** : `save_item` (article + prix), `reorder_categories`, `duplicate_menu`. Ne pas réécrire ces flux en plusieurs requêtes côté client.
- **Lecture publique** : uniquement les cartes `published` et les colonnes d'affichage de `restaurants` (jamais `user_id`).
- **Secrets** : aucun identifiant dans le code ni dans git. Scripts : variables d'environnement (`scripts/seed-nox-menu.js`).
- **Codes QR** : 8 caractères, alphabet sans ambiguïté, aléa cryptographique (`src/lib/qr.ts`).
- **UI console** : composants dans `src/components/ui` (`Button`, `Field/Input`, `Dialog`, `useFeedback()` pour toasts et confirmations — jamais `alert()` / `window.confirm()`), `PageHeader`, `EmptyState`, `StatusBadge`. L'éditeur affiche un aperçu téléphone en direct (`CartePreview`, même composant que la carte publique).
- **Billetterie** : routes serveur `/api/*` ; la clé `service_role` (`src/lib/supabase-admin.ts`) ne sert qu'à enregistrer un paiement Stripe vérifié et relire la réservation correspondante — jamais importée côté client. L'admin reste 100 % client (RLS + RPC).
