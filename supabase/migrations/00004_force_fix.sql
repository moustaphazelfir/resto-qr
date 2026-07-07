-- =============================================
-- MIGRATION 00004 : Correction Forcée des Profils
-- =============================================
-- Ce script va forcer la création d'un restaurant et la liaison 
-- au profil pour tous les comptes bloqués.

-- 1. Créer un restaurant par défaut pour tous les utilisateurs qui n'en ont pas
INSERT INTO public.restaurants (user_id, name)
SELECT id, 'Mon Établissement'
FROM auth.users u
WHERE NOT EXISTS (SELECT 1 FROM public.restaurants r WHERE r.user_id = u.id);

-- 2. Mettre à jour tous les profils qui ont un restaurant_id vide (NULL)
UPDATE public.profiles p
SET restaurant_id = (SELECT id FROM public.restaurants r WHERE r.user_id = p.user_id LIMIT 1)
WHERE p.restaurant_id IS NULL;

-- 3. Créer un menu par défaut pour les restaurants qui n'en ont pas
INSERT INTO public.menus (restaurant_id, title, status)
SELECT id, 'Carte Principale', 'published'
FROM public.restaurants r
WHERE NOT EXISTS (SELECT 1 FROM public.menus m WHERE m.restaurant_id = r.id);
