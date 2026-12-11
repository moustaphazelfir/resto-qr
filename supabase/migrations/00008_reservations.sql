-- =============================================================================
-- MIGRATION 00008 : Demandes de réservation (Réveillon), sans paiement en ligne
-- =============================================================================
-- À exécuter UNE FOIS dans Supabase > SQL Editor (après 00007). Idempotent.
--
-- Le client remplit un formulaire public ; la demande est enregistrée ici (rien
-- n'est perdu même si un email échoue), puis le NOX la reçoit par email / SMS
-- et recontacte le client pour confirmer et convenir du règlement.
--
-- Sécurité : le public ne lit ni n'écrit jamais la table directement. Il passe
-- par la fonction creer_reservation(), qui valide tout et recalcule les prix
-- côté serveur. Seuls les membres de l'établissement voient les demandes.
-- =============================================================================

begin;

create table if not exists public.reservations (
  id              uuid primary key default gen_random_uuid(),
  restaurant_id   uuid not null references public.restaurants on delete cascade,
  evenement       text not null,
  reference       text not null unique,
  nom             text not null check (char_length(nom) between 2 and 80),
  telephone       text not null check (char_length(telephone) between 6 and 25),
  email           text not null check (char_length(email) <= 120 and email ~* '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  lignes          jsonb not null,               -- [{code, nom, quantite, prix}]
  bouteilles      text[] not null default '{}', -- une bouteille par Table VIP
  boisson         text check (char_length(boisson) <= 120),
  message         text check (char_length(message) <= 600),
  total_indicatif numeric(10, 2) not null check (total_indicatif >= 0),
  statut          text not null default 'nouvelle' check (statut in ('nouvelle', 'confirmee', 'annulee')),
  created_at      timestamptz not null default now()
);

create index if not exists reservations_restaurant_idx on public.reservations (restaurant_id, created_at desc);
create index if not exists reservations_telephone_idx  on public.reservations (telephone, created_at desc);

alter table public.reservations enable row level security;

-- Aucun accès direct pour le public ; lecture + changement de statut pour les membres.
revoke all on public.reservations from anon;
revoke all on public.reservations from authenticated;
grant select on public.reservations to authenticated;
grant update (statut) on public.reservations to authenticated;

drop policy if exists "reservations: lecture membres" on public.reservations;
create policy "reservations: lecture membres" on public.reservations
  for select to authenticated using (public.is_restaurant_member(restaurant_id));

drop policy if exists "reservations: statut membres" on public.reservations;
create policy "reservations: statut membres" on public.reservations
  for update to authenticated
  using (public.is_restaurant_member(restaurant_id))
  with check (public.is_restaurant_member(restaurant_id));

-- -----------------------------------------------------------------------------
-- Création d'une demande (appelée par la route serveur /api/reservations).
-- Les tarifs sont ceux de l'affiche, recalculés ici : un client ne peut pas
-- envoyer un prix de son choix.
-- -----------------------------------------------------------------------------
create or replace function public.creer_reservation(
  p_restaurant_id uuid,
  p_nom           text,
  p_telephone     text,
  p_email         text,
  p_quantites     jsonb,   -- {"early": 2, "normal": 0, "vip": 1}
  p_bouteilles    text[],
  p_boisson       text,
  p_message       text
)
returns table (ref text, montant numeric)
language plpgsql security definer set search_path = '' as $$
declare
  q_early  int := coalesce((p_quantites ->> 'early')::int, 0);
  q_normal int := coalesce((p_quantites ->> 'normal')::int, 0);
  q_vip    int := coalesce((p_quantites ->> 'vip')::int, 0);
  v_lignes jsonb := '[]'::jsonb;
  v_total  numeric := 0;
  v_ref    text;
  v_tel    text := regexp_replace(coalesce(p_telephone, ''), '[^0-9+]', '', 'g');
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

  -- Anti-abus : 3 demandes maximum par numéro sur 10 minutes.
  if (select count(*) from public.reservations r
       where r.telephone = v_tel and r.created_at > now() - interval '10 minutes') >= 3 then
    raise exception 'Trop de demandes, réessayez dans quelques minutes' using errcode = '54000';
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

  -- Référence courte et lisible au téléphone : NOX-XXXXX (sans 0/O ni 1/I).
  loop
    v_ref := 'NOX-' || (
      select string_agg(substr('23456789ABCDEFGHJKMNPQRSTUVWXYZ', 1 + floor(random() * 31)::int, 1), '')
      from generate_series(1, 5)
    );
    exit when not exists (select 1 from public.reservations r where r.reference = v_ref);
  end loop;

  insert into public.reservations
    (restaurant_id, evenement, reference, nom, telephone, email, lignes, bouteilles, boisson, message, total_indicatif)
  values
    (p_restaurant_id, 'reveillon-2027', v_ref, trim(p_nom), v_tel, lower(trim(p_email)), v_lignes,
     coalesce(p_bouteilles, '{}'), nullif(trim(p_boisson), ''), nullif(trim(p_message), ''), v_total);

  return query select v_ref, v_total;
end $$;

revoke execute on function public.creer_reservation(uuid, text, text, text, jsonb, text[], text, text) from public;
grant  execute on function public.creer_reservation(uuid, text, text, text, jsonb, text[], text, text) to anon, authenticated;

commit;
