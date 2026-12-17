# Repli

Désactiver l’interface par retour à la version compatible. Si la tâche existe, la suspendre avec cron.unschedule sur le nom org08-due. Retirer les droits EXECUTE des RPC ORG08 et désactiver uniquement les triggers org08_* installés dans une transaction contrôlée. Ne toucher ni aux triggers ORG04 ni aux tables Auth hors mécanisme ORG08. Préserver destinataires, messages, audit et états de file. Contrôler le catalogue avant de rétablir une version corrigée. Aucun DROP CASCADE.
