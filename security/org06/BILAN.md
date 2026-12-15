# ORG06 — Affectations et contrôle des agents

Référence 7ce45b1 sur feature/org04-security-finalization. PR 2 vers develop en brouillon. Migration 20261215174623 org06_assignment_windows_and_atomic_commands appliquée exclusivement à qkmfnrwqjmecpkgbjfjk. Aucun déploiement.

## Écarts et livraison

|Lot|Existant|Travail réalisé|Preuve|
|---|---|---|---|
|01|Proposition dans looga-dashboard/lib/team/ORG04-PROPOSITIONS.md, section 2|Vérification des deux écrans, routes, droits, table vide, trois contraintes, deux triggers et fonctions de Scan sur Test|01-assignments.sql et proofs/test.json|
|02|Affectation unitaire depuis l’événement, clé unique existante|Autorisation transactionnelle du propriétaire, contrôle des deux appartenances et du profil actif, blocage des écritures directes|PostgreSQL 01, 03, 13–17, 22|
|03|Sélection multiple absente|Plusieurs agents et événements, confirmation, lot unique de 1 à 100 couples, refus intégral en cas de conflit|02, 23 et navigateur|
|04|Seule la date de création était enregistrée|Bornes vérifiées en base à chaque accès, statuts calculés à la lecture|07, 08, 18, 19|
|05|Retrait unitaire sans révision|Modification, retrait individuel et groupé, révision UUID renouvelée, historique conservé|05, 06, 09, 11|
|06|Déclencheur org04_assignment et authorization_version conformes|Réutilisation des invalidations, contrôle de la date de session et de l’état des profils|09, 20, 21, 24, 25|
|07|Scan charge ses événements par event_staff_assignments, vérifie issue_scan_binding et scan_online, refuse le hors ligne|Filtre RLS restrictif et fonction df07_can_scan_event renforcée. Le client conserve son message « Contrôle non autorisé. Actualise ta session. »|10, 18–21 et simulation SQL Test|
|08|Journal org04.decisions disponible|Auteur, organisation, agent, événement, valeurs avant et après, lot et date. Les refus métier ont un motif et un auteur. Les identifiants soumis lors d’un refus ne sont pas repris. Les refus HTTP avant RPC ne créent pas d’écriture en base|Vérification de neuf entrées pour les changements locaux et présence de refus|
|09|Composant AssignmentsSection et Mon équipe|Composant partagé, consultation, actualisation, confirmation, édition des dates, sélection et historique|12 et quatre captures|
|10|Laboratoire ORG04, tests API existants|Scénarios ciblés, test transactionnel distant et navigateur avec transport simulé|Dossier proofs|

## Règles adoptées

- Un lot de création correspond au produit des deux sélections. Un doublon annule le lot. Les fenêtres par défaut sont celles de chaque événement. Les saisies UTC sont des instants absolus. Le fuseau de l’événement est rappelé dans le sélecteur. Aucun accès anticipé. L’instant de fin est exclu.
- Un brouillon daté peut être programmé. Seul un événement publié dans sa fenêtre ouvre le contrôle. Les dates inconnues empêchent l’affectation. Un changement ultérieur des dates de l’événement ne peut pas étendre les bornes enregistrées. Les statuts affichés sont ceux de la dernière lecture. Le serveur réévalue l’accès sans tâche planifiée.
- La révocation retire le lien actif et conserve la trace dans org04.decisions. Les scans et les reçus déjà produits sont inchangés. Les 200 changements les plus récents de l’organisation alimentent l’écran. L’expiration résulte des bornes conservées et ne crée pas de tâche ou de ligne supplémentaire.
- Toute modification du lien invalide les liaisons Scan de l’agent via ORG04, y compris sur ses autres événements. Une nouvelle connexion est nécessaire. Une invitation ORG05 acceptée ne crée toujours aucune affectation. La commande refuse les profils inactifs. Aucun droit financier ajouté.
- Les écritures passent par org06_change. L’ancienne route événement exige désormais If-Match avec la révision pour le retrait. Le nouvel écran passe les révisions dans le lot. Les contrôles de même organisation sont effectués lors de la mutation et de la lecture. Aucun changement de clé des tables parentes.

## Portée et reproduction

Le script run.sh requiert PG_BIN (PostgreSQL 17), NODE_PATH avec pg et le laboratoire ORG04 de cette branche. Il utilise une instance locale jetable. Les numéros de scénario sont regroupés dans 23 assertions. Le scénario 12 est contrôlé séparément dans Chromium. Les 15 tests de routes sont dans looga-dashboard/tests/team-security-live.cjs.

Le script test-transaction.sql est réservé à Test. Il génère deux utilisateurs synthétiques, joue leurs contextes SQL avec le rôle authenticated et se termine par ROLLBACK. Il valide la création, la consultation, l’autorisation Scan, le refus d’un retrait par l’agent, la révocation par le propriétaire et le refus de l’ancienne session. Il ne produit aucun jeton Auth. La migration elle-même reste appliquée.

Le navigateur utilise la fixture locale Mon équipe du workflow organizer-team-recipe et une page temporaire /demo qui rend AssignmentsSection avec l’événement 11111111-1111-4111-8111-111111111111. Le script browser.cjs utilise TEAM_OUTPUT, CHROMIUM_PATH et le port local 3101. Les réponses HTTP sont simulées. La validation de la page événement complète connectée à Test et le parcours natif restent reportés.

## Retour arrière

1. Suspendre les écritures des deux routes et tout contrôle affecté. Conserver les refus d’accès, les versions et les journaux. Recenser les liens existants et les fonctions dépendantes. Sauvegarder les données et métadonnées avant toute modification.
2. Si des affectations ont été créées, conserver la migration et les bornes. Corriger en avant avec les mêmes contrôles. Ne jamais rétablir un parcours qui ignorerait l’expiration. Un retour applicatif à 7ce45b1 seul rendrait les anciennes mutations indisponibles.
3. Sur copie vierge seulement, après vérification des dépendances, prendre le verrou 406017 et verrouiller la table dans une transaction. Retirer les deux RPC org06, la politique org06_scope et la fonction org06.visible. Restaurer la définition antérieure de df07_can_scan_event depuis le relevé de la cible. Retirer les trois colonnes et la contrainte org06_period uniquement si la table reste vide. Ne pas réouvrir les écritures directes. Contrôler ORG04 et ORG05, les refus Scan et les ACL avant toute reprise. Ce repli complet n’a pas été exécuté.

## Suite

Les recherches dans les commits disponibles, les textes, LOOGA ORGANIZER.odt et LOOGA-ORG04-ARCHIVES-CODEX.zip ont confirmé la proposition ORG06. Aucun périmètre historique explicite ORG07, ORG08 ou suivant n’a été retrouvé. Voir [le registre unique](REPORTS.md). La recette opérationnelle, la fusion et la production restent ouvertes ou interdites selon les autorisations en vigueur.

La compilation Organizer Next.js avec webpack et vérification TypeScript a réussi dans une copie locale, cache webpack désactivé et clé factice. Les deux routes figurent dans proofs/build.txt. Le code de Scan est inchangé.
