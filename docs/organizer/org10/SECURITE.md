# Sécurité et intégrité

- Les RPC d’administration vérifient la session, le propriétaire de l’organisation et son état actif. Les tests SQL utilisent deux organisateurs et deux acheteurs distincts.
- Les tables privées de réservations, droits, occurrences et paramètres ont RLS activée et aucun accès direct pour les rôles applicatifs. Les RPC exposées ont des droits explicites.
- Les prix sont relus côté serveur. Un panier avec un prix fourni par le client est refusé. Les droits avancés ne peuvent pas être réservés par la RPC publique.
- Le verrou partagé protège les stocks et capacités. Les droits et prix engagés ne sont pas modifiables silencieusement. Les billets historiques et la contrainte unique sont conservés.
- La simulation ne crée aucun paiement, crédit ou billet payant. La confirmation gratuite refuse un total non nul. GeniusPay et les reversements restent gelés.
- Les fonctions et protections ORG04 et FIN01 sont conservées. Les assertions financières historiques restent actives.
- Les tests SQL synthétiques sont annulés ou nettoyés avec un contrôle des identifiants de recette. Aucune donnée historique n’est supprimée.
