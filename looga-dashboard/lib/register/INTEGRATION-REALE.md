# I01.10.12 — Dossier technique de préparation de l'inscription réelle
Date : 7 décembre 2026. Référence Git : 993eb57e83135c194fceca4f79a81ab052c1c1b2, feature/pro-event-studio.
Statut : NON ACTIVÉ — dossier préparatoire, validation de l'environnement et des contrats réels en attente.
Plan .12–.15 reconstitué puis approuvé par le propriétaire. Aucune migration, DDL, DML, création d'utilisateur, émission OTP, requête vers le service API ou Supabase, ni déploiement d'une fonctionnalité réelle dans ce lot.

## 1. Sources et niveau de preuve
- Vérifié dans le dépôt à la référence ci-dessus : `app/(auth)/register/page.tsx`, `lib/api/auth.ts`, `app/auth/callback/route.ts`, `proxy.ts`, `lib/supabase/{client,server}.ts` (server examiné), `app/(login)/login/page.tsx`, `app/(dashboard)/{layout,account/page,settings/page}.tsx`, `app/api/organizer/route.ts`, `lib/dashboard/{account,organization}.ts`, `lib/register/{types,validation,model}.ts`, `ROLES-ET-BACKOFFICE.md`. Tous les chemins applicatifs sont sous looga-dashboard sauf le dernier.
- Le dépôt ne contient pas le code serveur de POST /auth/register-organizer, ni de migration SQL recensée dans l'arbre Git. Le contrat TypeScript est une preuve du client, non de l'implémentation serveur.
- Inventaire Supabase historique du 2 décembre : profiles.id référence auth.users.id, organizers.user_id référence profiles.id et est unique; suppressions en cascade rapportées; RLS signalée active. Non revérifié aujourd'hui, ne pas s'appuyer sur ces contraintes pour exécuter des écritures sans inspection. Politiques, fonctions et triggers non audités. Aucun accès Supabase live disponible dans cette session.
- Aucun export récent, backup restaurable ni projet de test fonctionnel confirmé pour ce lot. Le propriétaire avait indiqué absence de sauvegarde automatique. Ne pas traiter une branche Git/Vercel Preview comme une base de test isolée.

## 2. Contrats et écarts constatés
| Existant vérifié | Écart / risque à résoudre avant activation |
|---|---|
| /register : formulaire unique, name, organization_name, email, password, phone facultatif, description facultative, confirmation locale | Nouveau parcours 3 étapes + e-mail; téléphone obligatoire, date de naissance, type, pays, ville, consentements non transmis actuellement; description reportée |
| Minimum client 6 caractères, confirmation locale | 12 points de code minimum / 16 recommandés; validation serveur et limite fournisseur à confirmer; contrôle des secrets compromis à spécifier |
| POST ${NEXT_PUBLIC_API_URL}/auth/register-organizer, JSON, Authorization Bearer anon key | Clé publique ne prouve ni identité ni e-mail; le serveur doit valider et protéger la route; aucun endpoint OTP préalable attesté |
| AuthResult = token, refresh_token, user, organizer nullable | Valider le contrat réel, identité, rôle et présence organisation; ancien /register ignore l'erreur setSession avant navigation |
| /login vérifie user.role === organizer et organizer non nul, puis contrôle setSession | Reprendre cette exigence, avec contrôle serveur de l'état réel et des droits; ne pas modifier L01 ici |
| Proxy Supabase getUser, redirections /login et /register, exception locale de /register-preview | Nouvelle orchestration doit maintenir l'exception locale fermée en production et définir le périmètre exact des routes publiques; aucun changement proxy aujourd'hui |
| Dashboard layout vérifie auth et profiles.role; account lit name/email/phone/avatar_url/role et confirmations Auth | Rôle imposé par serveur, cohérence identité; ne pas supposer que le layout valide à lui seul l'approbation, suspension, existence organisation ou l'état d'inscription |
| PATCH /api/organizer : session + rôle + organisation propriétaire; name/logo_url seulement | Ce n'est pas une API de création. Ne pas élargir cette route par défaut. Nom 2–120 côté édition; alignement avec inscription à valider |
| ApiOrganizer expose is_approved/is_suspended; règles de rôles documentées | Valeurs initiales, contrôle d'accès et approbation à confirmer côté backend/RLS; ne pas auto-approuver ni modifier KYC/reversements |

