# Repli

Désactiver l’interface par retour à la version compatible. Si la tâche existe, la suspendre avec cron.unschedule sur le nom org08-due. Retirer les droits EXECUTE des RPC ORG08 et désactiver uniquement les triggers org08_* installés dans une transaction contrôlée. Ne toucher ni aux triggers ORG04 ni aux tables Auth hors mécanisme ORG08. Préserver destinataires, messages, audit et états de file. Contrôler le catalogue avant de rétablir une version corrigée. Aucun DROP CASCADE.

Pour revenir au ciblage Test, annuler le commit applicatif b37a422 via une PR contrôlée. Conserver pg_cron et les autres tâches. Vérifier les empreintes financières avant et après. Le repli est logique, sans restauration intégrale testée. Ne jamais rejouer le script synthétique Test sur Principal.
