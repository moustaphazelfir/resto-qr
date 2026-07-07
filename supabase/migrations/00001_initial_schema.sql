-- Activer l'extension pour les UUID
create extension if not exists "uuid-ossp";

-- 1. Restaurants
create table public.restaurants (
    id uuid primary key default uuid_generate_v4(),
    user_id uuid references auth.users not null,
    name text not null,
    address text,
    phone text,
    logo_url text,
    theme_config jsonb default '{}'::jsonb,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 2. Menus
create table public.menus (
    id uuid primary key default uuid_generate_v4(),
    restaurant_id uuid references public.restaurants on delete cascade not null,
    title text not null,
    status text check (status in ('draft', 'published', 'archived')) default 'draft',
    created_at timestamp with time zone default timezone('utc'::text, now()) not null,
    updated_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 3. Categories
create table public.categories (
    id uuid primary key default uuid_generate_v4(),
    menu_id uuid references public.menus on delete cascade not null,
    name text not null,
    description text,
    sort_order integer default 0,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 4. Items (Plats / Boissons)
create table public.items (
    id uuid primary key default uuid_generate_v4(),
    category_id uuid references public.categories on delete cascade not null,
    name text not null,
    description text,
    is_available boolean default true,
    sort_order integer default 0,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 5. Item Variants (Multi-tarification : Ex: 25cl = 3.50€, Bouteille = 28€)
create table public.item_variants (
    id uuid primary key default uuid_generate_v4(),
    item_id uuid references public.items on delete cascade not null,
    label text not null,
    price numeric(10,2) not null,
    sort_order integer default 0,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- 6. QR Codes
create table public.qr_codes (
    id uuid primary key default uuid_generate_v4(),
    restaurant_id uuid references public.restaurants on delete cascade not null,
    menu_id uuid references public.menus on delete cascade not null,
    label text,
    short_code text unique,
    active boolean default true,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- ACTIVER ROW LEVEL SECURITY (RLS)
alter table public.restaurants enable row level security;
alter table public.menus enable row level security;
alter table public.categories enable row level security;
alter table public.items enable row level security;
alter table public.item_variants enable row level security;
alter table public.qr_codes enable row level security;

-- ==============================================
-- RÈGLES DE SÉCURITÉ (POLICIES)
-- ==============================================

-- 1. RESTAURANTS
create policy "Les admins modifient leurs propres restaurants" on public.restaurants for all using (auth.uid() = user_id);
create policy "Le public peut voir les restaurants" on public.restaurants for select using (true);

-- 2. MENUS
create policy "Les admins gèrent leurs menus" on public.menus for all using (
  restaurant_id in (select id from public.restaurants where user_id = auth.uid())
);
create policy "Le public voit les menus publiés" on public.menus for select using (status = 'published');

-- 3. CATEGORIES
create policy "Les admins gèrent leurs catégories" on public.categories for all using (
  menu_id in (select id from public.menus where restaurant_id in (select id from public.restaurants where user_id = auth.uid()))
);
create policy "Le public voit les catégories publiées" on public.categories for select using (
  menu_id in (select id from public.menus where status = 'published')
);

-- 4. ITEMS
create policy "Les admins gèrent leurs items" on public.items for all using (
  category_id in (select id from public.categories where menu_id in (select id from public.menus where restaurant_id in (select id from public.restaurants where user_id = auth.uid())))
);
create policy "Le public voit les items publiés" on public.items for select using (
  category_id in (select id from public.categories where menu_id in (select id from public.menus where status = 'published'))
);

-- 5. ITEM VARIANTS
create policy "Les admins gèrent leurs variantes" on public.item_variants for all using (
  item_id in (select id from public.items where category_id in (select id from public.categories where menu_id in (select id from public.menus where restaurant_id in (select id from public.restaurants where user_id = auth.uid()))))
);
create policy "Le public voit les variantes publiées" on public.item_variants for select using (
  item_id in (select id from public.items where category_id in (select id from public.categories where menu_id in (select id from public.menus where status = 'published')))
);

-- 6. QR CODES
create policy "Les admins gèrent leurs QR codes" on public.qr_codes for all using (
  restaurant_id in (select id from public.restaurants where user_id = auth.uid())
);
create policy "Le public peut lire les QR codes actifs" on public.qr_codes for select using (active = true);
