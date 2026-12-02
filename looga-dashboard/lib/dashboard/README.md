# D01 — Dashboard Organizer

Architecture isolée du tableau de bord actuel (route /). La route /dashboard-preview utilise exclusivement des fixtures synthétiques. Le proxy d'authentification existant reste inchangé : l'accès peut nécessiter une session Supabase, mais la prévisualisation ne charge aucune donnée métier Supabase. Pas de modification de schéma, de requête métier, de paiement ni de reversement. Route interdite en production Vercel et en production hors Vercel ; développement local et preview Vercel uniquement.

- model.ts : contrat UI, source et état de disponibilité explicites, valeurs XOF entières.
- fixtures.ts : huit scénarios déterministes, dont plusieurs événements et erreur simulée.
- components/dashboard/preview : consommateur de la source injectable ; aucune donnée réelle.
- D02–D15 : styles, layout, calculs purs, comparaisons, composants et recette.
- Intégration serveur ultérieure : vérifier sémantique total_price, horodatage de confirmation, remboursements, arrondis par billet, capacité et commission au reversement. Ne jamais utiliser les fixtures comme repli pour des données réelles indisponibles. Le solde indique sa base brute ou nette ; aucune conversion implicite. Les ventes sont des groupes de billets homogènes dans les fixtures ; le contrat devra être validé lors de D05. L'historique de publication ne doit pas être déduit uniquement du statut actuel.

Le scénario actif inclut plusieurs événements. Les compteurs de D01 comptent des enregistrements, non des billets. Les KPI métier ne sont pas implémentés ici.

## D03 — Structure responsive
Slots uniques, grille CSS par largeur disponible : une colonne sous 720 px, disposition intermédiaire à partir de 720 px, 65/35 à partir de 1000 px. Les seuils concernent le conteneur, pas la fenêtre. Les composants définitifs remplaceront les emplacements D04–D13. L'ordre visuel desktop diffère partiellement de l'ordre DOM mobile ; vérifier focus clavier et lecture assistée à D15. Les colonnes sont une grille à rangées partagées (espaces possibles selon la hauteur des blocs), à affiner à D14. Aucun KPI ni lien métier simulé comme fonctionnel. Route / inchangée.

## D04 — En-tête
Nom issu du snapshot, date de référence en français (Africa/Abidjan), initiales en repli, CTA de création simulé via le scénario draft (aucune écriture), dialogue notifications informatif jusqu'à D11. Aucun compteur inventé. En-tête disponible pour les snapshots prêts ; chargement et erreur restent dans les panneaux existants. Les contrôles de démonstration restent hors de la future interface réelle. Navigation globale hors périmètre.

## D05 — Calculs purs
calculateKpis(snapshot, window) : intervalle UTC semi-ouvert, ventes confirmées par date de confirmation, remboursements nets connus au snapshot (pas un historique de flux de remboursements), taux pondéré par date de début des événements publiés/passés et réservations valides à la date du snapshot. Billets gratuits inclus au remplissage, groupes de vente homogènes obligatoires. Capacité absente/zéro exclue du numérateur et dénominateur ; couverture partielle signalée. Solde net fourni par le rapprochement, jamais recalculé ni commissionné deux fois ; base brute ou inconnue donne null. quoteTicket applique uniquement la commission organisateur de 8 %, arrondie par billet ; le montant payé est exactement le prix affiché multiplié par la quantité ; montants historiques utilisent frais enregistrés. Taux supérieur à 100 % non masqué (anomalie à traiter). Les annulations sans remboursement restent dans les ventes financières ; la source réelle devra distinguer états de billets et règlements. Pas de calcul historique fiable des remboursements ou de la capacité sans données datées ; D06 devra expliciter cette limite. Aucun changement de route / ni de Supabase. Tests : npm run test:dashboard.

## D05.1 — Suppression des frais acheteurs (décision globale)
Nouvelles ventes : prix affiché = prix payé, commission organisateur 8 % uniquement. Aucun supplément acheteur. Les historiques conservent les montants effectivement enregistrés ; ne pas réécrire les paiements anciens. Les coûts GeniusPay ne sont pas connus ni inclus dans la marge. Cette correction ne change que le moteur de démonstration et ses tests. Voir ECONOMICS-MIGRATION.md pour les autres applications ; déploiement du nouveau modèle de paiement à coordonner avec le serveur, jamais seulement côté affichage.