## 3. Correspondance des champs
Légende : « client attesté » = lu/écrit/déclaré par le code; pas de garantie du schéma DB. « candidat » = nom logique, pas une colonne existante ni une migration décidée.
| Champ validé | Cible / transformation proposée | État |
|---|---|---|
| Nom / prénom(s) séparés | profiles.last_name, profiles.first_names candidats ou colonnes existantes équivalentes; conserver profiles.name (affichage prénom(s) + nom) | name client attesté; champs séparés à vérifier |
| Date de naissance | profiles.birth_date candidat, DATE sans heure, accès privé | Non attesté |
| Adresse e-mail | Auth email + profiles.email cohérents; normalisation serveur alignée fournisseur | Lecture client attestée; unicité/confirmation à auditer |
| Indicatif + téléphone | E.164 normalisé vers profiles.phone, obligatoire; pas d'OTP téléphone ni preuve de propriété ici | Client attesté, contraintes et longueur à vérifier |
| Type organisateur | organizers.kind candidat : independent / organization | Non attesté; ne pas confondre avec profiles.role |
| Nom public | organizers.name via organization_name existant, effectivePublicName calculé serveur | Client attesté |
| Utiliser mon nom | Option de saisie réservée à l'indépendant; dériver le nom public au serveur, pas de stockage booléen requis par défaut | Proposition |
| Pays / ville d'activité | organizers.country_code / city candidats, code ISO alpha-2, ville libre; CI par défaut UI | Non attesté; ne pas écrire la localisation personnelle |
| Mot de passe | Supabase Auth uniquement via mécanisme serveur autorisé, jamais profiles/organizers, brouillon persistant ou journal | API actuelle transmet password; mode final à auditer |
| Confirmation | Comparaison avant soumission et contrôles côté serveur selon contrat; ne pas stocker | Transitoire |
| Code e-mail / preuve | Challenge serveur, preuve opaque liée à tentative et adresse; jamais le code simulé de la preview | Nouveau contrat à valider |
| Consentement unique obligatoire | Preuve des deux documents avec versions, empreinte ou référence immuable, date serveur et identifiant utilisateur/tentative | Aucune table/preuve attestée |
| Bienvenue | Projection minimale prénom, nom public, initiales après succès serveur et session valide | Simulation déjà validée |

Pas de description, logo, secteur, réseaux sociaux, localisation personnelle, pièces d'identité ou vérification téléphone durant l'inscription. Vérification avant premier reversement maintenue selon règles financières existantes. Aucune valeur par défaut de migration pour comptes historiques sans décision (date de naissance inconnue, type inconnu, consentement historique non prouvé). Ne pas rétro-inventer de consentement.

## 4. Architecture cible proposée pour .13 (contrat conceptuel, pas des routes créées)
Favoriser un orchestrateur d'inscription versionné côté backend existant après inspection de son code; ne pas modifier le contrat historique utilisé par d'autres clients sans compatibilité. Si backend ne peut évoluer, soumettre alternative avant codage. Les noms ci-dessous désignent des opérations et non des endpoints disponibles.
- requestEmailChallenge(email, contexte de tentative) : réponse uniforme, challenge opaque, échéance et date de renvoi serveur; envoi réel uniquement en test isolé.
- verifyEmailChallenge(challengeId, code) : validation atomique, preuve courte liée à email et tentative; code non exposé dans réponse/log; aucune session dashboard. Si le fournisseur crée un compte Auth au stade OTP, définir d'abord un état provisoire non privilégié et nettoyage contrôlé, ou choisir un mécanisme de preuve séparé; ne pas supposer que l'OTP natif autorise ce flux.
- completeRegistration(proof, profil, organisation, mot de passe, acceptation/version, idempotencyKey) : vérifier toutes les données au serveur, consommer la preuve une seule fois dans un flux récupérable, créer Auth/profil/organisation/preuves, vérifier états et liens, établir session uniquement au succès confirmé. Réponse publique minimale, état récupérable en cas de timeout; le client ne décide jamais de son rôle.
- registrationStatus(attempt, preuve de possession adéquate) : récupérer un résultat ambigu sans réexposer secrets, énumérer comptes ni recréer l'identité. Alternative : redirection vers connexion après succès connu et preuve serveur. Aucun endpoint financier concerné.

Séparer les contrats preview et réels : simulation-verified / simulation-complete et identifiants fictifs ne sont jamais acceptés par le serveur. Conserver /register-preview local-only et noindex. Définir modalités cookies, CSRF/origines, session, TTL/rotation, validation du retour callback (chemin interne autorisé) avant activation. Vérifier type et statut des réponses réelles; les tokens ne transitent pas dans URLs, logs ni stockage applicatif supplémentaire. Toute session remise doit correspondre à un utilisateur authentifié, rôle organizer et organisation liée; respecter suspension/approbation et autorisations existantes.

