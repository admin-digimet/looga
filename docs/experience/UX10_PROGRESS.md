# UX10 · Suivi de migration

Départ dfa18ae74a75600755d6984efb4de2d6aa60c5f4 sur la PR 19 en brouillon vers develop2. Répertoire propre, source distante identique. Node 24.22.3, npm et verrous existants. UX09 rejoué avant migration, 106 + 10 tests Node réussis. Registres de départ validés, 46 conformes existantes, 55 livrées vérifiées, 30 à vérifier, 11 partielles, une bloquée. CV09 historique conservé, 19 vérifiées, CV07 et CV18 ouvertes.

Constats initiaux. Le layout charge DM Sans malgré Inter local, les pages de lecture et de compte reprennent des tons nocturnes indépendants. Les pages de secours utilisent une autre navigation. Les billets utilisent une clé de cache indépendante du compte. Priorités retenues, socle commun, lisibilité des textes longs, isolation des données et maillage clavier. Le manifeste des tests couvre les 30 parcours et les sondes UI, la 404 et la section profil inconnue. Captures synthétiques avant et après séparées du dépôt.

- ad0d039 · UX10.01 · Inventorier les routes et unifier typographie, couleurs et contrôles Fusion. Layout, globals.css, fusion.css et tests/ux10*. Baseline des registres reçue. Suite, migration des pages publiques.

- 68933e3 · UX10.02 · Migrer lecture, aide, formulaires, promotions, paiements et pages de secours. Pages app, variantes InfoPage, PageIntro et profil organisateur. Vérification des destinations et des classes, recette consolidée en .06. Suite, interactions et accessibilité.

- 84eea1f · UX10.03 · Gérer le focus des dialogues, les menus et les contrôles tactiles. useModalFocus et navigation, limites de coordonnées et erreur fiche. WebKit et Firefox installés localement. Pas de champ public de conditions dédié dans Event ou le studio. UX06.23 reste partielle.

- 7466ffa · UX10.04 · Préparer la sélection éditoriale sans source de production fictive. spotlight.ts, EditorialSpotlight, accueil et tests ux10. Dix cas synthétiques. UX03.04 bloquée sans contrat de diffusion. Suite, compte et billets.

- 4bfd56e · UX10.05 · Migrer compte, préférences, favoris, billets et confirmations. app et components/profile et tickets, caches isolés par compte. Baselines des trois builds et deux contrôles TypeScript réussies. 68 captures avant sur 34 routes. Étape suivante, matrice Chromium, Firefox et WebKit.

- ae951bf · UX10.06 · Parcours simulés, focus et cohérence des billets. 816 configurations initiales, 11 tests Node. Boucle Tab corrigée. Rejouer la matrice et rapprocher les registres.

- 0d5c182 · UX10.06 · Relecture des captures W17, correction du titre sur le dégradé et du dimensionnement de EditorialSpotlight. Recompiler isolément et rejouer W01 et W17. Matrice principale sur ae951bf, contrôle complémentaire sur 0d5c182.
- UX10.07 · Rapprochement des registres et des routes, tests guest, focus, filters et contrast. Les chemins et SHA exacts sont disponibles avec git log --name-only dfa18ae..HEAD. Reprise après publication sur la tête de la PR 19, vérifier le SHA et les trois previews. Garder la PR en brouillon.

- 4378696 · UX10.07 · Première publication vérifiée en brouillon et trois previews READY. La suite WebKit a ensuite révélé un débordement du champ Ville et du tri sur petit écran à texte doublé. Le résultat Chromium seul ne couvrait pas ce risque.
- 60300fa · UX10.06 · Limitation locale du débordement des options natives, focus sur le conteneur du sélecteur, tri sur plusieurs lignes et réemploi du formateur de prix de la Webapp. Test ux10-content pour le catalogue et la fiche. Reprise au dernier SHA de la PR avec les JSON et la grille UX10_TESTS.
