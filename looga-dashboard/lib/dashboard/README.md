# D01 — Dashboard Organizer

Architecture isolée du tableau de bord actuel (route /). La route /dashboard-preview utilise exclusivement des fixtures synthétiques. Le proxy d'authentification existant reste inchangé : l'accès peut nécessiter une session Supabase, mais la prévisualisation ne charge aucune donnée métier Supabase. Pas de modification de schéma, de requête métier, de paiement ni de reversement. Route interdite en production Vercel et en production hors Vercel ; développement local et preview Vercel uniquement.

- model.ts : contrat UI, source et état de disponibilité explicites, valeurs XOF entières.
- fixtures.ts : huit scénarios déterministes, dont plusieurs événements et erreur simulée.
- components/dashboard/preview : consommateur de la source injectable ; aucune donnée réelle.
- D02–D15 : styles, layout, calculs purs, comparaisons, composants et recette.
- Intégration serveur ultérieure : vérifier sémantique total_price, horodatage de confirmation, remboursements, arrondis par billet, capacité et commission au reversement. Ne jamais utiliser les fixtures comme repli pour des données réelles indisponibles. Le solde indique sa base brute ou nette ; aucune conversion implicite. Les ventes sont des groupes de billets homogènes dans les fixtures ; le contrat devra être validé lors de D05. L'historique de publication ne doit pas être déduit uniquement du statut actuel.

Le scénario actif inclut plusieurs événements. Les compteurs de D01 comptent des enregistrements, non des billets. Les KPI métier ne sont pas implémentés ici.
