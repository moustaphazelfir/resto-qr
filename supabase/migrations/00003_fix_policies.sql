-- =============================================
-- MIGRATION 00003 : Fix RLS pour la création de Restaurant
-- =============================================

-- Autoriser la création (INSERT) d'un restaurant lors du premier login (onboarding)
-- car à ce stade, le profil n'existe pas encore pour vérifier la liaison.
create policy "Les utilisateurs peuvent créer leur premier restaurant" 
  on public.restaurants for insert 
  with check (auth.uid() = user_id);

-- Autoriser la création (INSERT) d'un menu lors du premier login (onboarding)
-- même si le profil n'est pas encore totalement lié.
create policy "Les utilisateurs peuvent créer des menus initialement" 
  on public.menus for insert 
  with check (true);
