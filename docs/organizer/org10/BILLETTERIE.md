# Catégories, accès et stocks

Les modèles Standard, Early Bird, VIP, Gratuit et Personnalisé sont indépendants du droit d'accès et des avantages. Une catégorie possède un stock initial, un prix, des conditions, une période et une limite de commande. Le serveur calcule les états en fonction de son horloge et de l'événement.

## Stocks

Les contrôles utilisent les billets valides, utilisés et en attente. Les écritures concernées partagent le verrou transactionnel ORG04. Le stock disponible tient compte des engagements et des plafonds globaux. Les plafonds journaliers sont appliqués de manière conservatrice à tous les billets classiques. Aucun pass journalier ou multijour n'est commercialisé avant le raccordement de son contrôle de droits.

Les quantités de simulation sont séparées des stocks réels. La confirmation gratuite utilise une transaction et une clé d'intention. Chaque nouveau billet a une quantité de un et un QR individuel. Le regroupement est enregistré dans org10.reservation_items avec une référence commune. Le champ historique tickets.reservation_id conserve son unicité ORG04 et DF07. Les anciennes quantités multiples restent intactes.

## Accès

Le billet classique à entrée unique reste compatible avec le contrôle existant. Les billets journaliers, pass personnalisés, pass intégraux, occurrences et sorties avec retour peuvent être préparés et affichés comme fermés. Leur commercialisation attend un contrôle serveur et Scan approprié. Une occurrence n'a pas encore de stock ou de prix isolé opérationnel.

## Panier

Les offres et le devis sont relus au serveur. La sélection est conservée dans la session du navigateur pendant l'authentification. Les commandes gratuites sont réelles sur une base configurée et autorisée. Pour les paniers payants avancés, la simulation privée illustre l'expiration, l'idempotence et les états sans paiement ni blocage réel. Le parcours historique de paiement reste inchangé.
