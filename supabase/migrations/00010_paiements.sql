-- =============================================================================
-- MIGRATION 00010 : Paiement en ligne (Stripe) et suivi des encaissements
-- =============================================================================
-- À exécuter UNE FOIS dans Supabase > SQL Editor (après 00009). Idempotent.
-- Exécutez-la AVANT de mettre en ligne la nouvelle version du site.
--
-- 1. Nouveau mode de règlement « en_ligne » : le client paie par carte via
--    Stripe Checkout. Le paiement n'est enregistré que par le serveur (webhook
--    Stripe vérifié, clé service_role) : jamais par le navigateur.
-- 2. Journal des encaissements (reservation_paiements) : chaque somme reçue,
--    en ligne ou sur place (carte / espèces), avec qui l'a saisie et quand.
--    Une saisie erronée est annulée (barrée), jamais effacée : traçabilité.
-- 3. Réservations ajoutées à la main par l'équipe (téléphone, comptoir).
-- 4. Quota strict des 50 places Early Bird, vérifié sous verrou.
-- =============================================================================

begin;

-- -----------------------------------------------------------------------------
-- 1. Réservations : saisie manuelle et paiement en ligne
-- -----------------------------------------------------------------------------
alter table public.reservations
  add column if not exists source text not null default 'site';

alter table public.reservations drop constraint if exists reservations_source_check;
alter table public.reservations add constraint reservations_source_check check (source in ('site', 'manuel'));

-- Une réservation prise au comptoir peut ne pas avoir d'email ni de téléphone.
alter table public.reservations alter column email drop not null;
alter table public.reservations alter column telephone drop not null;

alter table public.reservations drop constraint if exists reservations_paiement_check;
alter table public.reservations add constraint reservations_paiement_check
  check (paiement is null or paiement in ('en_ligne', 'carte', 'especes', 'mixte'));

-- -----------------------------------------------------------------------------
-- 2. Journal des encaissements
-- -----------------------------------------------------------------------------
create table if not exists public.reservation_paiements (
  id                    uuid primary key default gen_random_uuid(),
  reservation_id        uuid not null references public.reservations on delete cascade,
  restaurant_id         uuid not null references public.restaurants on delete cascade,
  montant               numeric(10, 2) not null check (montant > 0),
  moyen                 text not null check (moyen in ('stripe', 'carte', 'especes')),
  note                  text check (char_length(note) <= 200),
  stripe_session_id     text unique,
  stripe_payment_intent text,
  enregistre_par        uuid references auth.users on delete set null,
  enregistre_par_nom    text,
  annule_le             timestamptz,
  annule_par_nom        text,
  created_at            timestamptz not null default now(),
  constraint reservation_paiements_stripe_check check ((moyen = 'stripe') = (stripe_session_id is not null))
);

create index if not exists reservation_paiements_reservation_idx on public.reservation_paiements (reservation_id, created_at);

alter table public.reservation_paiements enable row level security;

-- Lecture seule pour les membres ; toute écriture passe par les fonctions ci-dessous.
revoke all on public.reservation_paiements from anon;
revoke all on public.reservation_paiements from authenticated;
grant select on public.reservation_paiements to authenticated;

drop policy if exists "paiements: lecture membres" on public.reservation_paiements;
create policy "paiements: lecture membres" on public.reservation_paiements
  for select to authenticated using (public.is_restaurant_member(restaurant_id));

-- Somme encaissée (hors saisies annulées).
create or replace function public.montant_encaisse(p_reservation_id uuid)
returns numeric language sql stable security definer set search_path = '' as $$
  select coalesce(sum(p.montant), 0) from public.reservation_paiements p
  where p.reservation_id = p_reservation_id and p.annule_le is null;
$$;
revoke execute on function public.montant_encaisse(uuid) from public;

-- Nom affiché de la personne connectée (pour le journal).
create or replace function public.mon_nom_affiche()
returns text language sql stable security definer set search_path = '' as $$
  select coalesce(
    (select nullif(trim(p.display_name), '') from public.profiles p where p.user_id = auth.uid()),
    (select u.email from auth.users u where u.id = auth.uid()),
    'Équipe'
  );
$$;
revoke execute on function public.mon_nom_affiche() from public;

