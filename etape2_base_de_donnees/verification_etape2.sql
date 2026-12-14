-- A lancer apres les fichiers A et B. Lecture seule. Colle-moi les 5 resultats.
select enum_range(null::public.statut_courrier) as statuts;
select table_name from information_schema.tables
  where table_schema='public' and table_name in ('delais_types','historique_statuts','alertes','vue_kpi_sites','vue_kpi_services') order by 1;
select count(*) as courriers, count(echeance) as avec_echeance from public.courriers;
select count(*) as lignes_historique from public.historique_statuts;
select proname from pg_proc where pronamespace='public'::regnamespace
  and proname in ('decharger_courrier','changer_statut','transferer_courrier','generer_alertes','mon_profil') order by 1;
