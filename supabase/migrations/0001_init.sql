-- TrackPulse : schéma Supabase (PostgreSQL). À exécuter dans Supabase > SQL Editor.
-- Principe : chaque ligne porte org_id ; les règles RLS ne montrent que les lignes de l'entreprise de la personne connectée.
-- Les écritures sensibles (créer une entreprise, rejoindre, inviter, changer un rôle) passent par des fonctions (RPC).

-- ========== Entreprises, profils, réglages ==========
create table public.orgs (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 80),
  owner uuid not null references auth.users (id),
  created_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  org_id uuid not null references public.orgs (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 80),
  email text not null,
  role text not null check (role in ('admin', 'member')),
  created_at timestamptz not null default now()
);
create index on public.profiles (org_id);

-- Seuils d'alerte et jours/heures de suivi, communs à toute l'entreprise et appliqués par le serveur.
create table public.org_settings (
  org_id uuid primary key references public.orgs (id) on delete cascade,
  speed_limit int not null default 60 check (speed_limit between 10 and 200),
  battery_limit int not null default 20 check (battery_limit between 5 and 50),
  timezone text not null default 'Africa/Douala',
  work_days int[] not null default '{1,2,3,4,5}', -- 1 = lundi ... 7 = dimanche
  work_start time not null default '00:00',
  work_end time not null default '23:59'
);

-- ========== Fonctions utilitaires ==========
create function public.my_org() returns uuid
language sql stable security definer set search_path = ''
as $$ select org_id from public.profiles where id = auth.uid() $$;

create function public.is_admin() returns boolean
language sql stable security definer set search_path = ''
as $$ select coalesce((select role = 'admin' from public.profiles where id = auth.uid()), false) $$;

create function public.email_confirmed() returns boolean
language sql stable security definer set search_path = ''
as $$ select exists (select 1 from auth.users where id = auth.uid() and email_confirmed_at is not null) $$;

-- Distance en mètres entre deux points (formule de haversine), sans extension.
create function public.dist_m(lat1 double precision, lng1 double precision, lat2 double precision, lng2 double precision)
returns double precision language sql immutable set search_path = ''
as $$ select 12742000 * asin(least(1, sqrt(power(sin(radians(lat2 - lat1) / 2), 2)
  + cos(radians(lat1)) * cos(radians(lat2)) * power(sin(radians(lng2 - lng1) / 2), 2)))) $$;

-- Le suivi des personnes n'est autorisé que les jours et heures de travail de l'entreprise (heure locale).
create function public.tracking_allowed(p_org uuid, p_ts timestamptz) returns boolean
language sql stable security definer set search_path = ''
as $$
  select coalesce((
    select extract(isodow from timezone(s.timezone, p_ts))::int = any (s.work_days)
       and (timezone(s.timezone, p_ts))::time between s.work_start and s.work_end
    from public.org_settings s where s.org_id = p_org
  ), false)
$$;

-- ========== Véhicules, engins et appareils ==========
create table public.vehicles (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default public.my_org() references public.orgs (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  plate text check (char_length(plate) <= 20),
  kind text not null default 'autre' check (kind in ('voiture', 'camion', 'moto', 'engin', 'autre')),
  created_at timestamptz not null default now()
);
create index on public.vehicles (org_id);

create table public.devices (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default public.my_org() references public.orgs (id) on delete cascade,
  owner uuid references auth.users (id) on delete set null, -- vide pour un boîtier GPS monté sur un engin
  vehicle_id uuid references public.vehicles (id) on delete set null,
  name text not null check (char_length(name) between 1 and 60),
  brand text check (char_length(brand) <= 60),
  user_name text check (char_length(user_name) <= 80),
  color text not null default '#0F172A' check (color ~ '^#[0-9a-fA-F]{6}$'),
  kind text not null check (kind in ('phone', 'tablet', 'computer', 'tracker')),
  tracker_id text, -- identifiant (IMEI) d'un boîtier GPS
  status text not null default 'active' check (status in ('active', 'disconnected')),
  pending_action text check (pending_action in ('disconnect', 'delete')),
  lost boolean not null default false,
  consent_at timestamptz, -- date à laquelle la personne suivie a accepté le suivi
  location_state text check (location_state in ('granted', 'denied', 'prompt')),
  lat double precision, lng double precision, accuracy real, speed real, heading real, battery real,
  last_seen timestamptz,
  created_at timestamptz not null default now(),
  unique (org_id, tracker_id)
);
create index on public.devices (org_id);
create index on public.devices (owner);

-- Un membre ne peut modifier que la dernière position, l'état de localisation et sa demande d'action.
create function public.devices_guard() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  if auth.uid() is not null and not public.is_admin() then
    if (new.org_id, new.owner, new.vehicle_id, new.name, new.brand, new.user_name, new.color, new.kind, new.tracker_id, new.status, new.lost, new.consent_at)
       is distinct from
       (old.org_id, old.owner, old.vehicle_id, old.name, old.brand, old.user_name, old.color, old.kind, old.tracker_id, old.status, old.lost, old.consent_at) then
      raise exception 'Modification réservée aux administrateurs';
    end if;
  end if;
  return new;
end $$;
create trigger devices_guard before update on public.devices
for each row execute function public.devices_guard();

-- ========== Historique des positions ==========
create table public.device_positions (
  id bigint generated always as identity primary key,
  org_id uuid not null,
  device_id uuid not null references public.devices (id) on delete cascade,
  t timestamptz not null default now(),
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  accuracy real, speed real, heading real, battery real -- vitesse en m/s, batterie en %
);
create index on public.device_positions (device_id, t desc);
create index on public.device_positions (org_id, t desc);

-- ========== Zones, alertes, journal, invitations ==========
create table public.zones (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null default public.my_org() references public.orgs (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 60),
  lat double precision not null,
  lng double precision not null,
  radius_m int not null check (radius_m between 50 and 50000),
  created_at timestamptz not null default now()
);
create index on public.zones (org_id);

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  org_id uuid not null references public.orgs (id) on delete cascade,
  device_id uuid references public.devices (id) on delete cascade,
  level text not null check (level in ('bad', 'warn')),
  type text not null,
  text text not null check (char_length(text) <= 200),
  bucket timestamptz not null default date_trunc('minute', now()),
  created_at timestamptz not null default now(),
  acked_by uuid references auth.users (id) on delete set null, -- acquittement partagé par toute l'entreprise
  acked_at timestamptz,
  unique (device_id, type, bucket) -- une seule alerte de ce type par minute et par appareil
);
create index on public.alerts (org_id, created_at desc);

