# Recette essentielle

Depuis looga-dashboard avec Node 24 et les dépendances locales, exécuter sous Bash

```bash
node --experimental-strip-types --test tests/{cor,team-org05,team-isolation,team-security-live,fin01,events-real-list,dashboard-periods,dashboard-series,dashboard-activity}.cjs
node ../tests/cor/run.cjs
```

74 tests réussis sur 74. Premier passage 72/74. Les contrôles T02.21 et V05 passaient sur la base. Leur comparaison historique refuse toute modification de la liste. Le contrôle cor-events-guard vérifie désormais chaque fragment COR exact et unique, restitue les fragments précédents puis conserve la comparaison intégrale avec Git. Aucun test sauté.

Chromium, esbuild et Playwright, trois largeurs et neuf captures. Composants réels avec navigation, données, envoi et authentification simulés. Aucune identité réelle. Le laboratoire utilise les styles des pages sans la coque globale. Tests des familles, du tri, du graphique, des filtres d’activité, de la cloche et de la largeur du document.

Builds Next webpack locaux avec paramètres synthétiques, cache webpack désactivé dans les copies de travail. Contrôle TypeScript inclus. Voir les résultats dans preuves. Ces contrôles ne valent ni CI complète ni recette authentifiée.

## Après fusion de la PR 10

La recette Team 49917136371 a révélé une troisième comparaison historique à mettre à jour, RC04 sur la couleur active. Le contrôle exact du fragment CSS est désormais réutilisé avant la comparaison avec le blob Git original. La vérification de propriété reste intacte. Le groupe étendu inclut les 74 tests précédents et command-center-isolation, team-model, register-isolation et register-live-contract. Résultat local 136/136, voir preuves/tests-etendus.txt.

Contrôles séparés hors de ce décompte sur la base 8cfeb61. P12 échoue déjà dans dashboard-organization, et deux assertions de périmètre MVP et DF07 échouent dans wallet-isolation. Le contrôle E14 compare 119 chemins DF07 approuvés à 726 chemins déjà modifiés sur cette base. Les règles et workflows correspondants restent inchangés. CI globale non verte.

Les trois Previews de 16b4f15 étaient READY. Les routes /, /events, /team et /payouts d’Organizer et les deux autres racines ont répondu HTTP 200 sans session applicative. Aucun parcours privé certifié.
