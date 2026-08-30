create type "public"."role_utilisateur" as enum ('agent', 'responsable', 'raf', 'pdg', 'admin');

create type "public"."statut_courrier" as enum ('recu', 'distribue');


  create table "public"."compteurs_cotation" (
    "site_id" uuid not null,
    "annee" integer not null,
    "semaine" integer not null,
    "dernier_numero" integer not null default 0,
    "updated_at" timestamp with time zone not null default now()
      );



  create table "public"."courrier_services" (
    "courrier_id" uuid not null,
    "service_id" uuid not null,
    "created_at" timestamp with time zone not null default now()
      );


alter table "public"."courrier_services" enable row level security;


  create table "public"."courriers" (
    "id" uuid not null default gen_random_uuid(),
    "cotation" text not null,
    "statut" public.statut_courrier not null default 'recu'::public.statut_courrier,
    "agent_id" uuid not null,
    "agent_nom" text not null,
    "date_reception" timestamp with time zone not null default now(),
    "decharge_par_id" uuid,
    "decharge_par_nom" text,
    "date_distribution" timestamp with time zone,
    "created_at" timestamp with time zone not null default now(),
    "site_id" uuid,
    "expediteur" text,
    "type" text,
    "commentaire" text,
    "fichier" text,
    "objet" text not null
      );


alter table "public"."courriers" enable row level security;


  create table "public"."services" (
    "id" uuid not null default gen_random_uuid(),
    "site_id" uuid not null,
    "nom" text not null,
    "actif" boolean not null default true,
    "date_desactivation" timestamp with time zone,
    "created_at" timestamp with time zone not null default now()
      );


alter table "public"."services" enable row level security;


  create table "public"."sites" (
    "id" uuid not null default gen_random_uuid(),
    "nom" text not null,
    "code_court" character varying(10) not null,
    "adresse" text,
    "created_at" timestamp with time zone not null default now()
      );


alter table "public"."sites" enable row level security;


  create table "public"."utilisateurs" (
    "id" uuid not null default gen_random_uuid(),
    "nom" text not null,
    "role" public.role_utilisateur not null,
    "site_id" uuid,
    "service_id" uuid,
    "actif" boolean not null default true,
    "date_desactivation" timestamp with time zone,
    "historique" jsonb not null default '[]'::jsonb,
    "created_at" timestamp with time zone not null default now(),
    "auth_user_id" uuid,
    "must_change_password" boolean not null default true
      );


alter table "public"."utilisateurs" enable row level security;

CREATE UNIQUE INDEX compteurs_cotation_pkey ON public.compteurs_cotation USING btree (site_id, annee, semaine);

CREATE UNIQUE INDEX courrier_services_pkey ON public.courrier_services USING btree (courrier_id, service_id);

CREATE UNIQUE INDEX courriers_cotation_key ON public.courriers USING btree (cotation);

CREATE UNIQUE INDEX courriers_pkey ON public.courriers USING btree (id);

CREATE UNIQUE INDEX idx_unique_raf_actif_per_site ON public.utilisateurs USING btree (site_id) WHERE ((role = 'raf'::public.role_utilisateur) AND (actif = true));

CREATE UNIQUE INDEX services_pkey ON public.services USING btree (id);

CREATE UNIQUE INDEX sites_code_court_key ON public.sites USING btree (code_court);

CREATE UNIQUE INDEX sites_pkey ON public.sites USING btree (id);

CREATE UNIQUE INDEX utilisateurs_pkey ON public.utilisateurs USING btree (id);

alter table "public"."compteurs_cotation" add constraint "compteurs_cotation_pkey" PRIMARY KEY using index "compteurs_cotation_pkey";

alter table "public"."courrier_services" add constraint "courrier_services_pkey" PRIMARY KEY using index "courrier_services_pkey";

alter table "public"."courriers" add constraint "courriers_pkey" PRIMARY KEY using index "courriers_pkey";

alter table "public"."services" add constraint "services_pkey" PRIMARY KEY using index "services_pkey";