-- -----------------------------------------------------------------------------
-- Encaissement saisi par l'équipe (carte au TPE ou espèces)
-- -----------------------------------------------------------------------------
create or replace function public.enregistrer_paiement(
  p_reservation_id uuid,
  p_montant        numeric,
  p_moyen          text,
  p_note           text default null
)
returns uuid
language plpgsql security definer set search_path = '' as $$
declare
  r     public.reservations%rowtype;
  v_id  uuid;
  v_reste numeric;
begin
  select * into r from public.reservations where id = p_reservation_id for update;
  if not found or not public.is_restaurant_member(r.restaurant_id) then
    raise exception 'Réservation introuvable' using errcode = '42501';
  end if;
  if r.statut = 'annulee' then
    raise exception 'Cette réservation est annulée' using errcode = '22023';
  end if;
  if p_moyen not in ('carte', 'especes') then
    raise exception 'Moyen de paiement invalide' using errcode = '22023';
  end if;
  v_reste := r.total_indicatif - public.montant_encaisse(r.id);
  if p_montant is null or p_montant <= 0 or p_montant <> round(p_montant, 2) then
    raise exception 'Montant invalide' using errcode = '22023';
  end if;
  if p_montant > v_reste then
    raise exception 'Le montant dépasse le reste à encaisser (% €)', v_reste using errcode = '22023';
  end if;

  insert into public.reservation_paiements
    (reservation_id, restaurant_id, montant, moyen, note, enregistre_par, enregistre_par_nom)
  values
    (r.id, r.restaurant_id, p_montant, p_moyen, nullif(trim(p_note), ''), auth.uid(), public.mon_nom_affiche())
  returning id into v_id;

  -- De l'argent reçu vaut confirmation.
  if r.statut = 'nouvelle' then
    update public.reservations set statut = 'confirmee' where id = r.id;
  end if;
  return v_id;
end $$;

revoke execute on function public.enregistrer_paiement(uuid, numeric, text, text) from public;
grant  execute on function public.enregistrer_paiement(uuid, numeric, text, text) to authenticated;

-- Annulation d'une saisie erronée : la ligne reste visible, barrée.
-- Un paiement Stripe ne s'annule pas ici (remboursement depuis Stripe).
create or replace function public.annuler_paiement(p_paiement_id uuid)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  p public.reservation_paiements%rowtype;
begin
  select * into p from public.reservation_paiements where id = p_paiement_id for update;
  if not found or not public.is_restaurant_member(p.restaurant_id) then
    raise exception 'Paiement introuvable' using errcode = '42501';
  end if;
  if p.moyen = 'stripe' then
    raise exception 'Un paiement en ligne se rembourse depuis Stripe' using errcode = '22023';
  end if;
  if p.annule_le is not null then
    return;
  end if;
  update public.reservation_paiements
     set annule_le = now(), annule_par_nom = public.mon_nom_affiche()
   where id = p.id;
end $$;

revoke execute on function public.annuler_paiement(uuid) from public;
grant  execute on function public.annuler_paiement(uuid) to authenticated;

-- -----------------------------------------------------------------------------
-- Paiement Stripe confirmé (appelé UNIQUEMENT par le serveur, clé service_role,
-- après vérification de la signature du webhook ou lecture de la session Stripe).
-- Idempotent : un même paiement reçu deux fois n'est compté qu'une fois.
-- Renvoie true si le paiement vient d'être enregistré (pour n'envoyer les
-- emails de confirmation qu'une seule fois).
-- -----------------------------------------------------------------------------
create or replace function public.enregistrer_paiement_stripe(
  p_reference      text,
  p_session_id     text,
  p_payment_intent text,
  p_montant        numeric
)
returns boolean
language plpgsql security definer set search_path = '' as $$
declare
  r    public.reservations%rowtype;
  v_id uuid;
begin
  select * into r from public.reservations where reference = p_reference for update;
  if not found then
    raise exception 'Réservation % introuvable', p_reference using errcode = '22023';
  end if;
  if p_montant is null or p_montant <= 0 then
    raise exception 'Montant invalide' using errcode = '22023';
  end if;

  insert into public.reservation_paiements
    (reservation_id, restaurant_id, montant, moyen, stripe_session_id, stripe_payment_intent, enregistre_par_nom)
  values
    (r.id, r.restaurant_id, p_montant, 'stripe', p_session_id, p_payment_intent, 'Paiement en ligne')
  on conflict (stripe_session_id) do nothing
  returning id into v_id;

  if v_id is null then
    return false;
  end if;

  -- Payée en ligne : confirmée d'office (même si elle avait été annulée entre-temps,
  -- l'argent est reçu : l'équipe décidera d'un éventuel remboursement).
  update public.reservations set statut = 'confirmee', paiement = 'en_ligne' where id = r.id;
  return true;
