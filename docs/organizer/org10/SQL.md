# Synchronisation SQL

## Test

Projet qkmfnrwqjmecpkgbjfjk. Les migrations additives ci-dessous ont été appliquées dans cet ordre. Leurs sources exactes se trouvent dans security/org10.

| Version | Contenu |
| --- | --- |
| 20261222213528 | Configuration, capacités, contrôles, devis et commande gratuite |
| 20261222213910 | Statistiques propriétaire et contrôle de capacité |
| 20261222214406 | Compatibilité des offres historiques |
| 20261222214538 | Limites de commande |
| 20261222215035 | Prix minimum du catalogue |
| 20261222215429 | Simulations privées |
| 20261222215733 | Validation des offres et bornes |
| 20261222220516 | Visibilité des catégories de brouillon et protection des droits |

verify.sql exécute une recette synthétique avec annulation des données. verify-readonly.sql fournit les contrôles de version, RLS, droits et déclencheurs en lecture seule.

Depuis la racine, node security/org10/prepare-sync.cjs affiche le manifeste et les empreintes SHA-256. Ajouter --out suivi du chemin d'un nouveau répertoire exporte les huit sources et le manifeste. Ce script ne se connecte à aucun projet. Conserver l'ordre des migrations lors d'une synchronisation autorisée.

## Principal

Principal n'a pas été consulté ni modifié. Préparer une autorisation spécifique avant toute vérification ou synchronisation. Les huit fichiers doivent être revus et appliqués dans l'ordre à une base compatible avec ORG04 et FIN01. Contrôler les versions et privilèges avant de rattacher une Preview à cette base. Une synchronisation future doit préserver les données historiques et les protections financières.

Une Preview requiert la même version de schéma que celle utilisée pour sa recette. Ne pas fusionner tant que la compatibilité de l'environnement cible reste inconnue.