alter table "public"."sites" add constraint "sites_pkey" PRIMARY KEY using index "sites_pkey";

alter table "public"."utilisateurs" add constraint "utilisateurs_pkey" PRIMARY KEY using index "utilisateurs_pkey";

alter table "public"."compteurs_cotation" add constraint "check_annee_semaine_valides" CHECK (((annee >= 2020) AND ((semaine >= 1) AND (semaine <= 53)) AND (dernier_numero >= 0))) not valid;

alter table "public"."compteurs_cotation" validate constraint "check_annee_semaine_valides";

alter table "public"."compteurs_cotation" add constraint "compteurs_cotation_site_id_fkey" FOREIGN KEY (site_id) REFERENCES public.sites(id) ON DELETE RESTRICT not valid;

alter table "public"."compteurs_cotation" validate constraint "compteurs_cotation_site_id_fkey";

alter table "public"."courrier_services" add constraint "courrier_services_courrier_id_fkey" FOREIGN KEY (courrier_id) REFERENCES public.courriers(id) ON DELETE CASCADE not valid;

alter table "public"."courrier_services" validate constraint "courrier_services_courrier_id_fkey";

alter table "public"."courrier_services" add constraint "courrier_services_service_id_fkey" FOREIGN KEY (service_id) REFERENCES public.services(id) ON DELETE RESTRICT not valid;

alter table "public"."courrier_services" validate constraint "courrier_services_service_id_fkey";

alter table "public"."courriers" add constraint "check_decharge_coherence" CHECK (((statut <> 'distribue'::public.statut_courrier) OR ((decharge_par_id IS NOT NULL) AND (decharge_par_nom IS NOT NULL) AND (date_distribution IS NOT NULL)))) not valid;

alter table "public"."courriers" validate constraint "check_decharge_coherence";

alter table "public"."courriers" add constraint "courriers_agent_id_fkey" FOREIGN KEY (agent_id) REFERENCES public.utilisateurs(id) ON DELETE RESTRICT not valid;

alter table "public"."courriers" validate constraint "courriers_agent_id_fkey";

alter table "public"."courriers" add constraint "courriers_cotation_key" UNIQUE using index "courriers_cotation_key";

alter table "public"."courriers" add constraint "courriers_decharge_par_id_fkey" FOREIGN KEY (decharge_par_id) REFERENCES public.utilisateurs(id) ON DELETE RESTRICT not valid;

alter table "public"."courriers" validate constraint "courriers_decharge_par_id_fkey";

alter table "public"."courriers" add constraint "courriers_site_id_fkey" FOREIGN KEY (site_id) REFERENCES public.sites(id) not valid;

alter table "public"."courriers" validate constraint "courriers_site_id_fkey";

alter table "public"."services" add constraint "services_site_id_fkey" FOREIGN KEY (site_id) REFERENCES public.sites(id) ON DELETE RESTRICT not valid;

alter table "public"."services" validate constraint "services_site_id_fkey";

alter table "public"."sites" add constraint "sites_code_court_key" UNIQUE using index "sites_code_court_key";

alter table "public"."utilisateurs" add constraint "check_role_affectation" CHECK ((((role = 'pdg'::public.role_utilisateur) AND (site_id IS NULL) AND (service_id IS NULL)) OR ((role = 'admin'::public.role_utilisateur) AND (site_id IS NULL) AND (service_id IS NULL)) OR ((role = 'raf'::public.role_utilisateur) AND (site_id IS NOT NULL) AND (service_id IS NULL)) OR ((role = 'agent'::public.role_utilisateur) AND (site_id IS NOT NULL) AND (service_id IS NULL)) OR ((role = 'responsable'::public.role_utilisateur) AND (site_id IS NOT NULL) AND (service_id IS NOT NULL)))) not valid;

alter table "public"."utilisateurs" validate constraint "check_role_affectation";

alter table "public"."utilisateurs" add constraint "utilisateurs_auth_user_id_fkey" FOREIGN KEY (auth_user_id) REFERENCES auth.users(id) not valid;

alter table "public"."utilisateurs" validate constraint "utilisateurs_auth_user_id_fkey";

