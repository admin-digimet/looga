# ORG07 · Paramètres organisateur

[PR 6](https://github.com/admin-digimet/looga/pull/6) de feature/org07-settings-finalization vers develop, base 6b0b26c. Aucun changement de main. Aucun déploiement de production.

Organizer propose six rubriques dans /settings, le suivi des demandes, un score sur les valeurs enregistrées et un lien public pour les organisations approuvées. Mon compte reste accessible par le menu. La Webapp expose /organisateur/[id] et le badge dans la fiche événement. Le Back Office ajoute /verification avec recherche, filtres, pagination et décisions confirmées. La sélection des super-administrateurs avec MFA est le choix restrictif retenu.

Développement et interfaces validés dans le périmètre local décrit dans [TESTS](TESTS.md). Test SQL validé sur les opérations documentées. Les parcours authentifiés hébergés et la distribution de justificatifs restent à qualifier. [Matrice](MATRICE.md) · [Réserves](RESERVES.md) · [Repli](REPLI.md).

La production, la collecte réelle, GeniusPay et les reversements restent interdits. Les nouvelles préférences se limitent à une présentation visuelle.
