# Réserves et décisions

- **ORG11** doit contrôler les droits journaliers, occurrences, entrées uniques et sorties avec retour dans Scan avant toute ouverture des ventes avancées. Les contrats sont préparés et les ventes restent fermées côté serveur.
- Le paiement avancé reste simulé. Une confirmation fiable par un prestataire autorisé est hors périmètre. GeniusPay et les reversements restent gelés.
- La recette authentifiée hébergée de bout en bout reste à réaliser dans un environnement autorisé. Les captures et tests Chromium utilisent des données synthétiques.
- Six échecs Wallet existaient déjà au commit de référence. Ils concernent R23.12 à R23.15, le périmètre MVP et DF07. La revue automatique a refusé l’élargissement des chemins financiers historiques. Les assertions et autorisations financières sont conservées.
- Principal reste hors autorisation. La compatibilité des Previews avec leur base doit être confirmée avant fusion.
- Les optimisations non indispensables restent reportées.

**GO limité** pour la revue technique et les essais sur Test. **NO GO** pour la fusion tant que la compatibilité de la base cible et les contrôles CI bloquants ne sont pas établis. Aucune ouverture des droits avancés ni activation des paiements réels.
