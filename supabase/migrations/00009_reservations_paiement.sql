-- =============================================================================
-- MIGRATION 00009 : Mode de règlement annoncé dans une demande de réservation
-- =============================================================================
-- À exécuter UNE FOIS dans Supabase > SQL Editor (après 00008). Idempotent.
--
-- Le client indique comment il réglera le soir même : carte, espèces, ou les
-- deux (avec la part en espèces). Aucun paiement en ligne.
--
-- Compatible avec la version du site déjà en ligne : les deux nouveaux
-- paramètres de creer_reservation() sont facultatifs. Exécutez donc cette
-- migration AVANT de mettre en ligne la nouvelle version du site.
-- =============================================================================

begin;

alter table public.reservations
  add column if not exists paiement text,
  add column if not exists part_especes numeric(10, 2);

alter table public.reservations drop constraint if exists reservations_paiement_check;
alter table public.reservations add constraint reservations_paiement_check
  check (paiement is null or paiement in ('carte', 'especes', 'mixte'));

-- Une part en espèces n'a de sens que pour un règlement partagé, et reste sous le total.
alter table public.reservations drop constraint if exists reservations_part_especes_check;
alter table public.reservations add constraint reservations_part_especes_check
  check (part_especes is null or (paiement = 'mixte' and part_especes > 0 and part_especes < total_indicatif));

-- L'ancienne signature (8 paramètres) est remplacée par celle-ci (10 paramètres,
-- les 2 derniers facultatifs).
drop function if exists public.creer_reservation(uuid, text, text, text, jsonb, text[], text, text);

create or replace function public.creer_reservation(
  p_restaurant_id uuid,
  p_nom           text,
  p_telephone     text,
  p_email         text,
  p_quantites     jsonb,   -- {"early": 2, "normal": 0, "vip": 1}
  p_bouteilles    text[],
  p_boisson       text,
  p_message       text,
  p_paiement      text    default null,  -- 'carte' | 'especes' | 'mixte'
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
  if p_paiement is not null and p_paiement not in ('carte', 'especes', 'mixte') then
    raise exception 'Mode de règlement invalide' using errcode = '22023';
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

  -- Règlement partagé : la part en espèces est en euros entiers, sous le total.
  if p_paiement = 'mixte' then
    if p_part_especes is null or p_part_especes <> trunc(p_part_especes)
       or p_part_especes <= 0 or p_part_especes >= v_total then
      raise exception 'Indiquez la part réglée en espèces (inférieure au total)' using errcode = '22023';
    end if;
    v_especes := p_part_especes;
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

commit;

-- Prise en compte immédiate de la nouvelle signature par l'API Supabase.
notify pgrst, 'reload schema';
