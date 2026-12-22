# Sécurité

- Les RPC d'administration contrôlent la session, le propriétaire de l'organisation et l'état actif. Les écritures de configuration passent par une transaction avec contrôle de version.
- Les RPC de commande gratuite contrôlent l'identité, le statut de l'événement, les droits commercialisables, les limites et les stocks sous verrou.
- Les champs de prix fournis par le client sont refusés. Les montants sont relus des catégories.
- Les tables de suivi, de simulation et de journalisation sont privées, avec RLS activée et privilèges retirés aux rôles applicatifs.
- Une politique restrictive protège les catégories de brouillons des accès publics et interorganisateurs. Le propriétaire et les détenteurs autorisés conservent les accès prévus.
- Les droits et conditions liés aux billets émis ne peuvent être modifiés silencieusement. Les stocks ne peuvent passer sous les engagements.
- Les scripts SQL de vérification utilisent des données synthétiques annulées. Les contrôles de sécurité et financiers existants restent actifs.
- Aucun retour navigateur ne confirme un paiement. Les simulations sont séparées des billets et des écritures financières.
