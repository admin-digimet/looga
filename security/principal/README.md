# Synchronisation SQL de Principal — INT01 à INT08

Base Git `84c259c`, adaptations `5e13b62`. Principal est le projet `pqecuknwvwgdjjemfyjk`. Test est `qkmfnrwqjmecpkgbjfjk`. Ces deux migrations sont déjà enregistrées sur Principal. Ne pas les rejouer. Les scripts d’origine sont conservés.

## Périmètre et décision

|Lot|Résultat vérifié|
|---|---|
|INT01|Principal possédait 15 définitions publiques dont 12 conformes à V4. Identification par signature et empreinte de six absences et trois différences.|
|INT02|Réconciliation ciblée des contrôles d’accès, réservations, stocks, règlement, rapprochement et dates. Une seule transaction avec V4, sans fenêtre financière intermédiaire.|
|INT03|21 empreintes sur 21 avant ORG04. Aucune réservation ou affectation en attente, activité incompatible, session de scan récente ou manifestation en cours au passage du contrôle.|
|INT04|V4, correctifs des cascades, vérifications initiales et finales, rôles techniques, sessions, reçus et gel des reversements.|
|INT05|Trois tables privées sous RLS forcée, droits de gestion et d’activation séparés. Le trigger des profils reste actif. Aucun envoi d’e-mail.|
|INT06|Aucune affectation existante. Périodes, commandes atomiques, révision, filtre restrictif et invalidation installés. Retrait complémentaire des droits directs.|
|INT07|Comparaison de 20 ensembles de données et des catalogues PostgreSQL. Contrôles de sécurité détaillés dans evidence.json.|
|INT08|Seul security/principal est concerné. Les quatre configurations Vercel restent identiques à 84c259c. Pas de modification de main.|

**GO pour le schéma SQL et les commandes protégées.** La recette opérationnelle et les déploiements restent séparés. Production applicative, paiement fournisseur et reversements restent en NO GO.

## Correspondance historique

|Références Test|Traitement sur Principal|
|---|---|
|20261213161751, 161832 et 161851 du même jour|Schéma, UUID et synchronisation temporelle déjà compatibles. Aucun remplacement de la base.|
|20261213161925|Garde gratuite remplacée historiquement par la version 170046 du même jour, qui tient compte du stock réservé.|
|20261213162941, 163049|Droits de scan, périmètre des affectations et lectures.|
|20261213164955, 170019, 170046|Règlement atomique, réservation de stock, expiration et gratuit.|
|20261213170341, 170402, 171203|Index uniques, ouverture et liaison de paiement, résolution du conflit PL/pgSQL et rapprochement. Aucun appel fournisseur.|
|20261213183738|Les contrôles CV10 de création de billet existaient. Ajout des deux déclencheurs d’admission manquants.|
|CAT02, CAT05 et LOC10|Ville, favoris et localisation privée conservés, sans réexécution.|
|20261215085953, 20261215093501, 20261215094832|ORG04 et correctifs FK dans la même transaction. Contrôles V4 préservés.|
|20261215150627, 20261215162810|ORG05, dans l’ordre fondations, commandes et activation.|
|20261215174623|ORG06 après contrôle de la table vide.|
|Complément Principal|Fermeture des droits directs de modification des agents et de gestion des tables d’affectations pour les rôles API.|

Les versions Test sont des sources historiques. Les deux versions réelles de Principal sont les suivantes.

1. `20261216085051 principal_df07_cv10_org04_org05_org06_secure_sync`. Le corps SQL est produit par `python3 security/principal/bundle.py` depuis cette révision. SHA-256 `ef2f52e8f3279c333512a8cb4d627fbf2b9c723b7f8b4ac899d8216a40558f06`. Empreinte MD5 de la requête enregistrée `c776cf124ae8c56e59772d2a91c002d8`.
2. `20261216085314 principal_org06_staff_direct_acl`. Le corps est `08-staff-acl.sql`. SHA-256 `dd33026700e598c5e9633a38ebf636c597b49304ba4d7fe111f0c270f168c67b`. Empreinte MD5 de la requête enregistrée `56321b4b953f6a4fa903e28109af5297`.

Le générateur assemble 01-preflight, 02-df07, les trois migrations S09, verify.sql de S09, les trois scripts ORG05, ORG06 et 07-final. Il substitue la cible aux cinq contrôles de contexte V4 et réserve les commandes de paiement et d’expiration. Utiliser le commit figé pour reconstruire les requêtes. Chaque corps nécessite une transaction unique gérée par Apply Migration. Ne jamais appliquer 02-df07 seul.

## Écarts RPC initiaux

Les empreintes historiques proviennent des instructions enregistrées dans les migrations Test, comparées à la liste V4 avant toute transformation des fonctions. Le fichier evidence.json contient les signatures complètes et les deux empreintes lorsqu’elles existent.

