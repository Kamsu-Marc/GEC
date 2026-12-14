-- ETAPE 2 - FICHIER B : cycle de vie du courrier, historique, echeances,
-- alertes, confirmation de decharge, vues KPI.
-- A executer APRES le fichier A.

-- =====================================================================
-- 1. Nouvelles colonnes sur courriers
-- =====================================================================
alter table public.courriers
  add column if not exists echeance          timestamptz,
  add column if not exists date_traitement   timestamptz,
  add column if not exists date_archivage    timestamptz,
  add column if not exists decharge_methode  text;

-- La contrainte de decharge doit accepter les nouveaux statuts :
-- tout statut autre que 'recu' suppose une decharge deja enregistree.
alter table public.courriers drop constraint if exists check_decharge_coherence;
alter table public.courriers add constraint check_decharge_coherence check (
  statut = 'recu'
  or (decharge_par_id is not null
      and decharge_par_nom is not null
      and date_distribution is not null)
);

-- =====================================================================
-- 2. Delais par type de courrier (echeance)
-- =====================================================================
create table if not exists public.delais_types (
  type          text primary key,
  delai_heures  integer not null check (delai_heures > 0)
);

insert into public.delais_types (type, delai_heures) values
  ('administratif', 72),
  ('financier',     48),
  ('technique',     96)
on conflict (type) do nothing;

alter table public.delais_types enable row level security;

drop policy if exists "delais_lecture" on public.delais_types;
create policy "delais_lecture" on public.delais_types
  for select to authenticated using (true);

drop policy if exists "delais_admin_modifie" on public.delais_types;
create policy "delais_admin_modifie" on public.delais_types
  for update to authenticated
  using ((select m.role from public.mon_role_et_site() m) = 'admin')
  with check ((select m.role from public.mon_role_et_site() m) = 'admin');

grant select, update on public.delais_types to authenticated;

-- L'echeance est calculee cote serveur a l'enregistrement du courrier.
create or replace function public.trg_calculer_echeance()
returns trigger language plpgsql security definer set search_path = public as $$
declare v_heures integer;
begin
  select d.delai_heures into v_heures from public.delais_types d where d.type = new.type;
  new.echeance := coalesce(new.date_reception, now())
                  + make_interval(hours => coalesce(v_heures, 72));
  return new;
end $$;

drop trigger if exists trigger_echeance_courriers on public.courriers;
create trigger trigger_echeance_courriers
  before insert on public.courriers
  for each row execute function public.trg_calculer_echeance();

-- Courriers existants
update public.courriers c
set echeance = c.date_reception
               + make_interval(hours => coalesce(
                   (select d.delai_heures from public.delais_types d where d.type = c.type), 72))
where c.echeance is null;

-- =====================================================================
-- 3. Historique des statuts
-- =====================================================================
create table if not exists public.historique_statuts (
  id             uuid primary key default gen_random_uuid(),
  courrier_id    uuid not null references public.courriers(id) on delete cascade,
  ancien_statut  public.statut_courrier,
  nouveau_statut public.statut_courrier not null,
  acteur_id      uuid references public.utilisateurs(id) on delete restrict,
  acteur_nom     text not null,
  acteur_role    text not null,
  date_action    timestamptz not null default now(),
  methode        text,
  commentaire    text
);

create index if not exists idx_historique_courrier
  on public.historique_statuts (courrier_id, date_action);

alter table public.historique_statuts enable row level security;

drop policy if exists "historique_lecture_site" on public.historique_statuts;
create policy "historique_lecture_site" on public.historique_statuts
  for select to authenticated
  using (
    exists (
      select 1 from public.courriers c
      where c.id = historique_statuts.courrier_id
        and (
          c.site_id = (select m.site_id from public.mon_role_et_site() m)
          or (select m.role from public.mon_role_et_site() m) = 'pdg'
        )
    )
  );

-- Lecture seule pour les utilisateurs : les ecritures passent uniquement
-- par le trigger et les fonctions ci-dessous.
revoke insert, update, delete on public.historique_statuts from authenticated;
grant select on public.historique_statuts to authenticated;

-- Profil de l'utilisateur connecte (actif uniquement)
create or replace function public.mon_profil()
returns table (id uuid, nom text, role public.role_utilisateur, site_id uuid, service_id uuid)
language sql stable security definer set search_path = public as $$
  select u.id, u.nom, u.role, u.site_id, u.service_id
  from public.utilisateurs u
  where u.auth_user_id = auth.uid() and u.actif
