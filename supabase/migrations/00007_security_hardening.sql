-- =============================================================================
-- MIGRATION 00007 : Durcissement de la sécurité (RLS) + opérations atomiques
-- =============================================================================
-- À exécuter UNE FOIS dans Supabase > SQL Editor. Le script est idempotent.
--
-- Failles corrigées :
--   1. Un utilisateur pouvait modifier son propre profiles.restaurant_id et
--      se rattacher à N'IMPORTE QUEL restaurant (prise de contrôle).
--   2. "with check (true)" sur menus : n'importe qui (même anonyme) pouvait
--      créer des cartes dans n'importe quel restaurant.
--   3. Tous les profils (de tous les restaurants) étaient lisibles.
--   4. Catégories / articles / prix utilisaient encore restaurants.user_id :
--      un 2e administrateur ne pouvait pas les modifier.
--   5. Le public pouvait lire restaurants.user_id (identifiant de compte).
--
-- Principe : un seul critère d'appartenance, la table profiles, interrogée via
-- des fonctions SECURITY DEFINER (pas de récursion RLS). Les colonnes
-- sensibles (restaurant_id, role, user_id) ne sont plus modifiables par le
-- navigateur : seules les fonctions serveur ci-dessous peuvent les écrire.
-- =============================================================================

begin;

-- -----------------------------------------------------------------------------
-- 0. Repartir d'une base saine : suppression de TOUTES les policies existantes
--    (y compris celles qui auraient été créées à la main dans le dashboard).
-- -----------------------------------------------------------------------------
do $$
declare r record;
begin
  for r in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public'
      and tablename in ('restaurants', 'profiles', 'menus', 'categories',
                        'items', 'item_variants', 'qr_codes')
  loop
    execute format('drop policy if exists %I on %I.%I', r.policyname, r.schemaname, r.tablename);
  end loop;
end $$;

-- -----------------------------------------------------------------------------
-- 1. Fonctions d'autorisation (SECURITY DEFINER : lisent sans passer par RLS)
-- -----------------------------------------------------------------------------
create or replace function public.is_restaurant_member(rid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.profiles p
    where p.user_id = auth.uid() and p.restaurant_id = rid
  );
$$;

create or replace function public.can_manage_menu(mid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from public.menus m
    join public.profiles p on p.restaurant_id = m.restaurant_id
    where m.id = mid and p.user_id = auth.uid()
  );
$$;

create or replace function public.is_menu_published(mid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.menus m where m.id = mid and m.status = 'published');
$$;

create or replace function public.restaurant_is_public(rid uuid)
returns boolean language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.menus m where m.restaurant_id = rid and m.status = 'published'
  );
$$;

