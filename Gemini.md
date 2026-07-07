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

### B. Couleurs
- **Bleu Signature** : `#1062FE` (Boutons actifs, validation QR, ajouts).
- **Fond de Navigation Admin** : `#E0EFFF` (Bleu glacier).
- **Gradients** : `bg-gradient-to-r from-blue-50 to-indigo-50/50` (Bannières et stats).
- **Neutres** : `slate-950` (Boutons critiques), `slate-800/700` (Textes), `slate-500/600` (Descriptions), `slate-400` (Indisponible), `slate-100` (Bordures).

### C. Géométrie, Bordures & Animations
- **Cartes** : `rounded-[1.5rem]` avec bordures subtiles (`border-slate-100` ou `border-blue-100/60`). **Toujours utiliser `overflow-hidden` et spécifier les arrondis sur les enfants** pour éviter les bugs de clipping sur mobile.
- **Hover/Active** : `transition-all duration-300 ease-out`. Élévation douce au survol (`hover:scale-[1.02]`, `hover:shadow-md`). Effet tactile d'enfoncement (`active:scale-[0.99]`).
- **Animations d'entrée** : Utiliser un composant `ScrollReveal` avec délai en cascade (`Staggered`) pour l'apparition des plats sur la carte.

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
