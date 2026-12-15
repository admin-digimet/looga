# ORG04-S · laboratoire

Les quatre fichiers candidate forment une seule transaction PostgreSQL 17. Le premier ouvre la transaction et le dernier la valide. Les suivants vérifient le même identifiant transactionnel. Ne pas appliquer ces fichiers sur une base distante. La référence est DF07 avec CV10 et LOC10. Le verrou de répétition et la présence du rôle postgres ne valent pas autorisation de migration.

## Recette locale

Depuis la racine du dépôt, fournir dans PG_BIN les exécutables de PostgreSQL 17, avec uuid-ossp et pgcrypto disponibles, et dans NODE_PATH le chemin absolu du dossier node_modules contenant pg. Lancer les scripts en utilisateur non privilégié.

- `bash security/org04/tests/run.sh` crée un cluster local sur socket privé. La base postgres reste la référence. Le script compare les inventaires avant et après reconstitution de la copie rf_trial, y compris les appartenances globales. Seule cette copie jetable est remplacée. Le répertoire temporaire contient des fixtures synthétiques.
- `bash security/org04/tests/run-auth.sh` nécessite GOTRUE_BIN, AUTH_MIGRATIONS et POSTGREST_BIN avec des chemins absolus. Versions éprouvées GoTrue v2.177.0 et PostgREST v12.2.8. Le script génère une clé éphémère, limite les serveurs à la boucle locale et démarre sa propre base. Les utilisateurs sont synthétiques et l'email est confirmé localement. Aucun identifiant de compte distant. Ne jamais exporter les journaux internes de ce laboratoire.
- Pour les adaptateurs et les routes, ajouter les dépendances TypeScript du dashboard et Zustand de Scan au NODE_PATH. Compiler packages/event-time en CommonJS ES2017 et pointer EVENT_TIME_BUILD vers index.js et FREE_BUILD vers payment-attempt.js. Exécuter uniquement les suites suivantes. Les scripts PostgreSQL nécessitent leurs lanceurs.

```sh
node --test security/org04/tests/free.cjs security/org04/tests/routes.cjs security/org04/tests/notification.mjs packages/event-time/edge-preview/release/sandbox/sandbox.test.cjs
(cd looga-dashboard && node --test tests/team-security-live.cjs tests/s06.cjs)
```

## Compatibilité et limites du laboratoire

Les clients actuels conservent un identifiant d’intention pour free_once. Sans identifiant historique, create_free_ticket déduplique une même combinaison utilisateur, session, événement, tarif et quantité. Un second achat volontaire identique exige le nouveau client ou une nouvelle session. Ne pas basculer un même panier entre les deux signatures après perte de réponse. Les fonctions de lecture autorisées sont conservées. Les sept anciennes RPC d’écriture sensibles restent fermées aux clients et au rôle de service.

Le point d’entrée candidat edge/payment.mjs est restreint à Test. Deux rôles techniques distincts sont réservés à la réception et au règlement. Ils ne sont attribués à aucun rôle connecté. Une intégration future doit résoudre leur raccordement côté serveur sans déléguer leurs droits aux utilisateurs. Aucune activation de la création de paiements, du worker d’expiration ou des reversements. Avant toute mise en service, rapprocher les opérations en attente, tester la reprise des callbacks et vérifier la visibilité Auth avec le propriétaire effectivement disponible.

## V4 sur Supabase Test

Voir [le bilan S09](s09/BILAN.md). Les trois migrations horodatées de s09 sont les versions de référence appliquées sur Test. Le dossier v4-draft est historique. La passerelle Test peut sélectionner les deux rôles de paiement sans hériter de leurs privilèges. Les quatre candidats isolés servent aux répétitions locales.
