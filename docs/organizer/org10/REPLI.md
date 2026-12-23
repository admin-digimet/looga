# Repli conservant les données

1. Suspendre les ventes concernées dans Organizer.
2. Pour un incident lié aux réservations BIS, faire examiner `security/org10/rollback-bis.sql`. Le script exige le paramètre de session `looga.org10.rollback` égal à `suspend-bis-holds`. Il désactive les nouvelles réservations et annule les réservations actives sous le verrou partagé. Il conserve leur historique et les billets.
3. Pour suspendre aussi les ventes gérées, le script distinct `rollback-suspend.sql` exige `suspend-managed-sales`. Il conserve une copie des configurations.
4. Revenir à une version applicative compatible avec le schéma enrichi. Conserver les tables, colonnes, fonctions, réservations, droits et journaux.
5. Vérifier les accès, engagements et stocks avant toute reprise autorisée.

Aucun script de repli n’est exécuté automatiquement. Aucun remboursement ni changement financier n’est effectué.
