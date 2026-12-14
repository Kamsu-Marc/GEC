


SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;


CREATE EXTENSION IF NOT EXISTS "pg_net" WITH SCHEMA "extensions";






COMMENT ON SCHEMA "public" IS 'standard public schema';



CREATE EXTENSION IF NOT EXISTS "pg_stat_statements" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "pgcrypto" WITH SCHEMA "extensions";






CREATE EXTENSION IF NOT EXISTS "supabase_vault" WITH SCHEMA "vault";






CREATE EXTENSION IF NOT EXISTS "uuid-ossp" WITH SCHEMA "extensions";






CREATE TYPE "public"."role_utilisateur" AS ENUM (
    'agent',
    'responsable',
    'raf',
    'pdg',
    'admin'
);


ALTER TYPE "public"."role_utilisateur" OWNER TO "postgres";


CREATE TYPE "public"."statut_courrier" AS ENUM (
    'recu',
    'distribue'
);


ALTER TYPE "public"."statut_courrier" OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."generer_cotation"("p_site_id" "uuid") RETURNS "text"
    LANGUAGE "plpgsql" SECURITY DEFINER
    AS $$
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
$$;


ALTER FUNCTION "public"."generer_cotation"("p_site_id" "uuid") OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."mon_role_et_site"() RETURNS TABLE("role" "public"."role_utilisateur", "site_id" "uuid")
    LANGUAGE "sql" STABLE SECURITY DEFINER
    AS $$
  SELECT role, site_id FROM utilisateurs WHERE auth_user_id = auth.uid();
$$;


ALTER FUNCTION "public"."mon_role_et_site"() OWNER TO "postgres";


CREATE OR REPLACE FUNCTION "public"."trg_generer_cotation"() RETURNS "trigger"
    LANGUAGE "plpgsql"
    AS $$
BEGIN
  NEW.cotation := generer_cotation(NEW.site_id);
  RETURN NEW;
END;
$$;


ALTER FUNCTION "public"."trg_generer_cotation"() OWNER TO "postgres";

SET default_tablespace = '';

SET default_table_access_method = "heap";


CREATE TABLE IF NOT EXISTS "public"."compteurs_cotation" (
    "site_id" "uuid" NOT NULL,
    "annee" integer NOT NULL,
    "semaine" integer NOT NULL,
    "dernier_numero" integer DEFAULT 0 NOT NULL,
    "updated_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    CONSTRAINT "check_annee_semaine_valides" CHECK ((("annee" >= 2020) AND (("semaine" >= 1) AND ("semaine" <= 53)) AND ("dernier_numero" >= 0)))
);


ALTER TABLE "public"."compteurs_cotation" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."courrier_services" (
    "courrier_id" "uuid" NOT NULL,
    "service_id" "uuid" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."courrier_services" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."courriers" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "cotation" "text" NOT NULL,
    "statut" "public"."statut_courrier" DEFAULT 'recu'::"public"."statut_courrier" NOT NULL,
    "agent_id" "uuid" NOT NULL,
    "agent_nom" "text" NOT NULL,
    "date_reception" timestamp with time zone DEFAULT "now"() NOT NULL,
    "decharge_par_id" "uuid",
    "decharge_par_nom" "text",
    "date_distribution" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "site_id" "uuid",
    "expediteur" "text",
    "type" "text",
    "commentaire" "text",
    "fichier" "text",
    "objet" "text" NOT NULL,
    CONSTRAINT "check_decharge_coherence" CHECK ((("statut" <> 'distribue'::"public"."statut_courrier") OR (("decharge_par_id" IS NOT NULL) AND ("decharge_par_nom" IS NOT NULL) AND ("date_distribution" IS NOT NULL))))
);


ALTER TABLE "public"."courriers" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."services" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "site_id" "uuid" NOT NULL,
    "nom" "text" NOT NULL,
    "actif" boolean DEFAULT true NOT NULL,
    "date_desactivation" timestamp with time zone,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."services" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."sites" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "nom" "text" NOT NULL,
    "code_court" character varying(10) NOT NULL,
    "adresse" "text",
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL
);


ALTER TABLE "public"."sites" OWNER TO "postgres";


