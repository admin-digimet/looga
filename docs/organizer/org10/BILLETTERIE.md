# Catégories, accès et stocks

Les styles Standard, Early Bird, VIP, Gratuit et Personnalisé sont indépendants du droit d’accès et des avantages. Le style Gratuit impose un prix nul.

## Capacités

Le verrou transactionnel partagé ORG04 protège les contrôles et les écritures. Chaque catégorie a son stock. Le plafond global compte chaque billet une fois. Les plafonds journaliers comptent chaque billet sur les journées couvertes. Un billet classique couvre les journées de l’événement pour le calcul de capacité. Un billet journalier couvre une journée, un pass personnalisé ses journées choisies et un pass intégral toutes les journées. Les occurrences utilisent leur propre capacité et participent aux plafonds de l’événement.

Les réservations actives et non expirées sont incluses. Une commande de trois pass sur deux journées consomme trois places sur chacune. Les contrôles portent sur le panier entier avant création. Les modifications ne peuvent réduire un plafond sous les engagements.

## Occurrences et droits

Organizer permet de créer une occurrence future et d’y associer des catégories dédiées. Une catégorie ne peut appartenir qu’à une occurrence. Les prix et stocks restent propres à la catégorie. Les modifications utilisent une version et préservent les dates et droits engagés. Une occurrence engagée peut être fermée aux ventes, sans annulation silencieuse.

Le contrat de droits conserve événement, occurrence éventuelle, type, mode d’entrée, journées, conditions et avantages. Les nouveaux billets disposent d’un instantané privé. La Webapp affiche les journées et la prochaine occurrence prévue. Les droits avancés et les occurrences restent fermés à la vente jusqu’à leur contrôle par Scan.

## Réservations

Après identification et acceptation, Test crée une intention idempotente de dix minutes. Le rafraîchissement ne prolonge pas l’échéance. Annulation, échec et expiration libèrent les places. La confirmation gratuite émet les billets dans la même transaction. Un résultat simulé libère le stock sans émettre de billet payant ni créer d’écriture financière.

Chaque nouveau billet gratuit a une quantité de un, un QR et un numéro propres. `org10.reservation_items` relie les billets à une référence commune. Les anciennes lignes restent inchangées.
