drop trigger if exists "before_insert_courrier" on "public"."courriers";

drop function if exists "public"."generer_prochaine_cotation"(p_site_id uuid);

drop function if exists "public"."trigger_generer_cotation"();


