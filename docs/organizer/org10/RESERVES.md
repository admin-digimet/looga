# Réserves

## Bloquantes pour la clôture

- Le paiement multicatégories avancé reste simulé. La réservation réelle temporaire avec règlement fiable, expiration et reprise tardive exige un raccordement autorisé compatible avec les protections ORG04 et FIN01. Aucun paiement réel n'a été exécuté.
- Les droits journaliers, multijours et les sorties avec retour ne sont pas vérifiés de bout en bout par Scan. La vente est fermée.
- Les occurrences récurrentes ne disposent pas encore d'une isolation opérationnelle des stocks et commandes.
- Les capacités journalières appliquent une borne conservatrice aux billets classiques. Les pass ne consomment pas encore des capacités distinctes par journée.
- Le regroupement des nouveaux billets est porté par une table de liaison. Le champ historique tickets.reservation_id garde sa contrainte unique, nécessaire à l'isolation financière existante.
- La recette authentifiée hébergée et la compatibilité des Previews avec une base migrée restent à confirmer. Principal est hors autorisation.
- Six échecs Wallet historiques sont reproduits sur le commit de référence. La revue automatique a refusé une extension de la liste DF07 aux chemins financiers et aux autres applications historiques. Aucun élargissement de ces chemins n'a été retenu. Leur correction exige un audit distinct des références.

## Autres limites

La concurrence a été contrôlée par tests SQL synthétiques et par deux sessions sur le verrou partagé. Une campagne de réservations simultanées de bout en bout reste à réaliser sur Test. Les captures sont synthétiques. Aucun chantier ORG11 ou MSG01 n'a été commencé.