create or replace function public.menu_of_category(cid uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select c.menu_id from public.categories c where c.id = cid;
$$;

create or replace function public.menu_of_item(iid uuid)
returns uuid language sql stable security definer set search_path = '' as $$
  select c.menu_id
  from public.items i join public.categories c on c.id = i.category_id
  where i.id = iid;
$$;

-- -----------------------------------------------------------------------------
-- 2. Privilèges de colonnes (défense en profondeur, en plus de RLS)
-- -----------------------------------------------------------------------------
-- Aucun anonyme n'écrit quoi que ce soit.
revoke insert, update, delete on
  public.restaurants, public.profiles, public.menus, public.categories,
  public.items, public.item_variants, public.qr_codes
from anon;

-- Restaurants : le public ne voit que les colonnes d'affichage (pas user_id).
revoke select on public.restaurants from anon;
grant  select (id, name, address, phone, logo_url, theme_config) on public.restaurants to anon;

-- Restaurants : création / suppression uniquement via fonctions serveur,
-- modification limitée aux champs d'affichage.
revoke insert, delete, update on public.restaurants from authenticated;
grant  update (name, address, phone, logo_url, theme_config) on public.restaurants to authenticated;

-- Profils : plus de lecture anonyme ; un utilisateur ne peut changer que son
-- nom affiché et son avatar. restaurant_id / role / user_id sont verrouillés.
revoke all on public.profiles from anon;
revoke insert, delete, update on public.profiles from authenticated;
grant  update (display_name, avatar_url) on public.profiles to authenticated;

-- -----------------------------------------------------------------------------
-- 3. Policies RLS
-- -----------------------------------------------------------------------------
-- RESTAURANTS
create policy "restaurants: lecture membres" on public.restaurants
  for select to authenticated using (public.is_restaurant_member(id));
create policy "restaurants: lecture publique si carte publiée" on public.restaurants
  for select to anon, authenticated using (public.restaurant_is_public(id));
create policy "restaurants: modification membres" on public.restaurants
  for update to authenticated
  using (public.is_restaurant_member(id))
  with check (public.is_restaurant_member(id));

-- PROFILES
create policy "profiles: lecture soi-même et collègues" on public.profiles
  for select to authenticated
  using (user_id = auth.uid() or public.is_restaurant_member(restaurant_id));
create policy "profiles: modification de son propre profil" on public.profiles
  for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- MENUS
create policy "menus: gestion membres" on public.menus
  for all to authenticated
  using (public.is_restaurant_member(restaurant_id))
  with check (public.is_restaurant_member(restaurant_id));
create policy "menus: lecture publique des cartes publiées" on public.menus
  for select to anon, authenticated using (status = 'published');

-- CATEGORIES
create policy "categories: gestion membres" on public.categories
  for all to authenticated
  using (public.can_manage_menu(menu_id))
  with check (public.can_manage_menu(menu_id));
create policy "categories: lecture publique" on public.categories
  for select to anon, authenticated using (public.is_menu_published(menu_id));

-- ITEMS
create policy "items: gestion membres" on public.items
  for all to authenticated
  using (public.can_manage_menu(public.menu_of_category(category_id)))
  with check (public.can_manage_menu(public.menu_of_category(category_id)));
create policy "items: lecture publique" on public.items
  for select to anon, authenticated
  using (public.is_menu_published(public.menu_of_category(category_id)));

-- ITEM VARIANTS
create policy "item_variants: gestion membres" on public.item_variants
  for all to authenticated
  using (public.can_manage_menu(public.menu_of_item(item_id)))
  with check (public.can_manage_menu(public.menu_of_item(item_id)));
create policy "item_variants: lecture publique" on public.item_variants
  for select to anon, authenticated
  using (public.is_menu_published(public.menu_of_item(item_id)));

-- QR CODES (un QR ne peut pointer que vers une carte du même établissement)
create policy "qr_codes: gestion membres" on public.qr_codes
  for all to authenticated
  using (public.is_restaurant_member(restaurant_id))
  with check (
    public.is_restaurant_member(restaurant_id)
    and exists (select 1 from public.menus m
                where m.id = menu_id and m.restaurant_id = qr_codes.restaurant_id)
  );
create policy "qr_codes: lecture publique des QR actifs" on public.qr_codes
  for select to anon, authenticated
  using (active and public.is_menu_published(menu_id));

-- -----------------------------------------------------------------------------
-- 4. Intégrité des données
-- -----------------------------------------------------------------------------
alter table public.item_variants drop constraint if exists item_variants_price_positive;
alter table public.item_variants add constraint item_variants_price_positive
  check (price >= 0) not valid;

create index if not exists profiles_restaurant_id_idx   on public.profiles (restaurant_id);
create index if not exists menus_restaurant_id_idx      on public.menus (restaurant_id);
create index if not exists categories_menu_id_idx       on public.categories (menu_id);
create index if not exists items_category_id_idx        on public.items (category_id);
create index if not exists item_variants_item_id_idx    on public.item_variants (item_id);
create index if not exists qr_codes_restaurant_id_idx   on public.qr_codes (restaurant_id);
create index if not exists qr_codes_menu_id_idx         on public.qr_codes (menu_id);

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at := now();
  return new;
end $$;

drop trigger if exists restaurants_touch on public.restaurants;
create trigger restaurants_touch before update on public.restaurants
  for each row execute function public.touch_updated_at();
drop trigger if exists menus_touch on public.menus;
create trigger menus_touch before update on public.menus
  for each row execute function public.touch_updated_at();

-- -----------------------------------------------------------------------------
-- 5. Fonctions métier (RPC)
-- -----------------------------------------------------------------------------

-- 5.1 Onboarding : garantit que l'utilisateur connecté a un profil lié à un
-- établissement. Remplace la logique fragile côté navigateur. C'est la SEULE
-- voie qui écrit profiles.restaurant_id, et uniquement vers un restaurant
-- dont l'utilisateur est le créateur (restaurants.user_id).
create or replace function public.ensure_my_restaurant()
returns public.profiles
language plpgsql security definer set search_path = '' as $$
declare
  uid   uuid := auth.uid();
  prof  public.profiles;
  rid   uuid;
  email text;
begin
  if uid is null then
    raise exception 'Authentification requise' using errcode = '42501';
  end if;

  select * into prof from public.profiles where user_id = uid;
  if prof.id is not null and prof.restaurant_id is not null then
    return prof;
  end if;

  select id into rid from public.restaurants
  where user_id = uid order by created_at limit 1;

  if rid is null then
    insert into public.restaurants (user_id, name)
    values (uid, 'Mon établissement') returning id into rid;
    insert into public.menus (restaurant_id, title, status)
    values (rid, 'Carte principale', 'draft');
  end if;

  if prof.id is null then
    select u.email into email from auth.users u where u.id = uid;
    insert into public.profiles (user_id, restaurant_id, display_name, role)
    values (uid, rid,
            initcap(coalesce(nullif(split_part(email, '@', 1), ''), 'Administrateur')),
            'owner')
    returning * into prof;
  else
    update public.profiles set restaurant_id = rid where id = prof.id
    returning * into prof;
  end if;

  return prof;
end $$;

-- 5.2 Enregistrement atomique d'un article et de ses prix (tout ou rien).
-- SECURITY INVOKER : les policies RLS ci-dessus s'appliquent normalement.
create or replace function public.save_item(
  p_item_id     uuid,
  p_category_id uuid,
  p_name        text,
  p_description text,
  p_variants    jsonb
)
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  iid uuid;
begin
  if coalesce(trim(p_name), '') = '' then
    raise exception 'Le nom est obligatoire' using errcode = '22023';
  end if;
  if jsonb_typeof(p_variants) <> 'array' or jsonb_array_length(p_variants) = 0 then
    raise exception 'Au moins un prix est requis' using errcode = '22023';
  end if;

  if p_item_id is null then
    insert into public.items (category_id, name, description, sort_order)
    values (
      p_category_id, trim(p_name), nullif(trim(p_description), ''),
      (select coalesce(max(sort_order) + 1, 0) from public.items where category_id = p_category_id)
    )
    returning id into iid;
  else
    update public.items
       set name = trim(p_name), description = nullif(trim(p_description), '')
     where id = p_item_id
    returning id into iid;
    if iid is null then
      raise exception 'Article introuvable ou accès refusé' using errcode = '42501';
    end if;
    delete from public.item_variants where item_id = iid;
  end if;

  insert into public.item_variants (item_id, label, price, sort_order)
  select iid,
         coalesce(nullif(trim(v ->> 'label'), ''), 'Standard'),
         round((v ->> 'price')::numeric, 2),
         (ord - 1)::int
  from jsonb_array_elements(p_variants) with ordinality as t(v, ord);

  return iid;
end $$;

-- 5.3 Réordonnancement des catégories en une seule requête.
create or replace function public.reorder_categories(p_menu_id uuid, p_ids uuid[])
returns void
language sql security invoker set search_path = '' as $$
  update public.categories c
     set sort_order = (t.ord - 1)::int
    from unnest(p_ids) with ordinality as t(id, ord)
   where c.id = t.id and c.menu_id = p_menu_id;
$$;

-- 5.4 Duplication complète d'une carte (catégories, articles, prix) en une
-- transaction : plus de carte à moitié copiée si le réseau coupe.
create or replace function public.duplicate_menu(p_menu_id uuid)
returns uuid
language plpgsql security invoker set search_path = '' as $$
declare
  new_menu uuid;
  new_cat  uuid;
  new_item uuid;
  cat record;
  it  record;
begin
  insert into public.menus (restaurant_id, title, status)
  select m.restaurant_id, m.title || ' (copie)', 'draft'
  from public.menus m where m.id = p_menu_id
  returning id into new_menu;

  if new_menu is null then
    raise exception 'Carte introuvable ou accès refusé' using errcode = '42501';
  end if;

  for cat in select * from public.categories where menu_id = p_menu_id order by sort_order loop
    insert into public.categories (menu_id, name, description, sort_order)
    values (new_menu, cat.name, cat.description, cat.sort_order)
    returning id into new_cat;

    for it in select * from public.items where category_id = cat.id order by sort_order loop
      insert into public.items (category_id, name, description, is_available, sort_order)
      values (new_cat, it.name, it.description, it.is_available, it.sort_order)
      returning id into new_item;

      insert into public.item_variants (item_id, label, price, sort_order)
      select new_item, v.label, v.price, v.sort_order
      from public.item_variants v where v.item_id = it.id;
    end loop;
  end loop;

  return new_menu;
end $$;

-- Droits d'exécution : uniquement les utilisateurs connectés.
revoke execute on function public.ensure_my_restaurant()                       from public, anon;
revoke execute on function public.save_item(uuid, uuid, text, text, jsonb)     from public, anon;
revoke execute on function public.reorder_categories(uuid, uuid[])             from public, anon;
revoke execute on function public.duplicate_menu(uuid)                         from public, anon;
grant  execute on function public.ensure_my_restaurant()                       to authenticated;
grant  execute on function public.save_item(uuid, uuid, text, text, jsonb)     to authenticated;
grant  execute on function public.reorder_categories(uuid, uuid[])             to authenticated;
grant  execute on function public.duplicate_menu(uuid)                         to authenticated;

commit;

-- =============================================================================
-- VÉRIFICATION APRÈS EXÉCUTION (à lancer séparément, lecture seule)
-- Liste les comptes rattachés à chaque établissement : chaque ligne doit être
-- une personne que vous connaissez. Sinon, la faille a pu être exploitée.
-- =============================================================================
-- select r.name as etablissement, u.email, p.role, p.created_at
-- from public.profiles p
-- join auth.users u on u.id = p.user_id
-- left join public.restaurants r on r.id = p.restaurant_id
-- order by r.name, p.created_at;
