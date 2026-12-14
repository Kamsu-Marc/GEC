# Étape 2 : ce que la base de données fait de plus

## Cycle de vie d'un courrier
recu -> distribue -> en_cours -> traite -> archive
- distribue : le responsable confirme la réception (décharge) en retapant son mot de passe.
- en_cours / traite : le responsable d'un service concerné.
- archive : le responsable ou le RAF du site, seulement après "traite".
- Un courrier peut être transféré vers un autre service du même site (statuts distribue ou en_cours).

## Tables et vues ajoutées
| Nom | Rôle |
|---|---|
| historique_statuts | une ligne à chaque changement : qui, quand, ancien/nouveau statut, méthode, commentaire |
| delais_types | délai de traitement par type (administratif 72 h, financier 48 h, technique 96 h) |
| alertes | une alerte par courrier non distribué après 48 h, ou dont l'échéance est dépassée |
| vue_kpi_sites, vue_kpi_services | chiffres du tableau de bord (totaux, par statut, retards, délais moyens) |
| courriers (4 colonnes) | echeance, date_traitement, date_archivage, decharge_methode |

## Fonctions (appelées par l'application, à l'étape 3)
- decharger_courrier : refuse si la session n'a pas été renouvelée il y a moins de 2 minutes (donc mot de passe retapé).
- changer_statut : vérifie le rôle, le service et la transition autorisée.
- transferer_courrier : vérifie que le nouveau service est actif et sur le même site.
- generer_alertes : crée les alertes manquantes, sans doublon.

## Points de sécurité
- Tout est contrôlé côté serveur (auth.uid()), pas dans le navigateur.
- L'historique est en lecture seule pour les utilisateurs : seuls le trigger et les fonctions écrivent.
- Les vues KPI utilisent security_invoker : chacun ne voit que ce que ses droits permettent.

## Limites à connaître (le jury peut poser la question)
- Le statut est au niveau du courrier, pas par service : si 2 services reçoivent le même courrier, la première décharge fait passer le courrier à "distribue".
- Le mot de passe est vérifié par Supabase Auth, pas par notre code. La base vérifie seulement que la session est toute récente.
- Les anciens droits de modification direct sur courriers existent encore. Ils seront retirés à l'étape 3, quand l'application passera par les fonctions.

## Questions probables
1. Pourquoi un historique dans une table séparée et non un champ ? Parce qu'on garde chaque changement, et que personne ne peut le modifier.
2. Pourquoi deux fichiers SQL ? PostgreSQL ne permet pas d'utiliser une nouvelle valeur d'enum dans la transaction qui la crée.
3. Comment prouve-t-on que le responsable a confirmé ? L'historique garde son nom, la date, et la méthode "password_reentry".