CREATE TABLE IF NOT EXISTS "public"."utilisateurs" (
    "id" "uuid" DEFAULT "gen_random_uuid"() NOT NULL,
    "nom" "text" NOT NULL,
    "role" "public"."role_utilisateur" NOT NULL,
    "site_id" "uuid",
    "service_id" "uuid",
    "actif" boolean DEFAULT true NOT NULL,
    "date_desactivation" timestamp with time zone,
    "historique" "jsonb" DEFAULT '[]'::"jsonb" NOT NULL,
    "created_at" timestamp with time zone DEFAULT "now"() NOT NULL,
    "auth_user_id" "uuid",
    "must_change_password" boolean DEFAULT true NOT NULL,
    CONSTRAINT "check_role_affectation" CHECK (((("role" = 'pdg'::"public"."role_utilisateur") AND ("site_id" IS NULL) AND ("service_id" IS NULL)) OR (("role" = 'admin'::"public"."role_utilisateur") AND ("site_id" IS NULL) AND ("service_id" IS NULL)) OR (("role" = 'raf'::"public"."role_utilisateur") AND ("site_id" IS NOT NULL) AND ("service_id" IS NULL)) OR (("role" = 'agent'::"public"."role_utilisateur") AND ("site_id" IS NOT NULL) AND ("service_id" IS NULL)) OR (("role" = 'responsable'::"public"."role_utilisateur") AND ("site_id" IS NOT NULL) AND ("service_id" IS NOT NULL))))
);


ALTER TABLE "public"."utilisateurs" OWNER TO "postgres";


ALTER TABLE ONLY "public"."compteurs_cotation"
    ADD CONSTRAINT "compteurs_cotation_pkey" PRIMARY KEY ("site_id", "annee", "semaine");



ALTER TABLE ONLY "public"."courrier_services"
    ADD CONSTRAINT "courrier_services_pkey" PRIMARY KEY ("courrier_id", "service_id");



ALTER TABLE ONLY "public"."courriers"
    ADD CONSTRAINT "courriers_cotation_key" UNIQUE ("cotation");



ALTER TABLE ONLY "public"."courriers"
    ADD CONSTRAINT "courriers_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."services"
    ADD CONSTRAINT "services_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."sites"
    ADD CONSTRAINT "sites_code_court_key" UNIQUE ("code_court");



ALTER TABLE ONLY "public"."sites"
    ADD CONSTRAINT "sites_pkey" PRIMARY KEY ("id");



ALTER TABLE ONLY "public"."utilisateurs"
    ADD CONSTRAINT "utilisateurs_pkey" PRIMARY KEY ("id");



CREATE UNIQUE INDEX "idx_unique_raf_actif_per_site" ON "public"."utilisateurs" USING "btree" ("site_id") WHERE (("role" = 'raf'::"public"."role_utilisateur") AND ("actif" = true));



CREATE OR REPLACE TRIGGER "trigger_cotation_courriers" BEFORE INSERT ON "public"."courriers" FOR EACH ROW EXECUTE FUNCTION "public"."trg_generer_cotation"();



ALTER TABLE ONLY "public"."compteurs_cotation"
    ADD CONSTRAINT "compteurs_cotation_site_id_fkey" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."courrier_services"
    ADD CONSTRAINT "courrier_services_courrier_id_fkey" FOREIGN KEY ("courrier_id") REFERENCES "public"."courriers"("id") ON DELETE CASCADE;



ALTER TABLE ONLY "public"."courrier_services"
    ADD CONSTRAINT "courrier_services_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."courriers"
    ADD CONSTRAINT "courriers_agent_id_fkey" FOREIGN KEY ("agent_id") REFERENCES "public"."utilisateurs"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."courriers"
    ADD CONSTRAINT "courriers_decharge_par_id_fkey" FOREIGN KEY ("decharge_par_id") REFERENCES "public"."utilisateurs"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."courriers"
    ADD CONSTRAINT "courriers_site_id_fkey" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id");



ALTER TABLE ONLY "public"."services"
    ADD CONSTRAINT "services_site_id_fkey" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."utilisateurs"
    ADD CONSTRAINT "utilisateurs_auth_user_id_fkey" FOREIGN KEY ("auth_user_id") REFERENCES "auth"."users"("id");



ALTER TABLE ONLY "public"."utilisateurs"
    ADD CONSTRAINT "utilisateurs_service_id_fkey" FOREIGN KEY ("service_id") REFERENCES "public"."services"("id") ON DELETE RESTRICT;



