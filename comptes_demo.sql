-- Comptes de demo dans le site TEST (base locale). Mot de passe : 123456
do $$
declare
  v_site uuid; v_serv uuid; v_id uuid; r record;
begin
  select id into v_site from public.sites where code_court = 'TEST';
  if v_site is null then raise exception 'Site TEST introuvable'; end if;

  select id into v_serv from public.services where site_id = v_site and nom = 'IT';
  if v_serv is null then
    insert into public.services (site_id, nom) values (v_site, 'IT') returning id into v_serv;
  end if;

  for r in select * from (values
    ('agent.demo@test.com', 'Agent Demo',       'agent'),
    ('resp.demo@test.com',  'Responsable Demo', 'responsable'),
    ('raf.demo@test.com',   'RAF Demo',         'raf'),
    ('pdg.demo@test.com',   'PDG Demo',         'pdg')
  ) as t(email, nom, role)
  loop
    continue when exists (select 1 from auth.users where email = r.email);
    v_id := gen_random_uuid();

    insert into auth.users (instance_id, id, aud, role, email, encrypted_password,
      email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at,
      confirmation_token, recovery_token, email_change, email_change_token_new)
    values ('00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
      r.email, extensions.crypt('123456', extensions.gen_salt('bf')), now(),
      '{"provider":"email","providers":["email"]}', '{}', now(), now(), '', '', '', '');

    insert into auth.identities (id, user_id, provider_id, provider, identity_data,
      last_sign_in_at, created_at, updated_at)
    values (gen_random_uuid(), v_id, v_id::text, 'email',
      jsonb_build_object('sub', v_id::text, 'email', r.email, 'email_verified', true),
      now(), now(), now());

    insert into public.utilisateurs (nom, role, site_id, service_id, auth_user_id, must_change_password)
    values (r.nom, r.role::public.role_utilisateur,
      case when r.role = 'pdg' then null else v_site end,
      case when r.role = 'responsable' then v_serv else null end,
      v_id, false);
  end loop;
end $$;

select a.email, u.nom, u.role, to_jsonb(s)->>'nom' as site
from public.utilisateurs u
join auth.users a on a.id = u.auth_user_id
left join public.sites s on s.id = u.site_id
where a.email like '%.demo@test.com' order by 1;