alter table "public"."utilisateurs" add constraint "utilisateurs_service_id_fkey" FOREIGN KEY (service_id) REFERENCES public.services(id) ON DELETE RESTRICT not valid;

alter table "public"."utilisateurs" validate constraint "utilisateurs_service_id_fkey";

alter table "public"."utilisateurs" add constraint "utilisateurs_site_id_fkey" FOREIGN KEY (site_id) REFERENCES public.sites(id) ON DELETE RESTRICT not valid;

alter table "public"."utilisateurs" validate constraint "utilisateurs_site_id_fkey";

set check_function_bodies = off;

CREATE OR REPLACE FUNCTION public.generer_cotation(p_site_id uuid)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
DECLARE
  v_annee     INTEGER := EXTRACT(YEAR FROM now());
  v_semaine   INTEGER := EXTRACT(WEEK FROM now());
  v_numero    INTEGER;
  v_code_site TEXT;
BEGIN
  SELECT code_court INTO v_code_site FROM sites WHERE id = p_site_id;

  IF v_code_site IS NULL THEN
    RAISE EXCEPTION 'Site introuvable pour id %', p_site_id;
  END IF;

  INSERT INTO compteurs_cotation (site_id, annee, semaine, dernier_numero, updated_at)
  VALUES (p_site_id, v_annee, v_semaine, 1, now())
  ON CONFLICT (site_id, annee, semaine)
  DO UPDATE SET dernier_numero = compteurs_cotation.dernier_numero + 1,
                updated_at = now()
  RETURNING dernier_numero INTO v_numero;

  RETURN v_code_site || '-' || v_annee || '-S' || LPAD(v_semaine::TEXT, 2, '0') || '-' || LPAD(v_numero::TEXT, 3, '0');
END;
$function$
;

CREATE OR REPLACE FUNCTION public.generer_prochaine_cotation(p_site_id uuid)
 RETURNS text
 LANGUAGE plpgsql
AS $function$
DECLARE
  v_code_site VARCHAR(10);
  v_annee INTEGER := EXTRACT(ISOYEAR FROM now())::INTEGER;
  v_semaine INTEGER := EXTRACT(WEEK FROM now())::INTEGER;
  v_numero INTEGER;
BEGIN
  SELECT code_court INTO v_code_site FROM sites WHERE id = p_site_id;
  IF v_code_site IS NULL THEN
    RAISE EXCEPTION 'Site introuvable pour id %', p_site_id;
  END IF;
  INSERT INTO compteurs_cotation (site_id, annee, semaine, dernier_numero)
  VALUES (p_site_id, v_annee, v_semaine, 1)
  ON CONFLICT (site_id, annee, semaine)
  DO UPDATE SET dernier_numero = compteurs_cotation.dernier_numero + 1, updated_at = now()
  RETURNING dernier_numero INTO v_numero;
  RETURN format('%s-%s-S%s-%s', v_code_site, v_annee, lpad(v_semaine::text, 2, '0'), lpad(v_numero::text, 3, '0'));
END;
$function$
;

CREATE OR REPLACE FUNCTION public.mon_role_et_site()
 RETURNS TABLE(role public.role_utilisateur, site_id uuid)
 LANGUAGE sql
 STABLE SECURITY DEFINER
AS $function$
  SELECT role, site_id FROM utilisateurs WHERE auth_user_id = auth.uid();
$function$
;

CREATE OR REPLACE FUNCTION public.trg_generer_cotation()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  NEW.cotation := generer_cotation(NEW.site_id);
  RETURN NEW;
END;
$function$
;

CREATE OR REPLACE FUNCTION public.trigger_generer_cotation()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF NEW.cotation IS NULL OR NEW.cotation = '' THEN
    NEW.cotation := generer_prochaine_cotation((SELECT site_id FROM utilisateurs WHERE id = NEW.agent_id));
  END IF;
  RETURN NEW;
END;
$function$
;

grant references on table "public"."compteurs_cotation" to "anon";

grant trigger on table "public"."compteurs_cotation" to "anon";

