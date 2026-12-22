# Recette ORG10

| Scénario | Preuve et portée |
| --- | --- |
| 1 à 4 Catégories, gratuit, payant, mixte | SQL Test et tests locaux. Gratuit réel dans une transaction synthétique annulée. Payant et mixte simulés. |
| 5 Tarifs | Tests unitaires et SQL Test, arrondis unitaires et gratuit. |
| 6 à 9 Périodes, suspension, épuisement et seuil | Vérifications SQL Test et états locaux. |
| 10 à 12 Capacités et pass | Plafonds SQL Test et refus des droits non contrôlés. Pass commercialisable non livré. |
| 13 Récurrence | Fermeture des occurrences non raccordées. Vente par occurrence non validée. |
| 14 à 16 Limites, panier et connexion | Contrôles SQL et recette Chromium synthétique. Reprise authentifiée hébergée à confirmer. |
| 17 à 19 Réservation, expiration et concurrence | Simulation privée, idempotence, expiration et verrou vérifiés sur Test. Pas de blocage payé réel ni de campagne simultanée de bout en bout. |
| 20 à 22 Prix, idempotence, modification | SQL Test, contrôle des prix clients, engagements et droits. |
| 23 à 25 Historique, QR, isolation | SQL Test avec fixtures annulées, QR individuels et contrôle interorganisateurs. |
| 26 et 27 Scan et gel financier | Droits avancés fermés, assertions d'isolation financière conservées. Recette Scan hébergée non réalisée. |
| Responsive | Chromium synthétique à 320, 390, 768 et 1 440 px. Captures dans preuves. |

Les commandes locales de référence sont node tests/org10/unit.cjs, node tests/org10/browser.cjs et node --test tests/wallet-isolation.cjs depuis looga-dashboard. Le navigateur nécessite les outils isolés et les builds CSS Organizer et Webapp. Les contrôles TypeScript et les trois builds figurent dans la recette CI ORG10.

Les vérifications hébergées nécessitent une session autorisée et une Preview reliée au schéma Test. Aucune preuve de paiement réel ni de recette sur Principal.

## Régression financière historique

Le test Wallet complet présente six échecs déjà reproductibles au commit de référence 77ec9b3. Ils concernent R23.12 à R23.15, le périmètre historique du MVP et le périmètre DF07. La comparaison a été exécutée avec le test et les références de ce commit, après normalisation des fins de ligne Windows. Aucun code financier historique n'a été changé pour les corriger. La recette CI conserve ce contrôle et son échec doit être examiné séparément.