end $$;

revoke execute on function public.enregistrer_paiement_stripe(text, text, text, numeric) from public, anon, authenticated;
grant  execute on function public.enregistrer_paiement_stripe(text, text, text, numeric) to service_role;

-- -----------------------------------------------------------------------------
-- 4. Quota Early Bird (50 places)
-- -----------------------------------------------------------------------------
-- Comptent : toutes les demandes non annulées, sauf les paiements en ligne
-- abandonnés (rien encaissé au bout de 35 min ; la page Stripe expire à 30 min).
create or replace function public.places_early_prises(p_restaurant_id uuid)
returns int language sql stable security definer set search_path = '' as $$
  select coalesce(sum((l ->> 'quantite')::int), 0)::int
  from public.reservations r
  cross join lateral jsonb_array_elements(r.lignes) l
  where r.restaurant_id = p_restaurant_id
    and r.statut <> 'annulee'
    and l ->> 'code' = 'early'
    and not (
      r.paiement = 'en_ligne'
      and r.created_at < now() - interval '35 minutes'
      and public.montant_encaisse(r.id) = 0
    );
$$;
revoke execute on function public.places_early_prises(uuid) from public;

-- Places Early Bird encore disponibles (affichage du formulaire public).
create or replace function public.places_early_restantes(p_restaurant_id uuid)
returns int language sql stable security definer set search_path = '' as $$
  select greatest(0, 50 - public.places_early_prises(p_restaurant_id));
$$;
revoke execute on function public.places_early_restantes(uuid) from public;
grant  execute on function public.places_early_restantes(uuid) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- creer_reservation : accepte « en_ligne » et vérifie le quota Early Bird.
-- Même signature qu'en 00009 (remplacement en place).
-- -----------------------------------------------------------------------------
create or replace function public.creer_reservation(
  p_restaurant_id uuid,
  p_nom           text,
  p_telephone     text,
  p_email         text,
  p_quantites     jsonb,   -- {"early": 2, "normal": 0, "vip": 1}
  p_bouteilles    text[],
  p_boisson       text,
  p_message       text,
  p_paiement      text    default null,  -- 'en_ligne' | 'carte' | 'especes' | 'mixte'
  p_part_especes  numeric default null   -- obligatoire si 'mixte'
)
returns table (ref text, montant numeric)
language plpgsql security definer set search_path = '' as $$
declare
  q_early   int := coalesce((p_quantites ->> 'early')::int, 0);
  q_normal  int := coalesce((p_quantites ->> 'normal')::int, 0);
  q_vip     int := coalesce((p_quantites ->> 'vip')::int, 0);
  v_lignes  jsonb := '[]'::jsonb;
  v_total   numeric := 0;
  v_ref     text;
  v_tel     text := regexp_replace(coalesce(p_telephone, ''), '[^0-9+]', '', 'g');
  v_especes numeric := null;
  v_reste   int;
