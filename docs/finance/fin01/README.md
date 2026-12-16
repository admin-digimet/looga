# FIN01 · Mon portefeuille

Branche feature/fin01-wallet-finalization issue de develop a611597. COR12 appliqué. Le portefeuille est une vue en lecture seule. Les ventes sont rapprochées côté serveur. Le disponible est calculé uniquement lorsque toutes les composantes sont connues. La simulation est exclue de l’application. Aucun changement de schéma ou de règle de reversement.

[24 contrôles détaillés](MATRICE.md) · [Règles](REGLES-METIER.md) · [Sécurité](SECURITE.md) · [Tests](TESTS.md) · [Réserves](RESERVES.md) · [Supabase](MIGRATIONS.md) · [Repli](REPLI.md) · [Fichiers](FICHIERS.md) · [Commits](preuves/commits.txt)

| Périmètre | Décision |
|---|---|
| Interface et lecture conditionnelle | GO local |
| Calcul exact sur écritures connues | GO tests |
| Certification historique du solde et des remboursements | Bloquée par les données manquantes |
| Simulation des retraits | GO local uniquement |
| Activation des reversements, GeniusPay, production | NO GO |

La matrice distingue 1 contrôle existant conforme, 14 développements testés, 3 simulations, 4 reports et 2 blocages de données. Les preuves de branche et d’intégration sont rattachées à la PR. Une Preview compilée ne valide pas l’authentification de l’organisateur.

[Carte mobile](preuves/390-02-visible.jpg) · [Synthèse tablette](preuves/768-03-synthese.jpg) · [Transactions ordinateur](preuves/1440-04-transactions.jpg) · [Confirmation fictive](preuves/390-11-confirmation.jpg)
