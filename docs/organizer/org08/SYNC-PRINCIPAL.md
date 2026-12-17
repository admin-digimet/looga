# Synchronisation Looga du 17 décembre 2026

Base develop de7f733. Projet Looga confirmé avant intervention. Les empreintes MD5 des scripts sans blancs de bord concordent avec les instructions enregistrées des deux côtés. Vérification locale depuis la racine avec `sha256sum -c docs/organizer/org08/preuves/principal.sha256`.

Migration | Test | Principal
---|---|---
org08_core | 20261216234558 | 20261217063041
org08_sales | 20261217001843 | 20261217063048
org08_engine | 20261217060448 | 20261217064428
org08_security | 20261217060514 | 20261217064435
org08_campaign | 20261217060541 | 20261217064635
org08_worker | 20261217060555 | 20261217064644
org08_schedule | 20261217060627 | 20261217064708

Les neuf déclencheurs activés ont la même définition sur les deux projets. Les 16 fonctions et leurs ACL, les colonnes, index, contraintes validées et droits des tables concordent. Le contrôle des autres triggers et celui des protections de reversement sont stables à chaque étape. La demande engine expirée a été renouvelée après vérification de son absence. Aucun historique importé ni rejoué.

Le planificateur pg_cron 1.6.4 était installé. Avant activation, une tâche active pour 32 emplacements, aucune attente IO observée, file et campagnes vides. Le worker indexé traite au plus 100 entrées par minute sous SKIP LOCKED avec huit tentatives et temporisation exponentielle. Le premier passage a réussi en 42,52 ms. Cette mesure ponctuelle ne garantit pas la tenue en charge.

Les six catégories disposent de leurs déclencheurs. La recette positive reste celle de Test, sans confirmation de paiement réel. Aucun envoi de recette sur Principal. Les 21 types inactifs restent inchangés. Le signal Realtime est publié avec filtrage par acteur. Les trois contrôles de cible applicatifs acceptent exclusivement les deux origines prévues. Le centre et le Back Office vérifient la sonde de disponibilité. La notification après révocation reste secondaire à la réussite Auth.

[Mesures](preuves/principal.json) · [Refus en lecture seule](preuves/refus.sql) · [Repli](REPLI.md) · [Limites](RESERVES.md)