begin
  if not public.restaurant_is_public(p_restaurant_id) then
    raise exception 'Établissement introuvable' using errcode = '22023';
  end if;
  if q_early not between 0 and 10 or q_normal not between 0 and 10 or q_vip not between 0 and 3 then
    raise exception 'Quantités invalides' using errcode = '22023';
  end if;
  if q_early + q_normal + q_vip = 0 then
    raise exception 'Choisissez au moins une place ou une table' using errcode = '22023';
  end if;
  if coalesce(array_length(p_bouteilles, 1), 0) <> q_vip then
    raise exception 'Une bouteille doit être choisie par Table VIP' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(p_bouteilles) b where b is null or char_length(b) not between 2 and 120) then
    raise exception 'Bouteille invalide' using errcode = '22023';
  end if;
  if char_length(v_tel) not between 10 and 15 then
    raise exception 'Numéro de téléphone invalide' using errcode = '22023';
  end if;
  if coalesce(p_email, '') !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Adresse email invalide' using errcode = '22023';
  end if;
  if p_paiement is not null and p_paiement not in ('en_ligne', 'carte', 'especes', 'mixte') then
    raise exception 'Mode de règlement invalide' using errcode = '22023';
  end if;

  -- Anti-abus : 3 demandes maximum par numéro sur 10 minutes.
  if (select count(*) from public.reservations r
       where r.telephone = v_tel and r.created_at > now() - interval '10 minutes') >= 3 then
    raise exception 'Trop de demandes, réessayez dans quelques minutes' using errcode = '54000';
  end if;

  -- Quota Early Bird : verrou pour que deux demandes simultanées ne dépassent pas 50.
  if q_early > 0 then
    perform pg_advisory_xact_lock(hashtext('early-bird:' || p_restaurant_id::text));
    v_reste := greatest(0, 50 - public.places_early_prises(p_restaurant_id));
    if q_early > v_reste then
      raise exception '%', case when v_reste = 0
        then 'Les places Early Bird sont épuisées : choisissez le tarif normal'
        else format('Il ne reste que %s place(s) Early Bird', v_reste) end
        using errcode = '22023';
    end if;
  end if;

  if q_early > 0 then
    v_lignes := v_lignes || jsonb_build_object('code', 'early', 'nom', 'Prévente Early Bird', 'quantite', q_early, 'prix', 25);
    v_total := v_total + q_early * 25;
  end if;
  if q_normal > 0 then
    v_lignes := v_lignes || jsonb_build_object('code', 'normal', 'nom', 'Tarif normal', 'quantite', q_normal, 'prix', 35);
    v_total := v_total + q_normal * 35;
  end if;
  if q_vip > 0 then
    v_lignes := v_lignes || jsonb_build_object('code', 'vip', 'nom', 'Table VIP (4 personnes)', 'quantite', q_vip, 'prix', 180);
    v_total := v_total + q_vip * 180;
  end if;

  if p_paiement = 'mixte' then
    if p_part_especes is null or p_part_especes <> trunc(p_part_especes)
       or p_part_especes <= 0 or p_part_especes >= v_total then
      raise exception 'Indiquez la part réglée en espèces (inférieure au total)' using errcode = '22023';
    end if;
    v_especes := p_part_especes;
  end if;

  loop
    v_ref := 'NOX-' || (
      select string_agg(substr('23456789ABCDEFGHJKMNPQRSTUVWXYZ', 1 + floor(random() * 31)::int, 1), '')
      from generate_series(1, 5)
    );
    exit when not exists (select 1 from public.reservations r where r.reference = v_ref);
  end loop;

  insert into public.reservations
    (restaurant_id, evenement, reference, nom, telephone, email, lignes, bouteilles, boisson, message,
     total_indicatif, paiement, part_especes)
  values
    (p_restaurant_id, 'reveillon-2027', v_ref, trim(p_nom), v_tel, lower(trim(p_email)), v_lignes,
     coalesce(p_bouteilles, '{}'), nullif(trim(p_boisson), ''), nullif(trim(p_message), ''),
     v_total, p_paiement, v_especes);

  return query select v_ref, v_total;
end $$;

revoke execute on function public.creer_reservation(uuid, text, text, text, jsonb, text[], text, text, text, numeric) from public;
grant  execute on function public.creer_reservation(uuid, text, text, text, jsonb, text[], text, text, text, numeric) to anon, authenticated;

-- -----------------------------------------------------------------------------
-- 3. Réservation ajoutée par l'équipe (téléphone, comptoir) : confirmée d'office.
-- Pas de contrôle de quota : l'équipe décide.
-- -----------------------------------------------------------------------------
create or replace function public.ajouter_reservation(
  p_restaurant_id uuid,
  p_nom           text,
  p_telephone     text,
  p_email         text,
  p_quantites     jsonb,
  p_bouteilles    text[],
  p_message       text,
  p_paiement      text    default null,  -- 'carte' | 'especes' | 'mixte' | null
  p_part_especes  numeric default null
)
returns table (id uuid, ref text, montant numeric)
language plpgsql security definer set search_path = '' as $$
declare
  q_early   int := coalesce((p_quantites ->> 'early')::int, 0);
  q_normal  int := coalesce((p_quantites ->> 'normal')::int, 0);
  q_vip     int := coalesce((p_quantites ->> 'vip')::int, 0);
  v_lignes  jsonb := '[]'::jsonb;
  v_total   numeric := 0;
  v_ref     text;
  v_id      uuid;
  v_tel     text := nullif(regexp_replace(coalesce(p_telephone, ''), '[^0-9+]', '', 'g'), '');
  v_email   text := nullif(lower(trim(coalesce(p_email, ''))), '');
  v_especes numeric := null;
