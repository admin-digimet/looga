# Recette ORG10 et ORG10-BIS

| Scénarios | Résultat et portée |
| --- | --- |
| 1 à 4 Catégories, gratuit, payant, mixte | SQL Test, panier et interface locale. Gratuit émis dans une transaction annulée. Payant simulé avec réservation temporaire. |
| 5 Tarification | Tests unitaires et SQL Test, prix unitaires et arrondis indépendants. |
| 6 à 9 Périodes et stocks | États, suspension, seuil et engagements vérifiés. |
| 10 à 12 Capacités et pass | SQL Test, plafonds globaux et journaliers, conflits entre types. Droits avancés préparés en privé. |
| 13 Occurrences | Identifiants, stock et prix propres, refus des occurrences passées ou mélangées. Vente publique fermée. |
| 14 à 16 Limites et panier | Tests SQL et Chromium synthétiques. Reprise locale du panier. Recette authentifiée hébergée non réalisée. |
| 17 à 19 Réservation et concurrence | Dix minutes, idempotence, expiration, annulation, échec et succès simulés. Deux sessions réelles sur Test ont demandé les mêmes dernières places. Une seule réservation active. |
| 20 à 22 Prix et modifications | Refus des prix client, modifications sous engagements, contrôle de version et droits préservés. |
| 23 à 25 Historique, QR et isolation | Deux billets individuels distincts et regroupés. Deux organisateurs et plusieurs acheteurs contrôlés dans une transaction annulée. |
| 26 et 27 Scan et finances | Vente des droits non contrôlables fermée. Aucune écriture financière réelle. Protections ORG04 et FIN01 inchangées. |
| Responsive | Chromium synthétique à 320, 390, 768 et 1 440 px. Éditeur, occurrence et paniers gratuit et simulé. |

## Résultats locaux

- TypeScript réussi pour Organizer, Webapp, Back Office, Client et Scan.
- Compilations Organizer, Webapp et Back Office réussies avec configuration Supabase synthétique.
- ORG10 cinq tests et ORG10-BIS trois tests réussis. ORG09 six tests et modules temporels et paiement vingt-trois tests réussis.
- SQL `verify.sql`, `verify-bis.sql` et `verify-readonly.sql` réussis sur Test. Les preuves concurrentes sont dans `preuves/TRANSACTIONS.md`.
- Les captures sont synthétiques et ne constituent pas une recette authentifiée hébergée.

## Wallet historique

Après normalisation des fins de ligne Windows, la référence `934b3b14` et la branche présentent chacune 30 réussites et les six mêmes échecs. Ils concernent R23.12 à R23.15, le périmètre MVP historique et DF07. Les assertions restent actives. Sans normalisation, Windows provoque aussi des échecs de comparaison CRLF. Le contrôle CI Linux conserve les six échecs historiques.
