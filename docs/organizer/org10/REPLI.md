# Repli conservant les données

1. Suspendre les nouvelles ventes dans Organizer pour les catégories concernées et conserver les billets déjà émis.
2. En cas d'incident nécessitant une suspension globale, faire examiner puis exécuter manuellement security/org10/rollback-suspend.sql sur le seul projet explicitement autorisé. Le script exige la variable de session looga.org10.rollback à la valeur suspend-managed-sales. Il conserve une copie des configurations et prend le verrou partagé.
3. Revenir à une version applicative compatible avec le schéma enrichi. Garder les colonnes, les tables, le journal et les fonctions. Aucun effacement de réservation ou de billet.
4. Vérifier les permissions, le stock et les accès aux billets existants. Toute reprise doit vérifier la configuration actuelle et les engagements avant de lever la suspension.

Le script de repli n'est jamais lancé automatiquement. Il n'annule aucune opération financière et ne remplace pas les protections existantes.