ALTER TABLE ONLY "public"."utilisateurs"
    ADD CONSTRAINT "utilisateurs_site_id_fkey" FOREIGN KEY ("site_id") REFERENCES "public"."sites"("id") ON DELETE RESTRICT;



CREATE POLICY "Admin crée des utilisateurs" ON "public"."utilisateurs" FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."mon_role_et_site"() "m"("role", "site_id")
  WHERE ("m"."role" = 'admin'::"public"."role_utilisateur"))));



CREATE POLICY "Admin gère les services (création)" ON "public"."services" FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."mon_role_et_site"() "m"("role", "site_id")
  WHERE ("m"."role" = 'admin'::"public"."role_utilisateur"))));



CREATE POLICY "Admin gère les services (modification)" ON "public"."services" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."mon_role_et_site"() "m"("role", "site_id")
  WHERE ("m"."role" = 'admin'::"public"."role_utilisateur"))));



CREATE POLICY "Admin gère les sites (création)" ON "public"."sites" FOR INSERT WITH CHECK ((EXISTS ( SELECT 1
   FROM "public"."mon_role_et_site"() "m"("role", "site_id")
  WHERE ("m"."role" = 'admin'::"public"."role_utilisateur"))));



CREATE POLICY "Admin gère les sites (modification)" ON "public"."sites" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."mon_role_et_site"() "m"("role", "site_id")
  WHERE ("m"."role" = 'admin'::"public"."role_utilisateur"))));



CREATE POLICY "Admin modifie n'importe quel utilisateur" ON "public"."utilisateurs" FOR UPDATE USING ((EXISTS ( SELECT 1
   FROM "public"."mon_role_et_site"() "m"("role", "site_id")
  WHERE ("m"."role" = 'admin'::"public"."role_utilisateur"))));



CREATE POLICY "Admin voit tout le personnel" ON "public"."utilisateurs" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."mon_role_et_site"() "m"("role", "site_id")
  WHERE ("m"."role" = 'admin'::"public"."role_utilisateur"))));



CREATE POLICY "Chacun peut lire sa propre ligne" ON "public"."utilisateurs" FOR SELECT USING (("auth"."uid"() = "auth_user_id"));



CREATE POLICY "Chacun voit les services de son propre site" ON "public"."services" FOR SELECT USING ((EXISTS ( SELECT 1
   FROM "public"."utilisateurs" "u"
  WHERE (("u"."auth_user_id" = "auth"."uid"()) AND (("u"."role" = 'pdg'::"public"."role_utilisateur") OR ("u"."role" = 'admin'::"public"."role_utilisateur") OR ("u"."site_id" = "services"."site_id"))))));



CREATE POLICY "RAF et PDG voient tout le personnel de leur site" ON "public"."utilisateurs" FOR SELECT USING ((("auth"."uid"() = "auth_user_id") OR (EXISTS ( SELECT 1
   FROM "public"."mon_role_et_site"() "m"("role", "site_id")
  WHERE (("m"."role" = 'pdg'::"public"."role_utilisateur") OR (("m"."role" = 'raf'::"public"."role_utilisateur") AND ("m"."site_id" = "utilisateurs"."site_id")))))));



CREATE POLICY "Sites visibles par tous les connectés" ON "public"."sites" FOR SELECT USING (("auth"."uid"() IS NOT NULL));



CREATE POLICY "agents_can_insert_courrier_services" ON "public"."courrier_services" FOR INSERT TO "authenticated" WITH CHECK ((( SELECT "utilisateurs"."role"
   FROM "public"."utilisateurs"
  WHERE ("utilisateurs"."auth_user_id" = "auth"."uid"())) = 'agent'::"public"."role_utilisateur"));



CREATE POLICY "agents_can_insert_own_site_courriers" ON "public"."courriers" FOR INSERT TO "authenticated" WITH CHECK (((( SELECT "mon_role_et_site"."role"
   FROM "public"."mon_role_et_site"() "mon_role_et_site"("role", "site_id")) = 'agent'::"public"."role_utilisateur") AND ("site_id" = ( SELECT "mon_role_et_site"."site_id"
   FROM "public"."mon_role_et_site"() "mon_role_et_site"("role", "site_id")))));