grant truncate on table "public"."compteurs_cotation" to "anon";

grant delete on table "public"."compteurs_cotation" to "authenticated";

grant insert on table "public"."compteurs_cotation" to "authenticated";

grant references on table "public"."compteurs_cotation" to "authenticated";

grant select on table "public"."compteurs_cotation" to "authenticated";

grant trigger on table "public"."compteurs_cotation" to "authenticated";

grant truncate on table "public"."compteurs_cotation" to "authenticated";

grant update on table "public"."compteurs_cotation" to "authenticated";

grant delete on table "public"."compteurs_cotation" to "service_role";

grant insert on table "public"."compteurs_cotation" to "service_role";

grant references on table "public"."compteurs_cotation" to "service_role";

grant select on table "public"."compteurs_cotation" to "service_role";

grant trigger on table "public"."compteurs_cotation" to "service_role";

grant truncate on table "public"."compteurs_cotation" to "service_role";

grant update on table "public"."compteurs_cotation" to "service_role";

grant references on table "public"."courrier_services" to "anon";

grant trigger on table "public"."courrier_services" to "anon";

grant truncate on table "public"."courrier_services" to "anon";

grant delete on table "public"."courrier_services" to "authenticated";

grant insert on table "public"."courrier_services" to "authenticated";

grant references on table "public"."courrier_services" to "authenticated";

grant select on table "public"."courrier_services" to "authenticated";

grant trigger on table "public"."courrier_services" to "authenticated";

grant truncate on table "public"."courrier_services" to "authenticated";

grant update on table "public"."courrier_services" to "authenticated";

grant delete on table "public"."courrier_services" to "service_role";

grant insert on table "public"."courrier_services" to "service_role";

grant references on table "public"."courrier_services" to "service_role";

grant select on table "public"."courrier_services" to "service_role";

grant trigger on table "public"."courrier_services" to "service_role";

grant truncate on table "public"."courrier_services" to "service_role";

grant update on table "public"."courrier_services" to "service_role";

grant references on table "public"."courriers" to "anon";

grant trigger on table "public"."courriers" to "anon";

grant truncate on table "public"."courriers" to "anon";

grant delete on table "public"."courriers" to "authenticated";

grant insert on table "public"."courriers" to "authenticated";

grant references on table "public"."courriers" to "authenticated";

grant select on table "public"."courriers" to "authenticated";

grant trigger on table "public"."courriers" to "authenticated";

grant truncate on table "public"."courriers" to "authenticated";

grant update on table "public"."courriers" to "authenticated";

grant delete on table "public"."courriers" to "service_role";

grant insert on table "public"."courriers" to "service_role";

grant references on table "public"."courriers" to "service_role";

grant select on table "public"."courriers" to "service_role";

grant trigger on table "public"."courriers" to "service_role";

grant truncate on table "public"."courriers" to "service_role";

grant update on table "public"."courriers" to "service_role";

grant references on table "public"."services" to "anon";

grant trigger on table "public"."services" to "anon";

grant truncate on table "public"."services" to "anon";

grant delete on table "public"."services" to "authenticated";

grant insert on table "public"."services" to "authenticated";

grant references on table "public"."services" to "authenticated";

grant select on table "public"."services" to "authenticated";

grant trigger on table "public"."services" to "authenticated";

grant truncate on table "public"."services" to "authenticated";

grant update on table "public"."services" to "authenticated";

grant delete on table "public"."services" to "service_role";

grant insert on table "public"."services" to "service_role";

grant references on table "public"."services" to "service_role";

grant select on table "public"."services" to "service_role";

grant trigger on table "public"."services" to "service_role";

grant truncate on table "public"."services" to "service_role";

grant update on table "public"."services" to "service_role";

grant references on table "public"."sites" to "anon";

grant trigger on table "public"."sites" to "anon";

grant truncate on table "public"."sites" to "anon";

grant delete on table "public"."sites" to "authenticated";

grant insert on table "public"."sites" to "authenticated";

grant references on table "public"."sites" to "authenticated";

