# ORG10 et ORG10-BIS — Billetterie avancée

Le développement reprend la branche existante et la [PR nº 18](https://github.com/admin-digimet/looga/pull/18). La matrice distingue les seize lots ORG10 et les sept lots complémentaires.

## État de livraison

**GO pour la revue technique et la recette sur Test. NO GO pour la fusion vers un environnement dont le schéma reste incompatible ou inconnu.** Aucun déploiement en production. Principal n’a été ni consulté ni modifié.

Les catégories, capacités différenciées, occurrences préparées et réservations temporaires utilisent les fonctions SQL de Test. Les ventes des droits avancés restent fermées côté serveur en attendant leur contrôle dans ORG11. La simulation payante bloque temporairement des places sur Test sans paiement, crédit ou émission de billet payant.

Les billets gratuits sont émis individuellement par le mécanisme existant. Leur regroupement utilise une référence privée commune et conserve la contrainte historique de `tickets.reservation_id`.

## Dossier

- [Matrice](MATRICE.md) et [règles](REGLES-METIER.md)
- [Billetterie](BILLETTERIE.md) et [tarification](TARIFICATION.md)
- [Contrat préparé pour ORG11](CONTRAT-ORG11.md)
- [Recette](RECETTE.md) et [sécurité](SECURITE.md)
- [SQL](SQL.md) et [manifeste SHA-256](MIGRATIONS.json)
- [Repli](REPLI.md), [réserves](RESERVES.md) et [fichiers](FICHIERS.md)
- [Preuves transactionnelles](preuves/TRANSACTIONS.md) et captures synthétiques dans `preuves/`

Les tests locaux, SQL Test, simulations et vérifications hébergées ont des périmètres distincts. Les résultats CI et les liens des Previews sont indiqués dans la PR.