create table public.audit_log (
  id bigint generated always as identity primary key,
  org_id uuid not null default public.my_org() references public.orgs (id) on delete cascade,
  actor uuid default auth.uid() references auth.users (id) on delete set null,
  actor_email text,
  action text not null check (char_length(action) between 1 and 80),
  detail text not null default '' check (char_length(detail) <= 200),
  created_at timestamptz not null default now()
);
create index on public.audit_log (org_id, created_at desc);

create table public.invites (
  code text primary key,
  org_id uuid not null default public.my_org() references public.orgs (id) on delete cascade,
  role text not null check (role in ('admin', 'member')),
  created_by uuid default auth.uid() references auth.users (id) on delete set null,
  expires_at timestamptz not null default now() + interval '7 days',
  used_at timestamptz,
  used_by uuid references auth.users (id) on delete set null
);

-- ========== Déclencheurs : contrôle des positions, dernière position, alertes ==========
create function public.positions_before() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare d public.devices;
begin
  select * into d from public.devices where id = new.device_id;
  if d.id is null then raise exception 'appareil inconnu'; end if;
  new.org_id := d.org_id;
  -- Appareil d'une personne (téléphone, tablette) : règles strictes. Un boîtier GPS passe par la fonction serveur « ingest ».
  if auth.uid() is not null then
    if d.owner is distinct from auth.uid() or d.status <> 'active' or d.consent_at is null then
      raise exception 'appareil non autorisé';
    end if;
    if new.t > now() + interval '1 minute' or new.t < now() - interval '6 hours' then
      raise exception 'horodatage refusé';
    end if;
    if not (public.tracking_allowed(d.org_id, now()) and public.tracking_allowed(d.org_id, new.t)) then
      raise exception 'suivi suspendu (hors des jours et heures de travail)';
    end if;
  end if;
  return new;
end $$;
create trigger positions_before before insert on public.device_positions
for each row execute function public.positions_before();

create function public.positions_after() returns trigger
language plpgsql security definer set search_path = ''
as $$
declare
  s public.org_settings; d public.devices; z public.zones; prev public.device_positions;
  was boolean; inside boolean; kmh double precision;
begin
  select * into s from public.org_settings where org_id = new.org_id;
  select * into prev from public.device_positions where device_id = new.device_id and id < new.id order by id desc limit 1;
  update public.devices
     set lat = new.lat, lng = new.lng, accuracy = new.accuracy, speed = new.speed,
         heading = new.heading, battery = new.battery, last_seen = new.t
   where id = new.device_id returning * into d;

  kmh := coalesce(new.speed, 0) * 3.6;
  if kmh > s.speed_limit then
    insert into public.alerts (org_id, device_id, level, type, text)
    values (new.org_id, new.device_id, 'bad', 'speed',
            d.name || ' roule à ' || round(kmh)::int || ' km/h (limite ' || s.speed_limit || ')')
    on conflict do nothing;
  end if;
  if new.battery is not null and new.battery < s.battery_limit
     and (prev.id is null or prev.battery is null or prev.battery >= s.battery_limit) then
    insert into public.alerts (org_id, device_id, level, type, text)
    values (new.org_id, new.device_id, 'warn', 'battery', d.name || ' : batterie à ' || round(new.battery)::int || ' %')
    on conflict do nothing;
  end if;
  if prev.id is not null then
    for z in select * from public.zones where org_id = new.org_id loop
      inside := public.dist_m(new.lat, new.lng, z.lat, z.lng) <= z.radius_m;
      was := public.dist_m(prev.lat, prev.lng, z.lat, z.lng) <= z.radius_m;
      if inside <> was then
        insert into public.alerts (org_id, device_id, level, type, text)
        values (new.org_id, new.device_id, 'warn', 'zone:' || z.id::text,
                d.name || case when inside then ' est entré dans ' else ' a quitté ' end || z.name)
        on conflict do nothing;
      end if;
    end loop;
  end if;
  return null;