grant select on table "public"."sites" to "authenticated";

grant trigger on table "public"."sites" to "authenticated";

grant truncate on table "public"."sites" to "authenticated";

grant update on table "public"."sites" to "authenticated";

grant delete on table "public"."sites" to "service_role";

grant insert on table "public"."sites" to "service_role";

grant references on table "public"."sites" to "service_role";

grant select on table "public"."sites" to "service_role";

grant trigger on table "public"."sites" to "service_role";

grant truncate on table "public"."sites" to "service_role";

grant update on table "public"."sites" to "service_role";

grant references on table "public"."utilisateurs" to "anon";

grant trigger on table "public"."utilisateurs" to "anon";

grant truncate on table "public"."utilisateurs" to "anon";

grant delete on table "public"."utilisateurs" to "authenticated";

grant insert on table "public"."utilisateurs" to "authenticated";

grant references on table "public"."utilisateurs" to "authenticated";

grant select on table "public"."utilisateurs" to "authenticated";

grant trigger on table "public"."utilisateurs" to "authenticated";

grant truncate on table "public"."utilisateurs" to "authenticated";

grant update on table "public"."utilisateurs" to "authenticated";

grant delete on table "public"."utilisateurs" to "service_role";

grant insert on table "public"."utilisateurs" to "service_role";

grant references on table "public"."utilisateurs" to "service_role";

grant select on table "public"."utilisateurs" to "service_role";

grant trigger on table "public"."utilisateurs" to "service_role";

grant truncate on table "public"."utilisateurs" to "service_role";

grant update on table "public"."utilisateurs" to "service_role";


  create policy "agents_can_insert_courrier_services"
  on "public"."courrier_services"
  as permissive
  for insert
  to authenticated
with check ((( SELECT utilisateurs.role
   FROM public.utilisateurs
  WHERE (utilisateurs.auth_user_id = auth.uid())) = 'agent'::public.role_utilisateur));



  create policy "users_can_read_courrier_services"
  on "public"."courrier_services"
  as permissive
  for select
  to authenticated
using (true);



  create policy "agents_can_insert_own_site_courriers"
  on "public"."courriers"
  as permissive
  for insert
  to authenticated
with check (((( SELECT mon_role_et_site.role
   FROM public.mon_role_et_site() mon_role_et_site(role, site_id)) = 'agent'::public.role_utilisateur) AND (site_id = ( SELECT mon_role_et_site.site_id
   FROM public.mon_role_et_site() mon_role_et_site(role, site_id)))));



  create policy "responsables_can_update_courriers"
  on "public"."courriers"
  as permissive
  for update
  to authenticated
using ((( SELECT mon_role_et_site.role
   FROM public.mon_role_et_site() mon_role_et_site(role, site_id)) = 'responsable'::public.role_utilisateur))
with check ((( SELECT mon_role_et_site.role
   FROM public.mon_role_et_site() mon_role_et_site(role, site_id)) = 'responsable'::public.role_utilisateur));



  create policy "responsables_can_update_own_service_courriers"
  on "public"."courriers"
  as permissive
  for update
  to authenticated
using ((( SELECT utilisateurs.role
   FROM public.utilisateurs
  WHERE (utilisateurs.auth_user_id = auth.uid())) = 'responsable'::public.role_utilisateur))
with check ((( SELECT utilisateurs.role
   FROM public.utilisateurs
  WHERE (utilisateurs.auth_user_id = auth.uid())) = 'responsable'::public.role_utilisateur));



  create policy "users_can_read_own_site_courriers"
  on "public"."courriers"
  as permissive
  for select
  to authenticated
using (((site_id = ( SELECT mon_role_et_site.site_id
   FROM public.mon_role_et_site() mon_role_et_site(role, site_id))) OR (( SELECT mon_role_et_site.role
   FROM public.mon_role_et_site() mon_role_et_site(role, site_id)) = 'pdg'::public.role_utilisateur)));



  create policy "Admin gère les services (création)"
  on "public"."services"
  as permissive
  for insert
  to public