## 5. Sécurité, données et cycle de vie
- Politique validée : 18 ans minimum (date civile serveur Africa/Abidjan), 6 chiffres, 600 s, 60 s de délai, 5 tentatives par code. Règle du 29 février en année non bissextile et pays autorisés à confirmer; la déclaration de naissance ne constitue pas un contrôle d'identité. Vérifier la normalisation canonique du fournisseur (casse partie locale e-mail), limites des champs, numérotation internationale et longueurs compatibles avec l'édition.
- Génération aléatoire cryptographique des codes, stockage non réversible avec secret serveur si géré en interne, comparaison sûre, consommation atomique, renvoi invalide l'ancien, quota cumulatif par adresse/tentative et IP, limite globale, concurrence et abus; délai/rate limit au serveur indépendants de l'UI. Retour uniforme anti-énumération pour adresse existante; aucun identifiant sensible dans les logs.
- Rôle organizer fixé par le serveur; jamais depuis une metadata contrôlée par le navigateur. Contrôler ownership/RLS/GRANT, triggers existants, FK, unique, procédures SECURITY DEFINER et service_role seulement côté serveur; pas de nouvelle exemption large proxy.
- Ne pas persister mot de passe/confirmation/OTP brut dans brouillon, localStorage, sessionStorage, analytics ou télémétrie; ne pas promettre effacement physique de la mémoire. Rétention minimale des tentatives et preuves, logs pseudonymisés, dates de purge à fixer. Consentement non précoché; deux documents réels consultables, versionnés et approuvés avant .13 réel. Vérification juridique/rétention et politique de mots de passe compromis à confirmer.
- Aucune régression de l'accès des organisateurs existants ni conversion automatique des comptes user/staff/admin. Pas de changement de politique KYC, commissions, soldes, plafonds, reversements, GeniusPay ou Back Office.

## 6. Échecs partiels, doublons, idempotence
États conceptuels serveur : challenge_pending -> email_verified -> provisioning -> complete; échecs retryable/blocked/needs_reconciliation/expired. Stockage durable de tentative avec TTL, sans secrets bruts. Clé idempotente et verrou serveur par identité canonique; associer la clé à un contexte validé sans stocker le mot de passe; même requête répétée renvoie le même résultat ou état, conflit si paramètres non compatibles. Aucun accès dashboard pendant provisioning.
| Incident | Traitement cible |
|---|---|
| Email déjà utilisé | Réponse non énumérante; connexion/récupération du compte, jamais changement automatique de rôle |
| Double clic / requêtes parallèles | Un seul provisionnement; contraintes uniques DB + état durable; retourner résultat cohérent |
| Auth créé, DB échoue | Bloquer session privilégiée; reprendre uniquement la tentative propriétaire après vérification; transaction DB pour profil/organisation/preuves si possible; réconciliation des orphelins; jamais effacer un compte préexistant |
| Trigger crée déjà profiles/organizers | Auditer avant tout ajout; ne pas doubler les insertions; rattachement strict par ID et rôle, échec fermé si incohérence |
| DB réussit, réponse/session échoue | Ne pas recréer; reprendre connexion/session sécurisée après contrôle du compte; afficher état explicite non trompeur |
| Code expiré ou email modifié | Invalider preuve ancienne, nouveau challenge selon quotas |
| Échec définitif / abandon | Purge contrôlée des tentatives expirées; compensation seulement sur entités créées et attribuées à cette tentative, procédure auditée et autorisée |

Auth et DB ne sont pas nécessairement une transaction unique; définir la compensation après inspection des triggers et APIs. Ne pas créer de transaction financière ni attribuer des privilèges pour compenser.

## 7. Inventaire requis avant choix de migration
BLOCKED-DB : obtenir lecture seule du catalogue (colonnes/types/defaults/nullabilité, contraintes/index, policies/grants, triggers, fonctions/routines dépendantes, RLS, auth config, modèle page_contents et versions de CGU/confidentialité si pertinent). Aucune requête contenant des données personnelles ou secrets. Exemples de requêtes d'inventaire à exécuter uniquement après autorisation de lecture et confirmation du projet, aucune exécution dans ce lot :
```sql
BEGIN READ ONLY;
SELECT table_schema, table_name, column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE (table_schema='public' AND table_name IN ('profiles','organizers','page_contents'))
   OR (table_schema='auth' AND table_name='users')
ORDER BY table_schema, table_name, ordinal_position;
SELECT n.nspname, c.relname, con.conname, pg_get_constraintdef(con.oid)
FROM pg_constraint con JOIN pg_class c ON c.oid=con.conrelid
JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE (n.nspname='public' AND c.relname IN ('profiles','organizers'))
   OR (n.nspname='auth' AND c.relname='users');
SELECT schemaname, tablename, policyname, roles, cmd, qual, with_check
FROM pg_policies WHERE schemaname='public' AND tablename IN ('profiles','organizers','page_contents');
SELECT n.nspname, c.relname, c.relrowsecurity, c.relforcerowsecurity
FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace
WHERE n.nspname='public' AND c.relname IN ('profiles','organizers','page_contents');
SELECT schemaname, tablename, indexname, indexdef
FROM pg_indexes WHERE (schemaname='public' AND tablename IN ('profiles','organizers'))
 OR (schemaname='auth' AND tablename='users');
SELECT n.nspname, c.relname, t.tgname, pg_get_triggerdef(t.oid), p.proname
FROM pg_trigger t JOIN pg_class c ON c.oid=t.tgrelid
JOIN pg_namespace n ON n.oid=c.relnamespace JOIN pg_proc p ON p.oid=t.tgfoid
WHERE NOT t.tgisinternal AND ((n.nspname='public' AND c.relname IN ('profiles','organizers'))
 OR (n.nspname='auth' AND c.relname='users'));
ROLLBACK;
```
Inspecter ensuite fonctions référencées et privilèges (lecture seule, ne pas divulguer secrets éventuels), et paramètres Auth via console autorisée. Les migrations candidates peuvent concerner champs nom/prénom/date/type/pays/ville, preuve de consentement et état/challenge de tentative, mais aucune n'est confirmée nécessaire avant inventaire. Approche additive nullable/backfill prudent et contraintes pour nouveaux comptes seulement si validée. Pas de SQL DDL livré ni exécuté.