$$;

-- Trace automatique de chaque creation / changement de statut
create or replace function public.trg_historique_statut()
returns trigger language plpgsql security definer set search_path = public as $$
declare
  v_id uuid; v_nom text; v_role text;
begin
  select u.id, u.nom, u.role::text into v_id, v_nom, v_role
  from public.utilisateurs u where u.auth_user_id = auth.uid();

  if tg_op = 'INSERT' then
    insert into public.historique_statuts
      (courrier_id, ancien_statut, nouveau_statut, acteur_id, acteur_nom, acteur_role, date_action, commentaire)
    values
      (new.id, null, new.statut,
       coalesce(v_id, new.agent_id), coalesce(v_nom, new.agent_nom), coalesce(v_role, 'agent'),
       new.date_reception, 'Mail registered');
  elsif new.statut is distinct from old.statut then
    if v_id is null then
      -- Console SQL (role postgres) uniquement : acteur clairement etiquete
      v_nom := 'Database administrator'; v_role := 'admin';
    end if;
    insert into public.historique_statuts
      (courrier_id, ancien_statut, nouveau_statut, acteur_id, acteur_nom, acteur_role, methode, commentaire)
    values
      (new.id, old.statut, new.statut, v_id, v_nom, v_role,
       nullif(current_setting('app.methode', true), ''),
       nullif(current_setting('app.commentaire', true), ''));
  end if;
  return null;
end $$;

drop trigger if exists trigger_historique_courriers on public.courriers;
create trigger trigger_historique_courriers
  after insert or update of statut on public.courriers
  for each row execute function public.trg_historique_statut();

-- Historique des courriers deja presents
insert into public.historique_statuts
  (courrier_id, ancien_statut, nouveau_statut, acteur_id, acteur_nom, acteur_role, date_action, commentaire)
select c.id, null, 'recu', c.agent_id, c.agent_nom, 'agent', c.date_reception, 'Mail registered'
from public.courriers c
where not exists (select 1 from public.historique_statuts h where h.courrier_id = c.id);

insert into public.historique_statuts
  (courrier_id, ancien_statut, nouveau_statut, acteur_id, acteur_nom, acteur_role, date_action, commentaire)
select c.id, 'recu', 'distribue', c.decharge_par_id, c.decharge_par_nom, 'responsable',
       c.date_distribution, 'Receipt confirmed'
from public.courriers c
where c.statut <> 'recu' and c.decharge_par_id is not null
  and not exists (select 1 from public.historique_statuts h
                  where h.courrier_id = c.id and h.nouveau_statut = 'distribue');