with check ((EXISTS ( SELECT 1
   FROM public.mon_role_et_site() m(role, site_id)
  WHERE (m.role = 'admin'::public.role_utilisateur))));



  create policy "Admin gère les services (modification)"
  on "public"."services"
  as permissive
  for update
  to public
using ((EXISTS ( SELECT 1
   FROM public.mon_role_et_site() m(role, site_id)
  WHERE (m.role = 'admin'::public.role_utilisateur))));



  create policy "Chacun voit les services de son propre site"
  on "public"."services"
  as permissive
  for select
  to public
using ((EXISTS ( SELECT 1
   FROM public.utilisateurs u
  WHERE ((u.auth_user_id = auth.uid()) AND ((u.role = 'pdg'::public.role_utilisateur) OR (u.role = 'admin'::public.role_utilisateur) OR (u.site_id = services.site_id))))));



  create policy "Admin gère les sites (création)"
  on "public"."sites"
  as permissive
  for insert
  to public
with check ((EXISTS ( SELECT 1
   FROM public.mon_role_et_site() m(role, site_id)
  WHERE (m.role = 'admin'::public.role_utilisateur))));



  create policy "Admin gère les sites (modification)"
  on "public"."sites"
  as permissive
  for update
  to public
using ((EXISTS ( SELECT 1
   FROM public.mon_role_et_site() m(role, site_id)
  WHERE (m.role = 'admin'::public.role_utilisateur))));



  create policy "Sites visibles par tous les connectés"
  on "public"."sites"
  as permissive
  for select
  to public
using ((auth.uid() IS NOT NULL));



  create policy "Admin crée des utilisateurs"
  on "public"."utilisateurs"
  as permissive
  for insert
  to public
with check ((EXISTS ( SELECT 1
   FROM public.mon_role_et_site() m(role, site_id)
  WHERE (m.role = 'admin'::public.role_utilisateur))));



  create policy "Admin modifie n'importe quel utilisateur"
  on "public"."utilisateurs"
  as permissive
  for update
  to public
using ((EXISTS ( SELECT 1
   FROM public.mon_role_et_site() m(role, site_id)
  WHERE (m.role = 'admin'::public.role_utilisateur))));



  create policy "Admin voit tout le personnel"
  on "public"."utilisateurs"
  as permissive
  for select
  to public
using ((EXISTS ( SELECT 1
   FROM public.mon_role_et_site() m(role, site_id)
  WHERE (m.role = 'admin'::public.role_utilisateur))));



  create policy "Chacun peut lire sa propre ligne"
  on "public"."utilisateurs"
  as permissive
  for select
  to public
using ((auth.uid() = auth_user_id));



  create policy "RAF et PDG voient tout le personnel de leur site"
  on "public"."utilisateurs"
  as permissive
  for select
  to public
using (((auth.uid() = auth_user_id) OR (EXISTS ( SELECT 1
   FROM public.mon_role_et_site() m(role, site_id)
  WHERE ((m.role = 'pdg'::public.role_utilisateur) OR ((m.role = 'raf'::public.role_utilisateur) AND (m.site_id = utilisateurs.site_id)))))));



  create policy "users_can_update_own_row"
  on "public"."utilisateurs"
  as permissive
  for update
  to authenticated
using ((auth_user_id = auth.uid()))
with check ((auth_user_id = auth.uid()));


CREATE TRIGGER before_insert_courrier BEFORE INSERT ON public.courriers FOR EACH ROW EXECUTE FUNCTION public.trigger_generer_cotation();

CREATE TRIGGER trigger_cotation_courriers BEFORE INSERT ON public.courriers FOR EACH ROW EXECUTE FUNCTION public.trg_generer_cotation();


  create policy "authenticated_can_read_courrier_files"
  on "storage"."objects"
  as permissive
  for select
  to authenticated
using ((bucket_id = 'courriers-fichiers'::text));



  create policy "authenticated_can_upload_courrier_files"
  on "storage"."objects"
  as permissive
  for insert
  to authenticated
with check ((bucket_id = 'courriers-fichiers'::text));



