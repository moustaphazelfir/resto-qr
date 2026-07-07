-- =============================================
-- MIGRATION 00002 : Table des Profils Admin
-- =============================================
-- Cette table permet de lier plusieurs utilisateurs (admins) 
-- au même restaurant, tout en leur donnant un nom d'affichage individuel.

create table public.profiles (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid references auth.users on delete cascade not null unique,
    restaurant_id uuid references public.restaurants on delete cascade,
    display_name text not null default 'Administrateur',
    role text check (role in ('owner', 'admin')) default 'admin',
    avatar_url text,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- RLS
alter table public.profiles enable row level security;

-- Un admin peut lire/modifier son propre profil
create policy "Les utilisateurs gèrent leur propre profil" 
  on public.profiles for all using (auth.uid() = user_id);

-- Les admins du même restaurant peuvent voir les profils de leurs collègues
create policy "Les admins voient les profils de leur restaurant" 
  on public.profiles for select using (
    restaurant_id in (select restaurant_id from public.profiles where user_id = auth.uid())
  );

-- =============================================
-- ADAPTER LES POLICIES de restaurants POUR LE MULTI-ADMIN
-- =============================================
-- Supprimer l'ancienne policy qui lie un restaurant à un seul user_id
drop policy if exists "Les admins modifient leurs propres restaurants" on public.restaurants;

-- Nouvelle policy : un admin peut modifier un restaurant si son profil est lié à ce restaurant
create policy "Les admins modifient leur restaurant via profil" on public.restaurants for all using (
  id in (select restaurant_id from public.profiles where user_id = auth.uid())
);

-- =============================================
-- ADAPTER LES POLICIES de menus POUR LE MULTI-ADMIN
-- =============================================
drop policy if exists "Les admins gèrent leurs menus" on public.menus;

create policy "Les admins gèrent les menus de leur restaurant" on public.menus for all using (
  restaurant_id in (select restaurant_id from public.profiles where user_id = auth.uid())
);

-- =============================================
-- ADAPTER LES POLICIES de qr_codes POUR LE MULTI-ADMIN
-- =============================================
drop policy if exists "Les admins gèrent leurs QR codes" on public.qr_codes;

create policy "Les admins gèrent les QR codes de leur restaurant" on public.qr_codes for all using (
  restaurant_id in (select restaurant_id from public.profiles where user_id = auth.uid())
);
