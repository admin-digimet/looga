# Recette

38 contrôles PostgreSQL dans un cluster jetable local via security/org08/local.sh avec PG_BIN et module pg. Auth, session et métadonnées cron synthétiques. Deux clients concurrents sur la même publication, une réussite, un conflit et un message partagé. Purge de test synthétique sans effacer billets ou audit.

75 tests applicatifs passés. Depuis la racine tests/acc01/api.cjs, tests/org07/api.cjs et unit.cjs avec les dépendances TypeScript, sharp et esbuild. Depuis looga-dashboard tests/team-org05.cjs, team-security-live.cjs et fin01.cjs. Les premiers lancements avec mauvais répertoire ou dépendance manquante ont été corrigés sans modification des assertions.

24 captures sur Chromium, huit états à 390, 768 et 1440 px via tests/org08/browser.cjs avec BO_CSS pointant vers les styles compilés. Auth, base et signaux simulés. Contrôle des débordements, recherche, restauration, affichage d’alerte et filtrage agent. Aucune diffusion collective réelle. Les trois builds Next webpack incluent TypeScript et utilisent une configuration locale synthétique. Les preuves Test portent uniquement sur le catalogue et les privilèges.
