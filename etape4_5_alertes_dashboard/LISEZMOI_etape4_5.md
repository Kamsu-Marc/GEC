# Étapes 4 et 5 : alertes, e-mails, tableau de bord, export

## Fichiers à copier
| Fichier | Quoi faire |
|---|---|
| src/views/RafView.jsx | remplace l'ancien |
| src/views/PdgView.jsx | remplace l'ancien |
| src/assets/styles.css | remplace l'ancien |
| src/utils/exportCsv.js | nouveau, à ajouter |
| src/hooks/useKpi.js | nouveau, à ajouter |
| src/hooks/useAlertes.js | nouveau, à ajouter |
| src/components/common/AlertsPanel.jsx | nouveau, à ajouter |
| supabase/functions/send-alerts/ (2 fichiers) | nouveau dossier à copier dans supabase/functions/ |

Aucun nouveau script SQL : tout est déjà dans le fichier B de l'étape 2.

## Test sans e-mail (à faire d'abord)
1. `npm run dev`, connecte-toi avec le compte raf du Siège.
2. Pour provoquer une alerte, dans le SQL Editor :
   `update courriers set date_reception = now() - interval '5 days', echeance = now() - interval '1 day' where cotation = 'CCH-2026-S36-001';`
   (remplace par un code de courrier ouvert qui existe)
3. Recharge la page du RAF : un bloc rouge « Alerts » apparaît, et le courrier est marqué Late. Le bouton « Mark as read » le retire.
4. Connecte-toi en PDG : tableau « Figures by site » et « Figures by department », boutons Export CSV et Print / PDF. Ouvre le CSV dans Excel.
5. RAF : boutons Export CSV et Print / PDF au-dessus du registre.

## Test des e-mails (bonus, à faire en dernier)
Ça dépend de ton installation Docker, je ne peux pas le tester ici.
1. Dans `supabase/config.toml`, section `[local_smtp]`, enlève le `#` devant `smtp_port = 54325`. Ajoute à la fin du fichier :
   ```
   [functions.send-alerts]
   enabled = true
   verify_jwt = false
   import_map = "./functions/send-alerts/deno.json"
   ```
2. Redémarre : `supabase stop` puis `supabase start`, puis `supabase functions serve`.
3. Recharge la page du RAF. L'e-mail doit apparaître dans la boîte de test (http://127.0.0.1:54324).
4. Si ça échoue : les alertes dans l'application marchent quand même. Dans ce cas, dans le rapport on écrit que l'e-mail est une piste d'amélioration.

## Pour le jury
- Les alertes sont créées par la base (fonction generer_alertes), sans doublon, vérifiées toutes les 60 secondes quand le RAF a sa page ouverte.
- Les chiffres du tableau de bord sont calculés par la base (vues vue_kpi_sites et vue_kpi_services), pas par le navigateur.
- « Print / PDF » utilise l'impression du navigateur : choisir « Enregistrer au format PDF ».
- Limite : sans serveur qui tourne en continu, les alertes naissent quand une page RAF est ouverte. Une tâche planifiée (pg_cron) serait la suite logique.