ALTER TABLE "public"."courrier_services" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."courriers" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "responsables_can_update_courriers" ON "public"."courriers" FOR UPDATE TO "authenticated" USING ((( SELECT "mon_role_et_site"."role"
   FROM "public"."mon_role_et_site"() "mon_role_et_site"("role", "site_id")) = 'responsable'::"public"."role_utilisateur")) WITH CHECK ((( SELECT "mon_role_et_site"."role"
   FROM "public"."mon_role_et_site"() "mon_role_et_site"("role", "site_id")) = 'responsable'::"public"."role_utilisateur"));



CREATE POLICY "responsables_can_update_own_service_courriers" ON "public"."courriers" FOR UPDATE TO "authenticated" USING ((( SELECT "utilisateurs"."role"
   FROM "public"."utilisateurs"
  WHERE ("utilisateurs"."auth_user_id" = "auth"."uid"())) = 'responsable'::"public"."role_utilisateur")) WITH CHECK ((( SELECT "utilisateurs"."role"
   FROM "public"."utilisateurs"
  WHERE ("utilisateurs"."auth_user_id" = "auth"."uid"())) = 'responsable'::"public"."role_utilisateur"));



ALTER TABLE "public"."services" ENABLE ROW LEVEL SECURITY;


ALTER TABLE "public"."sites" ENABLE ROW LEVEL SECURITY;


CREATE POLICY "users_can_read_courrier_services" ON "public"."courrier_services" FOR SELECT TO "authenticated" USING (true);



CREATE POLICY "users_can_read_own_site_courriers" ON "public"."courriers" FOR SELECT TO "authenticated" USING ((("site_id" = ( SELECT "mon_role_et_site"."site_id"
   FROM "public"."mon_role_et_site"() "mon_role_et_site"("role", "site_id"))) OR (( SELECT "mon_role_et_site"."role"
   FROM "public"."mon_role_et_site"() "mon_role_et_site"("role", "site_id")) = 'pdg'::"public"."role_utilisateur")));



CREATE POLICY "users_can_update_own_row" ON "public"."utilisateurs" FOR UPDATE TO "authenticated" USING (("auth_user_id" = "auth"."uid"())) WITH CHECK (("auth_user_id" = "auth"."uid"()));



ALTER TABLE "public"."utilisateurs" ENABLE ROW LEVEL SECURITY;




ALTER PUBLICATION "supabase_realtime" OWNER TO "postgres";





GRANT USAGE ON SCHEMA "public" TO "postgres";
GRANT USAGE ON SCHEMA "public" TO "anon";
GRANT USAGE ON SCHEMA "public" TO "authenticated";
GRANT USAGE ON SCHEMA "public" TO "service_role";











































































































































































GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."compteurs_cotation" TO "anon";
GRANT ALL ON TABLE "public"."compteurs_cotation" TO "authenticated";
GRANT ALL ON TABLE "public"."compteurs_cotation" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."courrier_services" TO "anon";
GRANT ALL ON TABLE "public"."courrier_services" TO "authenticated";
GRANT ALL ON TABLE "public"."courrier_services" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."courriers" TO "anon";
GRANT ALL ON TABLE "public"."courriers" TO "authenticated";
GRANT ALL ON TABLE "public"."courriers" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."services" TO "anon";
GRANT ALL ON TABLE "public"."services" TO "authenticated";
GRANT ALL ON TABLE "public"."services" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."sites" TO "anon";
GRANT ALL ON TABLE "public"."sites" TO "authenticated";
GRANT ALL ON TABLE "public"."sites" TO "service_role";



GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLE "public"."utilisateurs" TO "anon";
GRANT ALL ON TABLE "public"."utilisateurs" TO "authenticated";
GRANT ALL ON TABLE "public"."utilisateurs" TO "service_role";









ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON SEQUENCES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT UPDATE ON SEQUENCES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT UPDATE ON SEQUENCES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT UPDATE ON SEQUENCES TO "service_role";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON FUNCTIONS TO "postgres";






ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT ALL ON TABLES TO "postgres";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "anon";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "authenticated";
ALTER DEFAULT PRIVILEGES FOR ROLE "postgres" IN SCHEMA "public" GRANT REFERENCES,TRIGGER,TRUNCATE,MAINTAIN ON TABLES TO "service_role";