end $$;
create trigger positions_after after insert on public.device_positions
for each row execute function public.positions_after();

-- ========== Fonctions (RPC) : comptes et équipe ==========
create function public.create_org(p_company text, p_name text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v_org uuid;
begin
  if auth.uid() is null then raise exception 'non connecté'; end if;
  if exists (select 1 from public.profiles where id = auth.uid()) then raise exception 'compte déjà rattaché'; end if;
  insert into public.orgs (name, owner) values (trim(p_company), auth.uid()) returning id into v_org;
  insert into public.org_settings (org_id) values (v_org);
  insert into public.profiles (id, org_id, name, email, role)
  values (auth.uid(), v_org, trim(p_name), (select email from auth.users where id = auth.uid()), 'admin');
  return v_org;
end $$;

create function public.join_org(p_code text, p_name text) returns uuid
language plpgsql security definer set search_path = ''
as $$
declare v public.invites;
begin
  if auth.uid() is null then raise exception 'non connecté'; end if;
  if exists (select 1 from public.profiles where id = auth.uid()) then raise exception 'compte déjà rattaché'; end if;
  select * into v from public.invites where code = upper(trim(p_code)) for update;
  if v.code is null or v.used_at is not null or v.expires_at < now() then raise exception 'invitation invalide'; end if;
  insert into public.profiles (id, org_id, name, email, role)
  values (auth.uid(), v.org_id, trim(p_name), (select email from auth.users where id = auth.uid()), v.role);
  update public.invites set used_at = now(), used_by = auth.uid() where code = v.code;
  return v.org_id;
end $$;

create function public.create_invite(p_role text) returns text
language plpgsql security definer set search_path = ''
as $$
declare v_code text;
begin
  if not public.is_admin() then raise exception 'réservé aux administrateurs'; end if;
  if p_role not in ('admin', 'member') then raise exception 'rôle invalide'; end if;
  v_code := upper(substr(replace(gen_random_uuid()::text, '-', ''), 1, 10));
  insert into public.invites (code, org_id, role) values (v_code, public.my_org(), p_role);
  return v_code;
end $$;

create function public.set_member_role(p_user uuid, p_role text) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'réservé aux administrateurs'; end if;
  if p_user = auth.uid() then raise exception 'impossible pour vous-même'; end if;
  if p_role not in ('admin', 'member') then raise exception 'rôle invalide'; end if;
  update public.profiles set role = p_role where id = p_user and org_id = public.my_org();
end $$;

create function public.remove_member(p_user uuid) returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.is_admin() then raise exception 'réservé aux administrateurs'; end if;
  if p_user = auth.uid() then raise exception 'impossible pour vous-même'; end if;
  delete from public.profiles where id = p_user and org_id = public.my_org();
end $$;

-- Droit à l'effacement : refuse si la personne est le dernier administrateur de son entreprise.
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if public.is_admin()
     and (select count(*) from public.profiles where org_id = public.my_org() and role = 'admin') = 1
     and (select count(*) from public.profiles where org_id = public.my_org()) > 1 then
    raise exception 'Vous êtes le dernier administrateur : nommez-en un autre d''abord';
  end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ========== Sécurité : RLS (une entreprise ne voit jamais les données d'une autre) ==========
alter table public.orgs enable row level security;
alter table public.profiles enable row level security;
alter table public.org_settings enable row level security;
alter table public.vehicles enable row level security;
alter table public.devices enable row level security;
alter table public.device_positions enable row level security;
alter table public.zones enable row level security;
alter table public.alerts enable row level security;
alter table public.audit_log enable row level security;
alter table public.invites enable row level security;

create policy orgs_select on public.orgs for select to authenticated
  using (id = (select public.my_org()));
create policy orgs_update on public.orgs for update to authenticated
  using (id = (select public.my_org()) and (select public.is_admin()))
  with check (id = (select public.my_org()));

create policy profiles_select on public.profiles for select to authenticated
  using (id = (select auth.uid()) or (org_id = (select public.my_org()) and (select public.is_admin())));

create policy settings_select on public.org_settings for select to authenticated
  using (org_id = (select public.my_org()));
create policy settings_update on public.org_settings for update to authenticated
  using (org_id = (select public.my_org()) and (select public.is_admin()))
  with check (org_id = (select public.my_org()));

create policy vehicles_select on public.vehicles for select to authenticated
  using (org_id = (select public.my_org()));
create policy vehicles_write on public.vehicles for all to authenticated
  using (org_id = (select public.my_org()) and (select public.is_admin()))
  with check (org_id = (select public.my_org()) and (select public.is_admin()));

create policy devices_select on public.devices for select to authenticated
  using (org_id = (select public.my_org()) and ((select public.is_admin()) or owner = (select auth.uid())));
create policy devices_insert on public.devices for insert to authenticated
  with check (org_id = (select public.my_org()) and (select public.email_confirmed())
    and ((select public.is_admin())
         or (owner = (select auth.uid()) and consent_at is not null and kind in ('phone', 'tablet', 'computer'))));
create policy devices_update on public.devices for update to authenticated
  using (org_id = (select public.my_org()) and ((select public.is_admin()) or owner = (select auth.uid())))
  with check (org_id = (select public.my_org()) and ((select public.is_admin()) or owner = (select auth.uid())));
create policy devices_delete on public.devices for delete to authenticated
  using (org_id = (select public.my_org()) and (select public.is_admin()));

create policy positions_select on public.device_positions for select to authenticated
  using (org_id = (select public.my_org()) and ((select public.is_admin())
    or exists (select 1 from public.devices d where d.id = device_id and d.owner = (select auth.uid()))));
create policy positions_insert on public.device_positions for insert to authenticated
  with check (org_id = (select public.my_org()));

create policy zones_select on public.zones for select to authenticated
  using (org_id = (select public.my_org()));
create policy zones_write on public.zones for all to authenticated
  using (org_id = (select public.my_org()) and (select public.is_admin()))
  with check (org_id = (select public.my_org()) and (select public.is_admin()));

create policy alerts_select on public.alerts for select to authenticated
  using (org_id = (select public.my_org()) and (select public.is_admin()));
create policy alerts_ack on public.alerts for update to authenticated
  using (org_id = (select public.my_org()) and (select public.is_admin()))
  with check (org_id = (select public.my_org()));

create policy audit_select on public.audit_log for select to authenticated
  using (org_id = (select public.my_org()) and (select public.is_admin()));
create policy audit_insert on public.audit_log for insert to authenticated
  with check (org_id = (select public.my_org()) and actor = (select auth.uid()));

create policy invites_select on public.invites for select to authenticated
  using (org_id = (select public.my_org()) and (select public.is_admin()));
create policy invites_delete on public.invites for delete to authenticated
  using (org_id = (select public.my_org()) and (select public.is_admin()));

-- Droits sur les colonnes : le journal ne se modifie jamais, les alertes ne s'acquittent que par deux colonnes.
revoke all on public.orgs, public.profiles, public.org_settings, public.vehicles, public.devices, public.device_positions,
  public.zones, public.alerts, public.audit_log, public.invites from anon;
revoke update, delete on public.audit_log from authenticated;
revoke update, delete on public.device_positions from authenticated;
revoke insert, update, delete on public.profiles from authenticated;
revoke insert, delete on public.orgs from authenticated;
revoke insert, delete on public.org_settings from authenticated;
revoke insert, delete on public.alerts from authenticated;
revoke insert, update on public.invites from authenticated;
revoke update on public.orgs from authenticated;
grant update (name) on public.orgs to authenticated;
revoke update on public.alerts from authenticated;
grant update (acked_by, acked_at) on public.alerts to authenticated;

-- Les fonctions ne sont appelables que par une personne connectée.
revoke all on function public.my_org(), public.is_admin(), public.email_confirmed(), public.tracking_allowed(uuid, timestamptz),
  public.create_org(text, text), public.join_org(text, text), public.create_invite(text),
  public.set_member_role(uuid, text), public.remove_member(uuid), public.delete_my_account() from public, anon;
grant execute on function public.my_org(), public.is_admin(), public.email_confirmed(),
  public.create_org(text, text), public.join_org(text, text), public.create_invite(text),
  public.set_member_role(uuid, text), public.remove_member(uuid), public.delete_my_account() to authenticated;

-- Temps réel : chaque abonné ne reçoit que les lignes autorisées par les règles ci-dessus.
alter publication supabase_realtime add table public.devices, public.alerts;

-- Conservation de l'historique (durée à définir par l'entreprise), avec l'extension pg_cron :
-- select cron.schedule('purge-positions', '0 3 * * *', $$ delete from public.device_positions where t < now() - interval '90 days' $$);