BLOCKED-BACKEND : localiser source/dépôt ou fonctions du backend /auth/register-organizer et /auth/login, contrôler callers externes, création Auth, triggers, validations, erreurs, atomicité, politique rôle/approval et sessions; identifier fournisseur email et coûts sans souscrire. Confirmer configuration et limites réelles en lecture seule.
BLOCKED-ENV : confirmer projet de test distinct de production, URL/clé de test côté serveur et client, aucun secret de production ni paiement réel, compte/domaine email de test, déploiement isolé et désactivation des notifications externes. Sauvegarde exportée et restauration vérifiable avant toute migration, autorisation spécifique; ne jamais copier des données clients ou secrets dans Git. Vérifier plan de retour arrière et compatibilité avec L01 et clients historiques.
BLOCKED-LEGAL : textes et versions CGU/confidentialité, rétention, majorité et règles de pays, champs requis/longueurs définitives à approuver avant activation réelle.

## 8. Recettes et décision de passage
.12 : dossier + matrice + vérification des contrats existants + identification des écarts livrés; inspection live et confirmation backend/env restent ouvertes. Aucun critère ne peut être considéré vérifié par hypothèse. Contrôle Git : seuls README, ce dossier et test d'isolation sont modifiés; ancien périmètre .11 figé sur son commit exact, test .12 strict. Les workflows actuels Register et Login/3 builds restent inchangés. Events/Dashboard ne sont pas automatiquement déclenchés pour un lot documentaire; référence précédente maintenue.
.13 : ne démarrer le raccordement réel qu'après levée BLOCKED-DB/BACKEND/ENV et décision sur les prérequis juridiques; migrations séparément autorisées, environnement isolé. .14 : deux types, succès/erreurs, codes, concurrence, reprise, rôle et droits, confidentialité/consentements, RLS négatives, absence d'accès partiel, 12 résolutions + clavier/axe, Login/Events/Dashboard/Wallet et 3 builds. .15 : intégration directe /register seulement après validation, sauvegarde/rollback, aucune activation production sans autorisation, suppression preview après recette réelle. Seuils et réserves de performance inchangés.

## Clôture documentaire I01.10.12 et décision de report — 7 décembre 2026
Référence vérifiée a170e35e1f8bcffc9540f90dca93ee30ed1b54d0. Register [146662447916](https://github.com/admin-digimet/looga/actions/runs/47828953606/job/146662447916) : success, 23/23 isolation, 3/3 polices, 28/28 modèle/email, TypeScript strict, 12 résolutions natives + scénario temporel (13/13), deux secondes inscriptions indépendantes, HTTP 404/200/404/404, build production et publication des preuves réussis. Login [47828953704](https://github.com/admin-digimet/looga/actions/runs/47828953704) success, trois compilations et trois statuts Vercel success. Events/Dashboard non redéclenchés sur ce lot documentaire; aucun résultat nouveau imputé. Aucune correction fonctionnelle requise.
Décision du propriétaire : reporter l'intégration Supabase jusqu'à la phase d'intégration ultérieure, après priorité donnée aux interfaces et parcours fonctionnels de Webapp et Organizer. Clôture de la seule partie documentaire de .12; audit réel du schéma/backend/environnement, sauvegarde et prérequis juridiques maintenus ouverts. .13 (intégration réelle), .14 (recette réelle) et .15 (intégration définitive) reportés, non annulés ni déclarés réalisés. Conserver /register-preview local-only, son garde serveur et proxy, et l'ancien /register intact. Ne pas activer OTP réel, session, création de compte, migrations, données de production, GeniusPay ou transactions. Aucun seuil de performance modifié; OPT-01/02/03 et autres réserves historiques restent reportées. La reprise requiert autorisation explicite, environnement isolé et levée des prérequis du dossier.
