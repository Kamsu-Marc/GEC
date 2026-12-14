-- ETAPE 3 - FICHIER C : verrou.
-- A executer APRES avoir mis les nouveaux fichiers de l'application.
-- Un utilisateur connecte ne peut plus modifier directement le statut ni les
-- champs de decharge : il doit passer par les fonctions decharger_courrier,
-- changer_statut et transferer_courrier (qui controlent role, service, etapes).

create or replace function public.trg_verrou_statut()
returns trigger language plpgsql as $$
begin
  if current_user in ('authenticated', 'anon') then
    if tg_op = 'INSERT' then
      if new.statut <> 'recu' or new.decharge_par_id is not null then
        raise exception 'direct_status_change_forbidden';
      end if;
    elsif new.statut is distinct from old.statut
       or new.decharge_par_id is distinct from old.decharge_par_id
       or new.decharge_par_nom is distinct from old.decharge_par_nom
       or new.date_distribution is distinct from old.date_distribution
       or new.date_traitement is distinct from old.date_traitement
       or new.date_archivage is distinct from old.date_archivage
       or new.decharge_methode is distinct from old.decharge_methode
       or new.echeance is distinct from old.echeance then
      raise exception 'direct_status_change_forbidden';
    end if;
  end if;
  return new;
end $$;

drop trigger if exists trigger_verrou_statut on public.courriers;
create trigger trigger_verrou_statut
  before insert or update on public.courriers
  for each row execute function public.trg_verrou_statut();
