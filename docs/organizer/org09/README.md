# ORG09 — Création avancée des événements

Référence : `a4e53a7daf6cd7194d4f515544f3ae87ef174e24`. Branche : `feature/org09-event-creation`.

Le studio conserve le formulaire Organizer et les composants de présentation E14. Les données enrichies sont enregistrées avec l’événement ; les médias sont stockés dans un bucket privé. Les fiches, cartes, recherches et profils publics utilisent les mêmes données après publication. Les sections vides restent masquées.

## Matrice

| Lot | Réalisation | Validation |
| --- | --- | --- |
| 01 | Formulaire, anciennes prévisualisations, schéma, RLS et composants E14 examinés | Audit du dépôt et SQL Test ; spécification E01–E14 complète non retrouvée sous forme unique |
| 02 | Informations, catalogue de catégories existant, identité et lieu LOC10 | Formulaire et contrats testés ; sous-catégories non disponibles dans le référentiel actuel |
| 03 | Début, fin, fuseau et calendrier sur plusieurs jours | Contrats temporels et calendrier en fuseau testés |
| 04 | Affiche, aperçu, recadrage, compression et stockage privé | Parcours Chromium synthétique ; recette Storage authentifiée restante |
| 05 | Galerie multiple, ordre, remplacement, retrait | Chromium synthétique et validation du contenu |
| 06 | Profils, portraits, ordre, associations | Chromium synthétique et validation des références |
| 07 | Activités, horaires et intervenants associés | Validation des limites et associations ; ordre à horaire égal |
| 08 | Journées triées, accordéons Webapp | Contrats testés ; recette hébergée à faire |
| 09 | Navigation existante, erreurs, garde contre doubles envois | Chromium 320, 390, 768 et 1440 px |
| 10 | Brouillon serveur, reprise, contrôle de version et récupération locale limitée | Parcours synthétique ; contrôle SQL propriétaire et isolation sur Test |
| 11 | Aperçu avec composants partagés, médias locaux ou signés | Chromium synthétique ; brouillons privés |
| 12 | Publication contrôlée, transitions et édition avec version | Contrats, SQL Test et parcours synthétique ; règles financières conservées |
| 13 | Cartes, fiche, catalogue, recherche et profil publics raccordés | TypeScript et build Webapp ; recette hébergée à faire |
| 14 | Trois migrations additives, bucket privé et gardes de publication | Appliquées sur Test seulement ; Principal non consulté |
| 15 | Tests de contrats, SQL synthétique annulé, Chromium et trois builds | Voir [Recette](RECETTE.md) |
| 16 | Livrables, procédure de synchronisation et réserves | PR vers develop ; fusion conditionnée à la synchronisation et à la recette |

## Réutilisation

Formulaire et sélecteur de lieu Organizer, catégories CAT01/CAT02, règles temporelles, composants `packages/event-ui` (fiche, carte, galerie, artistes, programme, horaires, billetterie), politiques LOC10 et routes existantes de gestion des événements. Les spécifications graphiques consultées sont `VISUAL-RECIPE.md`, `packages/event-ui/README.md` et les composants E14 existants. Aucun paiement ni changement des protections financières.

## État de décision

Développement et validation locale : voir la matrice et les résultats de recette. SQL : Test uniquement. Recette authentifiée hébergée : non attestée. Intégration develop : **NO GO** tant que Principal n’est pas synchronisé et que la cible des Previews et les parcours réels ne sont pas vérifiés. Voir [SQL et repli](SQL.md) et [Réserves](RESERVES.md).