|Fonction|Écart|Réconciliation|
|---|---|---|
|create_free_ticket|Définition différente|Stock net des réservations, fin de vente, puis enveloppe V4 et idempotence|
|expire_stale_pending_tickets|Définition différente|Seuil, protections DF07, puis délégation à expire_verified|
|validate_ticket_scan|Définition différente|Périmètre et contrôle atomique, puis restriction à la chaîne Scan|
|df07_can_scan_event|Absente|Contrôle propriétaire et agent, puis fenêtres et session ORG06|
|df07_settle_payment|Absente|Primitive de règlement protégée|
|df07_reserve_paid_ticket|Absente|Réservation sous verrou|
|df07_begin_checkout|Absente|Ouverture idempotente et résolution de conflit|
|df07_link_checkout|Absente|Rattachement de référence|
|df07_reconcile_signed_payment|Absente|Rapprochement protégé|

Aucun renommage identifié. Le contrôle V4 des 21 empreintes est resté inchangé. Les nombres de migrations diffèrent car Principal a son propre historique.

## Preuves et limites

- `catalog.sql` compare les objets, types de colonnes, index, contraintes, politiques, déclencheurs, fonctions privées et publiques, rôles, permissions, dépendances de relations et extensions. PostgreSQL ne consigne pas toutes les dépendances internes PL/pgSQL dans pg_depend. Les appels critiques sont également vérifiés par le laboratoire.
- 845 entrées sur Principal et 844 sur Test. Les huit différences concernent pg_cron, la version de supabase_vault, la fonction d’expiration, les ACL de trois commandes et celles des deux tables ORG06. Pas de copie d’extension. Les règles SQL de scan, d’invitation et de profil concordent.
- `verify.sql` est en lecture seule. Il retourne des empreintes globales de contrôle à conserver hors des publications. `evidence.json` présente les comptages et verdicts, sans lignes ni empreintes de données métier. Chaque ligne de conservation indique l’ensemble, le nombre avant, le nombre après et l’égalité des empreintes. Les deux colonnes de version ajoutées aux agents sont exclues de la comparaison des anciennes données. Storage est vérifié par ses métadonnées, sans téléchargement ni vérification binaire des fichiers.
- Répétition sur PostgreSQL 17 isolé avec Auth et calendrier simulés. Depuis la racine du dépôt, fournir pg à Node et les binaires PG17 au PATH puis exécuter `bash security/principal/rehearse.sh`. Aucun accès réseau requis. Le rôle local est restreint avant la migration. La transaction est annulée en fin de test. Une réservation avec preuve d’absence a expiré, deux ont été conservées, la répétition n’a rien annulé et un billet gratuit a été généré. Le script lab-only.sql est interdit sur les projets hébergés.
- Une répétition sur Principal a été interrompue par le contrôle d’activité pendant un créneau cron. Les valeurs initiales ont été revérifiées, puis la répétition et l’application ont réussi sans désactiver le contrôle. Les deux migrations ont été relues par empreintes après validation. Le complément ACL a aussi passé le scénario SQL synthétique ORG06 avec annulation sur Test. Aucun compte synthétique créé sur Principal.
- La tâche existante toutes les dix minutes et le seuil de 30 minutes sont conservés. Après vérification de l’état V4 initial vide, le seuil a été explicitement configuré. L’ancien point d’entrée est limité à postgres et délègue à expire_verified. Une ligne ancienne sans preuve absence_verified ne doit pas être annulée. La fourniture opérationnelle de cette preuve reste dépendante du rapprochement. Aucun rapprochement fournisseur activé.
- Les fonctions Edge hébergées n’ont pas été déployées. Le chemin historique de paiement tente une insertion de billet désormais refusée avant l’appel fournisseur. Les anciens parcours d’écriture directe des billets et de scan peuvent retourner un refus. Les clients de develop disposent de free_once et des commandes Scan sécurisées. Le contrôle d’origine des invitations Organizer reste lié à Test dans le code existant. Les validations opérationnelles REP01 à REP16 restent ouvertes, notamment REP09, REP10, REP11, REP15 et REP16.

## Repli et risque accepté

Le propriétaire a explicitement écarté une nouvelle sauvegarde intégrale. La table privée de référence V4 contient 20 éléments de métadonnées et empreintes après réconciliation DF07. Elle ne restaure ni les données, ni les utilisateurs, ni les objets Storage, ni l’état antérieur complet de DF07. Après COMMIT, une perte ou une corruption peut être irréversible. Aucune restaurabilité intégrale démontrée.

1. Avant validation, toute erreur doit annuler la transaction complète. Vérifier ensuite les versions, rôles et empreintes avant une nouvelle tentative.
2. Après validation, suspendre les écritures concernées et conserver les restrictions financières. Identifier toutes les opérations intervenues depuis la migration, notamment invitations, affectations, reçus et décisions. Ne pas rouvrir les anciennes permissions directes.
3. Privilégier une migration corrective versionnée et testée sur copie. En cas de repli à vide, contrôler d’abord les nouvelles dépendances ORG06, puis ORG05, puis ORG04. Les scripts rollback-empty de Test sont des références uniquement. Ils ne couvrent ni les changements Principal, ni la configuration d’expiration maintenant présente. Ne jamais vider les tables pour les faire passer.
4. Si des données existent, conserver les schémas et leurs traces. Réconcilier les droits et les données avant réouverture. Rejouer les contrôles de conservation et de révocation. Un revert Git seul ne rétablit pas la base.
