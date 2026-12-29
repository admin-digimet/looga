# EXP01.02 — Fondations et isolation
Date : 28/12/2026 UTC

## Référence et décision
Cible GitHub : `admin-digimet/looga`, branche `develop2`, SHA de départ `77ec9b3fcb0ac0b877d106066e8f3fa6f08a73b8` (arbre `1b124c7108f00df69aeaa970da37ca94eb6e9f71`). Le nom develop2 remplace la proposition feature/exp01-experience. L'ancien develop, main et la PR18 doivent rester inchangés.

**GO local limité : fondations implémentées et 15 tests ciblés réussis sur le module isolé et son harnais HTTP ; NO GO intégration / déploiement.** Le dépôt complet n'a pas pu être cloné dans cet environnement : accès Git direct bloqué par certificat non fiable ; aucune désactivation TLS. Le patch a été construit à partir du SHA et de l'arbre GitHub vérifiés, et se compose uniquement de nouveaux fichiers. Aucun commit distant, push, déclenchement CI/Vercel ni accès Supabase/Auth/GeniusPay. Les cinq applications et leurs fichiers existants ne sont pas modifiés. L'intégration Next et la non-régression de l'ensemble ne sont pas certifiées.

## Périmètre
### Nouveaux fichiers
- `looga-webapp/app/experience-preview/route.ts` : Route Handler Next GET, dynamique, Node runtime. Évite de monter le layout principal, Providers Auth, Analytics ou SpeedInsights.
- `looga-webapp/lib/experience/foundation.ts` : rendu HTML statique et variables CSS strictement préfixées .exp-foundation / --exp-, jeux de données figés et fictifs, états d'interface, protection et en-têtes. Aucune dépendance, aucun stockage, aucun appel financier ou réseau, aucun vrai QR.
- `looga-webapp/tests/experience-foundation.test.cjs` : 10 assertions/scénarios unitaires et de structure.
- `looga-webapp/tests/experience-foundation-server.cjs` : harnais HTTP de test lié à 127.0.0.1 (port éphémère).
- `looga-webapp/tests/experience-foundation-http.test.cjs` : 5 scénarios HTTP (GET, chemins historiques non interceptés par le harnais, host, méthodes, paramètres).
- `looga-webapp/tests/experience-foundation-browser.py` : smoke Chromium 5 largeurs, interactions clavier, overflow, requêtes et stockage ; non exécuté faute de binaire Chromium dans l'environnement (lancement tenté). Dépendances de test optionnelles déjà installées sur une machine habilitée.
- `docs/experience/EXP01.02.md` : ce document.

### Isolation
Activation exige simultanément NODE_ENV=development, LOOGA_EXP_PREVIEW_ENABLED=1 et URL HTTP de boucle locale sur /experience-preview. En production, même si le flag est défini, la fonction retourne un 404 sans données de l'aperçu ; les headers interdisent le cache et l'indexation. CSP restrictive (scripts, connect, images, fonts, formulaire, iframe interdits ; CSS inline autorisé), aucun cookie et null de stockage. Le check hostname n'est pas une authentification du client : ne jamais exposer/tunneler le serveur ; lier le serveur au loopback. Le flag est serveur, non NEXT_PUBLIC, aucune modification .env, aucun secret. Ne jamais introduire le flag dans Vercel ; l'activation de Preview distante exigerait une conception/protection et une autorisation distinctes.

**Design volontairement minimal :** couleur Fusion Looga, font système provisoire (pas téléchargement de police ni installation dependency). Archivo et Inter, composants DS et vrai design viendront en EXP01.03. Les données de démonstration ne représentent aucun événement réel, et aucun bouton de paiement, réservation, QR, connexion ou notification n'est actif. Les états sont des accordéons HTML natifs à tester au clavier.

## Recette locale du socle, sans runtime Next
À partir de `looga-webapp`, Node.js 24+ :
```sh
node --test tests/experience-foundation.test.cjs tests/experience-foundation-http.test.cjs
```
15/15 réussis. Pour effectuer la recette navigateur **si** Chromium réel et Python Playwright sont déjà installés (aucun téléchargement via le script) :
```sh
python tests/experience-foundation-browser.py /chemin/vers/preuves-exp
```
Le harnais n'est pas le serveur Next : ses réponses 404 pour autres routes ne testent PAS le fonctionnement des routes historiques. Les protections de la logique pure sont testées ; Next peut gérer d'autres méthodes en 405 et ce comportement doit être vérifié sur la vraie app.

Après réception d'un checkout complet fiable et des dépendances autorisées, à partir de `looga-webapp`, lancer exclusivement en local, sans variables ou services réels, avec loopback et réseau externe bloqué au niveau environnement :
```powershell
$env:LOOGA_EXP_PREVIEW_ENABLED = "1"
npm run dev -- --hostname 127.0.0.1 --port 3107
```
Ouvrir http://127.0.0.1:3107/experience-preview. Tester flag absent => 404, production => 404 ; confirmer GET 200 en dev+flag ; inspecter réseau ; aucun appel aux pages existantes réelles ; vérifier les anciens parcours en fixtures uniquement. Arrêter le serveur puis retirer le flag :
```powershell
Remove-Item Env:LOOGA_EXP_PREVIEW_ENABLED
```
Ne pas lancer une application existante si les scripts/configurations risquent de contacter des services réels : inspecter d'abord les scripts, bases fictives et garde-fous réseau. Le route handler ne monte pas les providers mais une validation réelle du comportement du framework et des builds est encore requise.

## Matrice recette
| Vérification | État |
|---|---|
| Référence develop2 et absence de conflit dans arbre Git | OK |
| Scope de 7 nouveaux fichiers, aucun fichier ancien modifié | OK sur patch |
| Tests purs 10 | 10/10 |
| HTTP loopback 5 | 5/5 |
| Mocks de catalogue et absence d'appels externes dans code | OK statique ; aucun service contacté par le harnais |
| Chromium (320, 390, 768, 1024, 1440) | BLOQUÉ — wrapper système, binaire absent ; recette préparée |
| TypeScript 5 apps, builds Next 3 apps | NON EXÉCUTÉS — checkout complet et dépendances indisponibles, cache npm vide |
| Non-régression du vrai parcours Web/Organizer/Scan/Client/BO | NON CERTIFIÉE — aucun changement aux anciens fichiers, recette à compléter |
| Paiements, finance, QR, lieu secret, Auth | Hors périmètre ; protections et réserves EXP01.01 maintenues |
| GitHub, Vercel, Supabase | Aucune mutation dans EXP01.02 ; références Git recontrôlées après travaux |

## Intégration ultérieure
Ce lot est un patch additif. Contrôler HEAD exact, `git apply --check`, revue et tests puis appliquer sans écraser de fichiers. Le patch est vérifié sur un répertoire vierge pour démontrer son caractère additif, PAS sur le vrai checkout. Aucun push sans décision explicite : sur develop2, les intégrations peuvent déclencher des Previews et des workflows automatiquement. Ne pas changer les paramètres Vercel/CI sans accord. Tenir séparés develop et main/PR18 ; aucune fusion. Revenir en arrière en supprimant uniquement ces 7 nouveaux fichiers ou revert du commit autorisé. Aucun rollback des données requis.

**Avant de valider définitivement EXP01.02 :** disposer d'un checkout complet, rejouer les tests et la recette navigateur/3 builds/5 TypeScript en environnement isolé, puis autoriser séparément le dépôt sur develop2. EXP01.03 peut être préparé indépendamment en local si Franck valide explicitement les réserves ; aucun GO de production.
