# Synchronisation

Test qkmfnrwqjmecpkgbjfjk. Versions confirmées 20261216234558_org08_core et 20261217001843_org08_sales. Les autres appels interrompus n’ont pas de version au dernier relevé. Ne jamais déduire leur succès du code local.

Dans security/org08, commencer par check.sql. Vérifier ORG04 à ORG07, ACC01, session_id, auth.users et permissions de trigger, statut des paiements, colonnes, publication Realtime et disponibilité gratuite de pg_cron. Comparer les définitions avant chaque étape. Ordre complet 01-core, 02a-sales, 02b-engine, 02c-security, 03-campaign, 04-worker, 05-schedule. Sur Test, reprendre uniquement les scripts absents. Sur Principal pqecuknwvwgdjjemfyjk, autorisation distincte obligatoire et validation Test préalable. Aucun transfert de données.

Rejouer check.sql après chaque étape. Contrôler les neuf triggers, les fonctions, les ACL et la tâche cron. Tester avec deux organisations synthétiques, deux sessions et un administrateur MFA, sans diffusion réelle. Vérifier le repli, les écritures Auth et la non-régression financière. La sonde de disponibilité et la cible Test protègent les interfaces. Une évolution explicite du contrôle de cible est nécessaire après synchronisation de Principal.
