# Organizer • Recette ORG05 et décision d’intégration

Branche `feature/org04-security-finalization`, base `develop` à 34c0228. La [PR 2](https://github.com/admin-digimet/looga/pull/2) reste en brouillon. Aucun retard sur la base au contrôle. Les workflows de recette existants ciblent les poussées sur develop. Aucun contrôle de PR signalé ni déploiement GitHub pour 427d834. Aucun succès CI ou Preview déduit de cette absence. Les fichiers applicatifs et SQL modifiés depuis 386c4b0 et les références Git figurent dans proofs.

## Développement et recette

|Lots|Livraison|Limites|
|---|---|---|
|01–03|Reprise de Mon équipe, inventaire Test, empreinte SHA-256 d’un secret aléatoire de 256 bits, délai de 48 h, quotas, rotation et version|Les anciennes fondations 20261215150627 restent en place|
|04|GET, POST et PATCH, origine HTTPS imposée pour les écritures, serveur lié au projet Test, droits propriétaire et données de gestion sans lien secret|En cas de réponse perdue, la même action conserve sa clé tant que le formulaire reste monté|
|05|Adaptateur Resend facultatif et modèle Looga, réservation d’envoi unique, états non envoyé, incertain, échec et accepté|Aucun fournisseur utilisable confirmé. Simulation uniquement. Accepté signifie identifiant reçu du fournisseur, sans preuve de réception|
|06–07|Lien par fragment retiré de l’adresse, inscription ou connexion, vérification de l’adresse confirmée, session récente, acceptation et journal atomiques. Création directe par mot de passe organisateur retirée|Pas de modification du trigger ORG04, aucune affectation initiale. En cas de rechargement, rouvrir le message original|
|08–10|Liste, état, dates, actualisation, renvoi, annulation et gestion des refus. Contrôle de version, double clic et reprises|Messages volontairement communs pour plusieurs refus d’identité ou de lien|
|11|Migration 20261215162810 org05_session_activation_and_delivery sur qkmfnrwqjmecpkgbjfjk. Trois identités synthétiques, isolation, rejeu, une acceptation et zéro affectation, nettoyage vérifié|Preuve Auth et SQL distincte de l’interface et du transport de courrier|
|12|Recette locale et preuves ci-jointes|Clôture intégrée suspendue à la recette réelle depuis une origine Test configurée|

La proposition ORG06 du document lib/team/ORG04-PROPOSITIONS.md concerne les affectations et le contrôle direct. Les contrôles de révocation et d’affectation restent applicables. La proposition complète, notamment la durée par affectation et l’alignement entre projets, reste à qualifier. Aucune validation sur Principal.

## Conditions pour la recette intégrée

Définir sur le serveur une origine Test exacte dans LOOGA_INVITE_ORIGIN, sans barre finale. Configurer les variables publiques Supabase Test et SUPABASE_SERVICE_ROLE_KEY du seul Test dans le coffre serveur. Ajouter le chemin /auth/agent/confirmed de cette origine aux redirections Auth, imposer la confirmation de l’adresse. Ne jamais journaliser les corps de connexion ou le fragment. Utiliser un expéditeur validé LOOGA_INVITE_FROM et une clé d’envoi restreinte LOOGA_INVITE_MAIL_KEY. Activer LOOGA_INVITE_FREE_MAIL=confirmed uniquement après vérification de gratuité, de l’absence de suivi des liens et du traitement des données par le fournisseur. Sans ces prérequis conserver l’envoi désactivé.

Sur boîte synthétique contrôlée, vérifier réception unique, rotation, confirmation, connexion, rattachement unique, refus de l’ancien lien et absence de droits avant affectation. Contrôler ensuite la révocation sur Scan. Exécuter les contrôles d’intégration de la PR avant fusion. Les neuf réserves V4 restent suivies dans [le registre S09](../org04/s09/RESERVES.md). Aucun accès Principal, aucune activation GeniusPay ou FIN01. S10 et production restent interdits.

## Repli

1. Bloquer les écritures d’invitation et la route d’activation, arrêter les envois et attendre la fin des requêtes. Garder la création par mot de passe organisateur bloquée.
2. Vérifier les dépendances, les comptes rattachés et les trois tables privées. Sur état vierge uniquement, exécuter rollback-empty.sql entre BEGIN et COMMIT avec arrêt sur erreur. Vérifier les signatures et droits d’origine avant validation. Le script verrouille les tables et refuse toute activité. Retour testé après validation locale de la migration.
3. Si une invitation, tentative ou trace existe, conserver les données et les audits. Prendre une sauvegarde intégrale chiffrée et tester sa restauration sur copie avant tout correctif de données. Privilégier une migration corrective compatible, sans rétrograder les profils ni restaurer les anciens accès. Vérifier les sessions et l’isolation avant réouverture. Les relevés de métadonnées ne constituent pas une sauvegarde intégrale.

## Preuves reproductibles

- 32 contrôles locaux dans proofs/postgres.json, dont concurrence, échec atomique, session et restauration après commit. Le script run.sh réutilise le laboratoire Auth ORG04. Sur Test, deux versions présentes, trois tables sous RLS forcée, 22 contraintes, neuf index et fonction de protection des profils inchangée. Voir controle.json et test.json.
- 156 tests réussis sans omission dans proofs/tests.tap. Depuis looga-dashboard avec les dépendances du projet, exécuter `node --test --test-concurrency=1 --test-reporter=tap tests/{command-center-metrics,events-command,events-overview,events-participants,live-participants,events-live-statistics,events-statistics,team-security-live,s06,team-isolation,team-org05,team-scan-preview}.cjs`. Les sept tests des routes sont inclus. Les contrôles historiques de périmètre ont conduit à déplacer les adaptateurs réseau hors de lib/team.
- ORG01 couvre notamment ventes et remplissage. ORG02 couvre filtrage, droits et export CSV. ORG03 couvre les indicateurs et leurs agrégations. ORG04 couvre les restrictions de l’équipe, le gel financier et les refus après révocation. Scan couvre 240 minutes accélérées, 20 renouvellements, coupure, reconnexion et doublon.
- D01 01 à 23 sont repérés dans le relevé PostgreSQL, 24 dans les essais du transport et 25 dans les parcours Chromium. Mon équipe aux largeurs 320, 390, 768 et 1440. Création de compte puis connexion et acceptation à 390 et 1440, fragment retiré de la barre d’adresse. Les captures sont synthétiques. Les routes sont simulées en navigateur, y compris la confirmation Auth. Aucun appareil physique ni message distribué dans ces essais.
- Pour rejouer le navigateur, reprendre la fixture locale du workflow organizer-team-recipe dans une copie, préparer les polices par `node scripts/prepare-organizer-fonts.cjs`, ouvrir Next sur 127.0.0.1:3101, définir TEAM_OUTPUT et lancer les deux scripts team-visual-browser.cjs et team-activation-browser.cjs dans tests. CHROMIUM_PATH permet de choisir un binaire local.
- Les fichiers vercel.json désactivent le déploiement automatique de cette branche. Aucune Preview créée. Les compilations locales emploient Next avec webpack, cache disque désactivé dans les copies, clé factice et aucune transaction.

Les trois compilations Organizer, Webapp et Back Office ont abouti. Les 404 des fontes venaient du lancement direct de Next sans l’étape de préparation des fichiers ignorés par Git. Sur le build Organizer local servi par Next, les huit fontes préparées ont répondu 200 et Chromium les a chargées aux quatre largeurs. La réserve 08 est levée en laboratoire. L’affichage hébergé relève toujours de la recette intégrée.

**Décision.** ORG01–03 restent utilisables en recette locale. ORG04 conserve sa clôture technique conditionnelle. Le code ORG05 est livré pour Test. Sa validation opérationnelle et la clôture de sécurité globale restent ouvertes. Ne pas fusionner cette PR en l’état.
