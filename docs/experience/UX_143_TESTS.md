# Recette participant

## Référence 437daa7

- Dans looga-webapp, node --test tests/experience*.test.cjs tests/fusion.test.cjs a donné 52 réussites.
- Dans looga-webapp, looga-dashboard et back-office, npm run build a réussi avant et après les changements.
- Dans looga-client et looga-scan, installation depuis les fichiers verrouillés avec npm ci, puis node_modules/.bin/tsc --noEmit avant et après. Quatre sorties 0. Aucun émulateur natif utilisé.

## Contrôles Node

Depuis looga-webapp, avec Node 24 et les dépendances installées, les commandes suivantes ont donné 106 réussites et aucun échec. Le premier lancement sans compilation de event-time ne trouvait pas build/index.js. Les tests concernés ont été rejoués avec le module compilé sans en modifier les assertions.

```sh
export NODE_PATH="$PWD/node_modules"
export EVENT_TIME_BUILD=/tmp/event143/index.js
node_modules/.bin/tsc --module commonjs --target es2022 --skipLibCheck --outDir /tmp/event143 ../packages/event-time/*.ts
node --test tests/experience*.test.cjs tests/fusion.test.cjs tests/ux143.test.cjs ../packages/event-ui/{catalog,nearby,recommendations,favorites-sync}.test.cjs ../packages/event-time/{event-time,payment-attempt}.test.cjs
```

La référence inclut les 17 paires de contraste EXP01. Cela ne prouve pas la conformité des nouvelles pages. Les suites couvrent aussi CAT, favoris, recommandations, temps, tentatives de paiement, expiration locale et isolation du choix par compte.

## Navigateur local

Dans une copie de travail isolée sans configuration distante, installer Playwright Python et disposer de /usr/bin/chromium. Depuis looga-webapp dans cette copie, exécuter la compilation locale et lancer le serveur. Dans un deuxième terminal, lancer la recette depuis le dépôt.

```sh
NEXT_PUBLIC_API_URL=http://127.0.0.1:3146 npm run build
npm run start -- -H 127.0.0.1 -p 3146
# Deuxième terminal depuis looga-webapp
UX_CAPTURES=/tmp/ux-final python -u tests/ux143-browser.py
```

Les 27 lignes, les identifiants, les affiches SVG, la session et les erreurs sont synthétiques. Les requêtes externes sont bloquées et les mutations interceptées. Le fond cartographique et les photos externes sont donc absents. Le premier essai utilisait des identifiants courts rejetés par le store. Les fixtures utilisent maintenant des UUID. Le serveur de développement a aussi produit une erreur d’initialisation Next et un délai de compilation excessif. Le verdict repose sur le build local.

Les 11 fenêtres mesurent 320, 360, 375, 390, 414, 768, 820, 1024, 1280, 1440 et 1920 px. Le test double la taille racine du texte. Il ne simule pas tous les modes de zoom des systèmes mobiles. Il mesure le document, pas la totalité des débordements internes. Les captures desktop et mobile sont jointes au rapport de livraison.

## Résultat final

Le script Chromium a terminé avec PASS sur la version 5c71058, sans erreur JavaScript ni débordement du document dans les 88 combinaisons testées. Il vérifie notamment 17 liens uniques à l’accueil, un catalogue vide, l’effacement de l’historique, le cumul ville et requête, la date, le budget, le tri, 18 puis 27 identifiants distincts, une image indisponible, le marqueur, la liste, le retour du focus après Échap, croix et application, le refus et la révocation de position, les favoris invités après rechargement et le retour vers les filtres. Les filtres sont contrôlés côté interface, le serveur simulé ne reproduit pas chaque prédicat PostgREST.

Les fiches couvrent lieu secret, complet, vente fermée, gratuit et payant, avec deux journées de programme. Deux unités de la même catégorie sont restaurées après fermeture et connexion simulée. Une baisse de stock bloque la progression. Deux clics émettent une seule requête interceptée, suivie d’une réponse 410. Aucun achat ni billet réel. Les réponses vide et HTTP 503 ont été vérifiées. Le contrôle du singulier exclut la formulation plurielle incorrecte. Il ne vérifie pas toutes les traductions.
