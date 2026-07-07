-- =============================================
-- MIGRATION 00005 : Fix RLS Infinite Recursion
-- =============================================

-- Le problème principal venait d'une boucle infinie dans les policies (RLS).
-- Une policy sur 'profiles' interrogeait 'profiles', qui déclenchait la policy, etc.

-- 1. Supprimer la policy responsable de la boucle infinie
drop policy if exists "Les admins voient les profils de leur restaurant" on public.profiles;

-- 2. Créer une policy simple et sans boucle : tous les utilisateurs authentifiés 
-- peuvent voir les profils (mais ne peuvent modifier que le leur).
create policy "Les profils sont visibles par les utilisateurs connectés" 
  on public.profiles for select 
  using (auth.role() = 'authenticated');
