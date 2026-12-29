# Looga · Bilan des décisions participant

## A · Synthèse

Branche feature/looga-experience-143, base 437daa7cd09f80e91bb8ea33987343e6f8c5820f. Le dernier changement applicatif est 5c71058. Les commits suivants ajoutent les tests et la documentation. La livraison jointe à la PR détaille le SHA publié et les liens de déploiement.

Le périmètre comprend la Webapp et la carte Client. La Webapp utilise Syne et Inter, une recherche avec historique de session, un accueil sans répétitions, les favoris en surimpression, les filtres calendaires et de budget, les marqueurs groupés à coordonnées identiques, la fiche immersive et une modale de réservation avec contrôle de disponibilité. Le nouveau parcours réutilise les services existants. Les règles de stock, les paiements, les QR et les protections financières restent sous autorité serveur.

## B · Registre

Les vérifications comprennent la lecture des composants pour les comportements existants, les tests Node et la recette Chromium sur données synthétiques. Le statut existant ne certifie pas les intégrations externes. Les détails sont dans [le registre](UX_143_TRACEABILITY.md).

| Lot | Total | Existantes vérifiées | Livrées vérifiées | À vérifier | Partielles | Bloquées | Non commencées |
|---|---:|---:|---:|---:|---:|---:|---:|
| UX01 | 10 | 0 | 6 | 3 | 1 | 0 | 0 |
| UX02 | 13 | 5 | 3 | 4 | 1 | 0 | 0 |
| UX03 | 18 | 3 | 8 | 6 | 0 | 1 | 0 |
| UX04 | 18 | 8 | 8 | 2 | 0 | 0 | 0 |
| UX05 | 21 | 10 | 7 | 3 | 1 | 0 | 0 |
| UX06 | 26 | 10 | 7 | 8 | 1 | 0 | 0 |
| UX07 | 20 | 10 | 8 | 2 | 0 | 0 | 0 |
| UX08 | 17 | 0 | 8 | 2 | 7 | 0 | 0 |
| Total | 143 | 46 | 55 | 30 | 11 | 1 | 0 |

## C · Tests

106 tests Node réussis, dont les 52 de référence. Chromium a parcouru les quatre écrans sur onze largeurs avec le texte à 100 et 200 %. Les 27 événements sont des fixtures locales. Aucun trafic financier réel. [Commandes, résultats et limites](UX_143_TESTS.md).

## D · Compilations locales

| Application | Base | Après modifications |
|---|---|---|
| Webapp | Build réussi | Build réussi, y compris le build isolé pour Chromium |
| Organizer | Build réussi | Build réussi |
| Back Office | Build réussi | Build réussi |
| Client | TypeScript réussi | TypeScript réussi, sans compilation native |
| Scan | TypeScript réussi | TypeScript réussi, sans compilation native |

## E · Réserves

[Registre des réserves et dépendances](UX_143_RESERVES.md). La bannière de remplacement UX03.04 n’a aucune source qualifiée identifiée. La navigation et les sélections restent utilisables sans bannière. Aucun contenu fictif intégré au produit.

## F · Décisions

| Périmètre | Décision et motif |
|---|---|
| Design System | GO pour revue, Syne et Inter locaux |
| Navigation | GO pour recette, vérifier la position après pagination |
| Accueil | GO pour recette, sans bannière éditoriale de remplacement |
| Cartes | GO pour recette, tests de statuts et favoris invités |
| Explorer | GO pour recette, filtres et pagination locaux |
| Cartographie | NO GO final, vérifier les tuiles et lieux publics réels |
| Fiche | GO pour revue, calendrier et programme simulés |
| Réservation | GO local uniquement, NO GO transaction réelle |
| Responsive | GO Chromium pour les largeurs contrôlées |
| Accessibilité | NO GO certification, tests d’assistance à compléter |
| Recette Preview | GO pour ouvrir la recette si READY, NO GO clôture |
| Fusion vers develop2 | NO GO en attente de revue et des contrôles externes |
| GeniusPay, reversements et production | NO GO |

Aucune fusion, migration, modification de politique distante, activation de service ou publication en production.
