# Synchronisation

Test qkmfnrwqjmecpkgbjfjk. Historique vérifié le 17 décembre 2026. Les deux premières versions ont été conservées.

1. 20261216234558_org08_core
2. 20261217001843_org08_sales
3. 20261217060448_org08_engine
4. 20261217060514_org08_security
5. 20261217060541_org08_campaign
6. 20261217060555_org08_worker
7. 20261217060627_org08_schedule

Contrôle après chaque étape des relations privées, fonctions, déclencheurs et protections des reversements. Ne pas rejouer sur Test.

Dans security/org08, commencer par check.sql. Vérifier ORG04 à ORG07, ACC01, session_id, auth.users et permissions de trigger, statut des paiements, colonnes, publication Realtime et disponibilité gratuite de pg_cron. Comparer les définitions avant chaque étape. Ordre complet 01-core, 02a-sales, 02b-engine, 02c-security, 03-campaign, 04-worker, 05-schedule. Sur Test, reprendre uniquement les scripts absents. Sur Principal pqecuknwvwgdjjemfyjk, autorisation distincte obligatoire et validation Test préalable. Aucun transfert de données.

Rejouer check.sql après chaque étape. Contrôler les neuf triggers, les fonctions, les ACL et la tâche cron. Tester avec deux organisations synthétiques, deux sessions et un administrateur MFA, sans diffusion réelle. Vérifier le repli, les écritures Auth et la non-régression financière. La sonde de disponibilité et la cible Test protègent les interfaces. Une évolution explicite du contrôle de cible est nécessaire après synchronisation de Principal.
