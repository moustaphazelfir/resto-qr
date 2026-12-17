-- =============================================================================
-- MIGRATION 00011 : Contrôle à l'entrée (gardien) — arrivées, accès par lien + PIN,
-- entrées vendues sur place
-- =============================================================================
-- À exécuter UNE FOIS dans Supabase > SQL Editor (après 00010). Idempotent.
-- Exécutez-la AVANT de mettre en ligne la nouvelle version du site.
--
-- Le gardien n'a pas de compte : l'équipe crée dans l'admin un « accès entrée »
-- (lien secret + code PIN à 6 chiffres, expiration automatique). Toutes ses
-- actions passent par les routes serveur /api/entree/* (clé service_role) qui
-- vérifient sa session : aucune table n'est lisible ou modifiable directement.
-- Seuls le lien et le PIN hachés sont conservés en base.
-- =============================================================================

begin;

-- -----------------------------------------------------------------------------
-- 1. Arrivées, entrées sur place, canal d'encaissement
-- -----------------------------------------------------------------------------
alter table public.reservations
  add column if not exists arrive_le  timestamptz,
  add column if not exists arrive_par text;

alter table public.reservations drop constraint if exists reservations_source_check;
alter table public.reservations add constraint reservations_source_check
  check (source in ('site', 'manuel', 'sur_place'));

-- Encaissé à l'entrée par un gardien (et non dans l'admin) : sert à la clôture de caisse.
alter table public.reservation_paiements
  add column if not exists via_entree boolean not null default false;

-- -----------------------------------------------------------------------------
-- 2. Accès entrée (lien + PIN) et sessions des gardiens
-- -----------------------------------------------------------------------------
create table if not exists public.acces_entree (
  id                 uuid primary key default gen_random_uuid(),
  restaurant_id      uuid not null references public.restaurants on delete cascade,
  libelle            text not null check (char_length(libelle) between 1 and 60),
  jeton_hash         text not null unique,   -- sha256 du jeton du lien
  pin_sel            text not null,
  pin_hash           text not null,          -- sha256(sel || pin)
  expire_le          timestamptz not null,
  revoque_le         timestamptz,
  echecs             int not null default 0, -- PIN faux consécutifs
  verrouille_jusqua  timestamptz,
  derniere_connexion timestamptz,
  cree_par_nom       text,
  created_at         timestamptz not null default now()
);

create table if not exists public.entree_sessions (
  id                uuid primary key default gen_random_uuid(),
  acces_id          uuid not null references public.acces_entree on delete cascade,
  prenom            text not null check (char_length(prenom) between 1 and 40),
  jeton_hash        text not null unique,    -- sha256 du cookie de session
  created_at        timestamptz not null default now(),
  derniere_activite timestamptz not null default now()
);

create index if not exists entree_sessions_acces_idx on public.entree_sessions (acces_id);

-- Aucune policy : ni le public ni les membres ne lisent ces tables directement
-- (seulement le serveur, et les fonctions ci-dessous).
alter table public.acces_entree enable row level security;
alter table public.entree_sessions enable row level security;
revoke all on public.acces_entree from anon, authenticated;
revoke all on public.entree_sessions from anon, authenticated;

-- -----------------------------------------------------------------------------
-- Gestion des accès depuis l'admin (membres de l'établissement)
-- -----------------------------------------------------------------------------

-- Crée un accès et renvoie le jeton et le PIN EN CLAIR, une seule fois.
create or replace function public.creer_acces_entree(
  p_restaurant_id uuid,
  p_libelle       text,
  p_expire_le     timestamptz default '2027-01-01 08:00:00+01'
)
returns table (acces_id uuid, jeton text, pin text)
language plpgsql security definer set search_path = '' as $$
declare
  v_jeton text := replace(gen_random_uuid()::text, '-', '') || replace(gen_random_uuid()::text, '-', '');
  v_alea  bytea := uuid_send(gen_random_uuid());
  v_pin   text;
  v_sel   text := replace(gen_random_uuid()::text, '-', '');
  v_id    uuid;
begin
  if not public.is_restaurant_member(p_restaurant_id) then
    raise exception 'Accès refusé' using errcode = '42501';
  end if;
  if char_length(trim(coalesce(p_libelle, ''))) not between 1 and 60 then
    raise exception 'Donnez un nom à cet accès (ex. Gardien porte)' using errcode = '22023';
  end if;
  if p_expire_le <= now() then
    raise exception 'La date d''expiration est déjà passée' using errcode = '22023';
  end if;

  -- 6 chiffres tirés des 4 premiers octets (aléatoires) d'un UUID v4.
  v_pin := lpad((((get_byte(v_alea, 0)::bigint << 24) | (get_byte(v_alea, 1)::bigint << 16)
                 | (get_byte(v_alea, 2)::bigint << 8) | get_byte(v_alea, 3)::bigint) % 1000000)::text, 6, '0');

  insert into public.acces_entree (restaurant_id, libelle, jeton_hash, pin_sel, pin_hash, expire_le, cree_par_nom)
  values (
    p_restaurant_id,
    trim(p_libelle),
    encode(sha256(convert_to(v_jeton, 'UTF8')), 'hex'),
    v_sel,
    encode(sha256(convert_to(v_sel || v_pin, 'UTF8')), 'hex'),
    p_expire_le,
    public.mon_nom_affiche()
  )
  returning id into v_id;

  return query select v_id, v_jeton, v_pin;
end $$;

revoke execute on function public.creer_acces_entree(uuid, text, timestamptz) from public;
grant  execute on function public.creer_acces_entree(uuid, text, timestamptz) to authenticated;

create or replace function public.lister_acces_entree(p_restaurant_id uuid)
returns table (
  acces_id uuid, libelle text, expire_le timestamptz, revoque_le timestamptz,
  derniere_connexion timestamptz, cree_par_nom text, created_at timestamptz, gardiens text[]
)
language sql stable security definer set search_path = '' as $$
  select a.id, a.libelle, a.expire_le, a.revoque_le, a.derniere_connexion, a.cree_par_nom, a.created_at,
         coalesce((select array_agg(distinct s.prenom) from public.entree_sessions s where s.acces_id = a.id), '{}')
  from public.acces_entree a
  where a.restaurant_id = p_restaurant_id and public.is_restaurant_member(p_restaurant_id)
  order by a.created_at desc;
$$;

revoke execute on function public.lister_acces_entree(uuid) from public;
grant  execute on function public.lister_acces_entree(uuid) to authenticated;

-- Coupe l'accès immédiatement (les gardiens connectés sont déconnectés).
create or replace function public.revoquer_acces_entree(p_acces_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  v_resto uuid;
begin
  select a.restaurant_id into v_resto from public.acces_entree a where a.id = p_acces_id;
  if v_resto is null or not public.is_restaurant_member(v_resto) then
    raise exception 'Accès introuvable' using errcode = '42501';
  end if;
  update public.acces_entree set revoque_le = coalesce(revoque_le, now()) where id = p_acces_id;
  delete from public.entree_sessions where acces_id = p_acces_id;
end $$;

revoke execute on function public.revoquer_acces_entree(uuid) from public;
grant  execute on function public.revoquer_acces_entree(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- 3. Actions du gardien (serveur uniquement : service_role, session vérifiée)
-- -----------------------------------------------------------------------------

-- Coche / décoche « Arrivé ».
create or replace function public.entree_marquer_arrivee(
  p_restaurant_id  uuid,
  p_reservation_id uuid,
  p_arrive         boolean,
  p_par            text
)
returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.reservations r
     set arrive_le  = case when p_arrive then coalesce(r.arrive_le, now()) else null end,
         arrive_par = case when p_arrive then coalesce(r.arrive_par, p_par) else null end
   where r.id = p_reservation_id and r.restaurant_id = p_restaurant_id and r.statut <> 'annulee';
  if not found then
    raise exception 'Réservation introuvable ou annulée' using errcode = '22023';
  end if;
end $$;

-- Encaissement à l'entrée (carte au TPE ou espèces). Le client est sur place :
-- il est aussi marqué arrivé.
create or replace function public.entree_encaisser(
  p_restaurant_id  uuid,
  p_reservation_id uuid,
  p_montant        numeric,
  p_moyen          text,
  p_par            text
)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  r       public.reservations%rowtype;
  v_id    uuid;
  v_reste numeric;
begin
  select * into r from public.reservations
   where id = p_reservation_id and restaurant_id = p_restaurant_id for update;
  if not found then
    raise exception 'Réservation introuvable' using errcode = '22023';
  end if;
  if r.statut = 'annulee' then
    raise exception 'Cette réservation est annulée : voyez avec le responsable' using errcode = '22023';
  end if;
  if p_moyen not in ('carte', 'especes') then
    raise exception 'Moyen de paiement invalide' using errcode = '22023';
  end if;
  v_reste := r.total_indicatif - public.montant_encaisse(r.id);
  if p_montant is null or p_montant <= 0 or p_montant <> round(p_montant, 2) then
    raise exception 'Montant invalide' using errcode = '22023';
  end if;
  if p_montant > v_reste then
    raise exception 'Le montant dépasse le reste à payer (% €)', v_reste using errcode = '22023';
  end if;

  insert into public.reservation_paiements
    (reservation_id, restaurant_id, montant, moyen, enregistre_par_nom, via_entree)
  values
    (r.id, r.restaurant_id, p_montant, p_moyen, p_par, true)
  returning id into v_id;

  update public.reservations
     set statut     = case when statut = 'nouvelle' then 'confirmee' else statut end,
         arrive_le  = coalesce(arrive_le, now()),
         arrive_par = coalesce(arrive_par, p_par)
   where id = r.id;
  return v_id;
end $$;

-- Entrée vendue à la porte (tarif sur place, 40 €) : réservation « sur_place »
-- déjà arrivée, encaissement enregistré dans la foulée.
create or replace function public.entree_sur_place(
  p_restaurant_id uuid,
  p_nombre        int,
  p_moyen         text,
  p_nom           text,
  p_par           text
)
returns table (ref text, montant numeric)
language plpgsql security definer set search_path = '' as $$
declare
  v_ref   text;
  v_id    uuid;
  v_total numeric;
begin
  if p_nombre is null or p_nombre not between 1 and 20 then
    raise exception 'Nombre de personnes invalide (1 à 20)' using errcode = '22023';
  end if;
  if p_moyen not in ('carte', 'especes') then
    raise exception 'Moyen de paiement invalide' using errcode = '22023';
  end if;
  v_total := p_nombre * 40;

  loop
    v_ref := 'NOX-' || (
      select string_agg(substr('23456789ABCDEFGHJKMNPQRSTUVWXYZ', 1 + floor(random() * 31)::int, 1), '')
      from generate_series(1, 5)
    );
    exit when not exists (select 1 from public.reservations r where r.reference = v_ref);
  end loop;

  insert into public.reservations
    (restaurant_id, evenement, reference, nom, lignes, bouteilles, total_indicatif, paiement,
     statut, source, arrive_le, arrive_par)
  values
    (p_restaurant_id, 'reveillon-2027', v_ref,
     coalesce(nullif(left(trim(coalesce(p_nom, '')), 80), ''), 'Entrée sur place'),
     jsonb_build_array(jsonb_build_object('code', 'sur_place', 'nom', 'Entrée sur place', 'quantite', p_nombre, 'prix', 40)),
     '{}', v_total, p_moyen, 'confirmee', 'sur_place', now(), p_par)
  returning id into v_id;

  insert into public.reservation_paiements
    (reservation_id, restaurant_id, montant, moyen, enregistre_par_nom, via_entree)
  values
    (v_id, p_restaurant_id, v_total, p_moyen, p_par, true);

  return query select v_ref, v_total;
end $$;

revoke execute on function public.entree_marquer_arrivee(uuid, uuid, boolean, text) from public, anon, authenticated;
revoke execute on function public.entree_encaisser(uuid, uuid, numeric, text, text) from public, anon, authenticated;
revoke execute on function public.entree_sur_place(uuid, int, text, text, text) from public, anon, authenticated;
grant  execute on function public.entree_marquer_arrivee(uuid, uuid, boolean, text) to service_role;
grant  execute on function public.entree_encaisser(uuid, uuid, numeric, text, text) to service_role;
grant  execute on function public.entree_sur_place(uuid, int, text, text, text) to service_role;

commit;

notify pgrst, 'reload schema';
