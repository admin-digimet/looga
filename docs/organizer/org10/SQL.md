# SQL et synchronisation

## Test

Projet `qkmfnrwqjmecpkgbjfjk`. Les huit migrations ORG10 préexistantes ont été vérifiées avant les cinq migrations différentielles. Le manifeste `MIGRATIONS.json` contient les noms exacts et les SHA-256 des fichiers SQL UTF-8 normalisés en fins de ligne LF.

| Ordre | Version | Objet |
| --- | --- | --- |
| 1 | 20261222213528 | Billetterie, devis et gratuit |
| 2 | 20261222213910 | Statistiques et capacités |
| 3 | 20261222214406 | Compatibilité des offres |
| 4 | 20261222214538 | Limites de commande |
| 5 | 20261222215035 | Prix catalogue |
| 6 | 20261222215429 | Simulations privées |
| 7 | 20261222215733 | Validation des offres |
| 8 | 20261222220516 | Visibilité des brouillons |
| 9 | 20261222223517 | Capacités différenciées, occurrences et réservations |
| 10 | 20261223065542 | Regroupement et prochaine occurrence |
| 11 | 20261223070849 | Protection des occurrences engagées |
| 12 | 20261223071232 | Plafonds communs aux occurrences |
| 13 | 20261223071412 | Correction du calcul de capacité d’occurrence |

Le paramètre de réservation est désactivé par défaut dans le schéma. Il a été activé sur Test pour la recette autorisée. Les scripts de vérification et de repli ne sont pas des migrations.

`node security/org10/prepare-sync.cjs` produit le manifeste local. L’option `--out` suivie d’un nouveau répertoire exporte les sources normalisées et le manifeste sans connexion.

## Principal

Principal n’a été ni consulté ni modifié. Toute synchronisation requiert une autorisation spécifique. Vérifier alors les versions, dépendances ORG04 et FIN01, droits et données historiques. Appliquer uniquement les migrations manquantes dans l’ordre du manifeste après comparaison des empreintes. La migration laisse les réservations désactivées. Leur activation demande une décision explicite et une recette sur l’environnement autorisé.

Avant fusion, confirmer la base réellement utilisée par chaque Preview et sa compatibilité avec le code. Maintenir la PR ouverte si cette preuve manque.