-- =====================================================================
-- 4. Actions du cycle de vie (appelees par l'application)
-- =====================================================================

-- 4a. Decharge : le responsable confirme la reception.
-- La reconfirmation du mot de passe cote application cree une session
-- toute neuve ; la fonction refuse si le jeton a plus de 2 minutes.
create or replace function public.decharger_courrier(p_courrier_id uuid)
returns void language plpgsql security definer set search_path = public as $$
declare p record; c record; v_iat bigint;
begin
  select * into p from public.mon_profil();
  if not found or p.role <> 'responsable' then raise exception 'not_allowed'; end if;

  select * into c from public.courriers where id = p_courrier_id for update;
  if not found then raise exception 'mail_not_found'; end if;

  if not exists (select 1 from public.courrier_services cs
                 where cs.courrier_id = c.id and cs.service_id = p.service_id) then
    raise exception 'not_your_department';
  end if;
  if c.statut <> 'recu' then raise exception 'already_delivered'; end if;

  v_iat := (auth.jwt() ->> 'iat')::bigint;
  if v_iat is null or extract(epoch from now()) - v_iat > 120 then
    raise exception 'reauth_required';
  end if;

  perform set_config('app.methode', 'password_reentry', true);
  perform set_config('app.commentaire', 'Receipt confirmed by password re-entry', true);

  update public.courriers
  set statut = 'distribue',
      decharge_par_id = p.id,
      decharge_par_nom = p.nom,
      date_distribution = now(),
      decharge_methode = 'password_reentry'
  where id = c.id;
end $$;

-- 4b. Changement de statut : distribue -> en_cours -> traite -> archive
create or replace function public.changer_statut(
  p_courrier_id uuid, p_nouveau text, p_commentaire text default null)
returns void language plpgsql security definer set search_path = public as $$
declare p record; c record; v_new public.statut_courrier;
begin
  select * into p from public.mon_profil();
  if not found or p.role not in ('responsable', 'raf') then raise exception 'not_allowed'; end if;

  begin
    v_new := p_nouveau::public.statut_courrier;
  exception when invalid_text_representation then
    raise exception 'invalid_status';
  end;

  select * into c from public.courriers where id = p_courrier_id for update;
  if not found then raise exception 'mail_not_found'; end if;

  if p.role = 'responsable' then
    if not exists (select 1 from public.courrier_services cs
                   where cs.courrier_id = c.id and cs.service_id = p.service_id) then
      raise exception 'not_your_department';
    end if;
  else  -- RAF : uniquement l'archivage, sur son site
    if c.site_id is distinct from p.site_id or v_new <> 'archive' then
      raise exception 'not_allowed';
    end if;
  end if;

  if not (
       (c.statut = 'distribue' and v_new in ('en_cours', 'traite'))
    or (c.statut = 'en_cours'  and v_new = 'traite')
    or (c.statut = 'traite'    and v_new = 'archive')
  ) then
    raise exception 'invalid_transition';
  end if;

  perform set_config('app.methode', 'manual', true);
  perform set_config('app.commentaire', coalesce(p_commentaire, ''), true);

  update public.courriers
  set statut = v_new,
      date_traitement = case when v_new = 'traite'  then now() else date_traitement end,
      date_archivage  = case when v_new = 'archive' then now() else date_archivage end
  where id = c.id;
end $$;

-- 4c. Transfert vers un autre service du meme site
create or replace function public.transferer_courrier(
  p_courrier_id uuid, p_service_id uuid, p_motif text default null)
returns void language plpgsql security definer set search_path = public as $$
declare p record; c record; v_old text; v_new text; v_site uuid; v_actif boolean;
begin
  select * into p from public.mon_profil();
  if not found or p.role <> 'responsable' then raise exception 'not_allowed'; end if;

  select * into c from public.courriers where id = p_courrier_id for update;
  if not found then raise exception 'mail_not_found'; end if;

  if not exists (select 1 from public.courrier_services cs
                 where cs.courrier_id = c.id and cs.service_id = p.service_id) then
    raise exception 'not_your_department';
  end if;
  if c.statut not in ('distribue', 'en_cours') then raise exception 'invalid_transition'; end if;
  if p_service_id = p.service_id then raise exception 'same_department'; end if;

  select s.nom, s.site_id, s.actif into v_new, v_site, v_actif
  from public.services s where s.id = p_service_id;
  if v_new is null or not v_actif or v_site is distinct from c.site_id then
    raise exception 'invalid_department';
  end if;
  select s.nom into v_old from public.services s where s.id = p.service_id;

  delete from public.courrier_services
  where courrier_id = c.id and service_id = p.service_id;
  insert into public.courrier_services (courrier_id, service_id)
  values (c.id, p_service_id) on conflict do nothing;

  insert into public.historique_statuts
    (courrier_id, ancien_statut, nouveau_statut, acteur_id, acteur_nom, acteur_role, methode, commentaire)
  values
    (c.id, c.statut, c.statut, p.id, p.nom, 'responsable', 'transfer',
     'Transferred from ' || v_old || ' to ' || v_new
       || coalesce(': ' || nullif(p_motif, ''), ''));
end $$;

revoke all on function public.decharger_courrier(uuid) from public, anon;
revoke all on function public.changer_statut(uuid, text, text) from public, anon;
revoke all on function public.transferer_courrier(uuid, uuid, text) from public, anon;
revoke all on function public.mon_profil() from public, anon;
grant execute on function public.decharger_courrier(uuid) to authenticated;
grant execute on function public.changer_statut(uuid, text, text) to authenticated;
grant execute on function public.transferer_courrier(uuid, uuid, text) to authenticated;
grant execute on function public.mon_profil() to authenticated;

-- =====================================================================
-- 5. Alertes
-- =====================================================================
create table if not exists public.alertes (
  id            uuid primary key default gen_random_uuid(),
  courrier_id   uuid not null references public.courriers(id) on delete cascade,
  site_id       uuid references public.sites(id),
  type          text not null check (type in ('non_distribue', 'echeance_depassee')),
  message       text not null,
  created_at    timestamptz not null default now(),
  lue_at        timestamptz,
  lue_par       uuid references public.utilisateurs(id),
  email_envoye  boolean not null default false,
  unique (courrier_id, type)
);

alter table public.alertes enable row level security;

drop policy if exists "alertes_lecture" on public.alertes;
create policy "alertes_lecture" on public.alertes
  for select to authenticated
  using (
    (select m.role from public.mon_role_et_site() m) = 'pdg'
    or ((select m.role from public.mon_role_et_site() m) = 'raf'
        and site_id = (select m.site_id from public.mon_role_et_site() m))
  );

drop policy if exists "alertes_marquer_lue" on public.alertes;
create policy "alertes_marquer_lue" on public.alertes
  for update to authenticated
  using ((select m.role from public.mon_role_et_site() m) = 'raf'
         and site_id = (select m.site_id from public.mon_role_et_site() m))
  with check ((select m.role from public.mon_role_et_site() m) = 'raf'
         and site_id = (select m.site_id from public.mon_role_et_site() m));

revoke all on public.alertes from authenticated;
grant select on public.alertes to authenticated;
grant update (lue_at, lue_par) on public.alertes to authenticated;

-- Cree les alertes manquantes (sans doublon). Retourne le nombre cree.
create or replace function public.generer_alertes()
returns integer language plpgsql security definer set search_path = public as $$
declare n1 integer; n2 integer;
begin
  with ins as (
    insert into public.alertes (courrier_id, site_id, type, message)
    select c.id, c.site_id, 'non_distribue', 'Not delivered after 48 hours: ' || c.cotation
    from public.courriers c
    where c.statut = 'recu' and c.date_reception < now() - interval '48 hours'
    on conflict (courrier_id, type) do nothing
    returning 1)
  select count(*) into n1 from ins;

  with ins as (
    insert into public.alertes (courrier_id, site_id, type, message)
    select c.id, c.site_id, 'echeance_depassee', 'Deadline passed: ' || c.cotation
    from public.courriers c
    where c.statut in ('recu', 'distribue', 'en_cours') and c.echeance < now()
    on conflict (courrier_id, type) do nothing
    returning 1)
  select count(*) into n2 from ins;

  return n1 + n2;
end $$;

revoke all on function public.generer_alertes() from public, anon;
grant execute on function public.generer_alertes() to authenticated;

-- =====================================================================
-- 6. Vues KPI (security_invoker : elles respectent les droits de l'utilisateur)
-- =====================================================================
create or replace view public.vue_kpi_sites with (security_invoker = true) as
select
  s.id   as site_id,
  s.nom  as site_nom,
  count(c.id)                                         as total,
  count(c.id) filter (where c.statut = 'recu')        as recus,
  count(c.id) filter (where c.statut = 'distribue')   as distribues,
  count(c.id) filter (where c.statut = 'en_cours')    as en_cours,
  count(c.id) filter (where c.statut = 'traite')      as traites,
  count(c.id) filter (where c.statut = 'archive')     as archives,
  count(c.id) filter (where c.statut in ('recu', 'distribue', 'en_cours')
                      and c.echeance < now())         as en_retard,
  round(avg(extract(epoch from (c.date_distribution - c.date_reception)) / 3600)::numeric, 1)
                                                      as delai_moyen_distribution_h,
  round(avg(extract(epoch from (c.date_traitement - c.date_reception)) / 3600)::numeric, 1)
                                                      as delai_moyen_traitement_h
from public.sites s
left join public.courriers c on c.site_id = s.id
group by s.id, s.nom;

create or replace view public.vue_kpi_services with (security_invoker = true) as
select
  sv.id      as service_id,
  sv.nom     as service_nom,
  sv.site_id as site_id,
  count(c.id)                                         as total,
  count(c.id) filter (where c.statut = 'recu')        as recus,
  count(c.id) filter (where c.statut = 'distribue')   as distribues,
  count(c.id) filter (where c.statut = 'en_cours')    as en_cours,
  count(c.id) filter (where c.statut = 'traite')      as traites,
  count(c.id) filter (where c.statut = 'archive')     as archives,
  count(c.id) filter (where c.statut in ('recu', 'distribue', 'en_cours')
                      and c.echeance < now())         as en_retard,
  round(avg(extract(epoch from (c.date_traitement - c.date_reception)) / 3600)::numeric, 1)
                                                      as delai_moyen_traitement_h
from public.services sv
left join public.courrier_services cs on cs.service_id = sv.id
left join public.courriers c on c.id = cs.courrier_id
group by sv.id, sv.nom, sv.site_id;

grant select on public.vue_kpi_sites, public.vue_kpi_services to authenticated;
