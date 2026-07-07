-- =============================================
-- MIGRATION 00006 : Remise à Zéro des Données
-- =============================================

-- Ce script supprime TOUTES les cartes (menus) de la base de données.
-- Grâce à la contrainte "ON DELETE CASCADE", cela supprimera automatiquement :
-- 1. Toutes les catégories associées
-- 2. Tous les articles (plats/boissons) associés
-- 3. Toutes les variantes de prix
-- 4. TOUS LES QR CODES existants

-- Votre compte administrateur, votre profil, et le nom de votre établissement 
-- (restaurant) seront conservés intacts.

DELETE FROM public.menus;