begin
  if not public.is_restaurant_member(p_restaurant_id) then
    raise exception 'Accès refusé' using errcode = '42501';
  end if;
  if char_length(trim(coalesce(p_nom, ''))) not between 2 and 80 then
    raise exception 'Indiquez le nom du client' using errcode = '22023';
  end if;
  if q_early not between 0 and 50 or q_normal not between 0 and 50 or q_vip not between 0 and 10 then
    raise exception 'Quantités invalides' using errcode = '22023';
  end if;
  if q_early + q_normal + q_vip = 0 then
    raise exception 'Choisissez au moins une place ou une table' using errcode = '22023';
  end if;
  if v_tel is not null and char_length(v_tel) not between 6 and 15 then
    raise exception 'Numéro de téléphone invalide' using errcode = '22023';
  end if;
  if v_email is not null and v_email !~* '^[^@\s]+@[^@\s]+\.[^@\s]+$' then
    raise exception 'Adresse email invalide' using errcode = '22023';
  end if;
  if coalesce(array_length(p_bouteilles, 1), 0) > q_vip
     or exists (select 1 from unnest(p_bouteilles) b where b is null or char_length(b) > 120) then
    raise exception 'Bouteilles invalides' using errcode = '22023';
  end if;
  if p_paiement is not null and p_paiement not in ('carte', 'especes', 'mixte') then
    raise exception 'Mode de règlement invalide' using errcode = '22023';
  end if;

  if q_early > 0 then
    v_lignes := v_lignes || jsonb_build_object('code', 'early', 'nom', 'Prévente Early Bird', 'quantite', q_early, 'prix', 25);
    v_total := v_total + q_early * 25;
  end if;
  if q_normal > 0 then
    v_lignes := v_lignes || jsonb_build_object('code', 'normal', 'nom', 'Tarif normal', 'quantite', q_normal, 'prix', 35);
    v_total := v_total + q_normal * 35;
  end if;
  if q_vip > 0 then
    v_lignes := v_lignes || jsonb_build_object('code', 'vip', 'nom', 'Table VIP (4 personnes)', 'quantite', q_vip, 'prix', 180);
    v_total := v_total + q_vip * 180;
  end if;

  if p_paiement = 'mixte' then
    if p_part_especes is null or p_part_especes <> trunc(p_part_especes)
       or p_part_especes <= 0 or p_part_especes >= v_total then
      raise exception 'Indiquez la part réglée en espèces (inférieure au total)' using errcode = '22023';
    end if;
    v_especes := p_part_especes;
  end if;

  loop
    v_ref := 'NOX-' || (
      select string_agg(substr('23456789ABCDEFGHJKMNPQRSTUVWXYZ', 1 + floor(random() * 31)::int, 1), '')
      from generate_series(1, 5)
    );
    exit when not exists (select 1 from public.reservations r where r.reference = v_ref);
  end loop;

  insert into public.reservations
    (restaurant_id, evenement, reference, nom, telephone, email, lignes, bouteilles, message,
     total_indicatif, paiement, part_especes, statut, source)
  values
    (p_restaurant_id, 'reveillon-2027', v_ref, trim(p_nom), v_tel, v_email, v_lignes,
     coalesce(p_bouteilles, '{}'), nullif(trim(p_message), ''),
     v_total, p_paiement, v_especes, 'confirmee', 'manuel')
  returning reservations.id into v_id;

  return query select v_id, v_ref, v_total;
end $$;

revoke execute on function public.ajouter_reservation(uuid, text, text, text, jsonb, text[], text, text, numeric) from public;
grant  execute on function public.ajouter_reservation(uuid, text, text, text, jsonb, text[], text, text, numeric) to authenticated;

commit;

notify pgrst, 'reload schema';
