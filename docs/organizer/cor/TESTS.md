# Recette essentielle

Depuis looga-dashboard avec Node 24 et les dépendances locales, exécuter sous Bash

```bash
node --experimental-strip-types --test tests/{cor,team-org05,team-isolation,team-security-live,fin01,events-real-list,dashboard-periods,dashboard-series,dashboard-activity}.cjs
node ../tests/cor/run.cjs
```

74 tests réussis sur 74. Premier passage 72/74. Les contrôles T02.21 et V05 passaient sur la base. Leur comparaison historique refuse toute modification de la liste. Le contrôle cor-events-guard vérifie désormais chaque fragment COR exact et unique, restitue les fragments précédents puis conserve la comparaison intégrale avec Git. Aucun test sauté.

Chromium, esbuild et Playwright, trois largeurs et neuf captures. Composants réels avec navigation, données, envoi et authentification simulés. Aucune identité réelle. Le laboratoire utilise les styles des pages sans la coque globale. Tests des familles, du tri, du graphique, des filtres d’activité, de la cloche et de la largeur du document.

Builds Next webpack locaux avec paramètres synthétiques, cache webpack désactivé dans les copies de travail. Contrôle TypeScript inclus. Voir les résultats dans preuves. Ces contrôles ne valent ni CI complète ni recette authentifiée.
