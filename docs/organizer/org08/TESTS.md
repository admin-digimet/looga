# Recette

38 contrôles PostgreSQL dans un cluster jetable local via security/org08/local.sh avec PG_BIN et module pg. Auth, session et métadonnées cron synthétiques. Deux clients concurrents sur la même publication, une réussite, un conflit et un message partagé. Purge de test synthétique sans effacer billets ou audit.

75 tests applicatifs passés. Depuis la racine tests/acc01/api.cjs, tests/org07/api.cjs et unit.cjs avec les dépendances TypeScript, sharp et esbuild. Depuis looga-dashboard tests/team-org05.cjs, team-security-live.cjs et fin01.cjs. Les premiers lancements avec mauvais répertoire ou dépendance manquante ont été corrigés sans modification des assertions.

24 captures sur Chromium, huit états à 390, 768 et 1440 px via tests/org08/browser.cjs avec BO_CSS pointant vers les styles compilés. Auth, base et signaux simulés. Contrôle des débordements, recherche, restauration, affichage d’alerte et filtrage agent. Aucune diffusion collective réelle. Les trois builds Next webpack incluent TypeScript et utilisent une configuration locale synthétique. Ces résultats précèdent la synchronisation Test.

## Test hébergé du 17 décembre 2026

[Transaction finale exécutée avec succès](preuves/test-sync.sql). Les sessions et identités sont synthétiques et les changements annulés. Huit déclencheurs vérifiés par type de message, sur neuf activés. Publication, commande gratuite, anomalie, invitation échouée, e-mail confirmé, vérification, affectation et retrait. Paiement non exercé. Aucun justificatif ni flux financier. Les six catégories sont représentées.

Autres assertions SQL réussies sur la sonde de disponibilité, le compteur, la lecture, les archives, la restauration, les préférences, le refus administratif, l’isolation agent et la révocation. Double appel direct du rappel et de la publication ciblée sans doublon. Le test de publication invoque la fonction interne avec un auteur synthétique, sans valider le parcours MFA ni une diffusion programmée en durée réelle.

pg_cron 1.6.4 dans PostgreSQL existant. Tâche org08-due chaque minute. Une entrée synthétique expire sans invitation associée, déjà à la tentative 1, insérée à 06:06:43 UTC, a disparu après le passage réussi de 06:07. Au moins deux exécutions réussies. Cette preuve couvre la consommation sans effet d’une tâche obsolète, pas la remise d’un rappel à un utilisateur après panne.

Huit tables privées sous RLS forcée. Aucun accès EXECUTE anonyme aux RPC ORG08. Trois triggers financiers actifs associés à payout_closed, RLS et absence de DML direct service_role sur payout_requests. Publication Realtime confirmée, réception non certifiée. HTTP 200 via connecteur Vercel sur /notifications, /communications et Webapp. Aucune écriture par Preview. Aucun changement applicatif.

## Synchronisation Principal

39 tests Node réussis avec tests/org08/targets.cjs et tests/acc01/api.cjs. Les trois gardes sont exercées avec deux origines autorisées et cinq entrées refusées. Cinq refus SQL vérifiés sur Principal en lecture seule. La recette positive de la section précédente concerne uniquement Test.
