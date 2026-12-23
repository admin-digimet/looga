# Contrat préparé pour ORG11

Chaque nouveau billet géré possède un instantané privé dans `org10.ticket_entitlements`. Il contient l’identifiant de l’événement, l’occurrence éventuelle, le type d’accès, le mode d’entrée, les journées, les conditions et les avantages. Les billets historiques restent inchangés. La RPC `org10_my_ticket_details` restitue les droits au seul acheteur propriétaire.

Le contrôle Scan devra obtenir les droits par une voie serveur autorisée pour l’agent affecté à l’événement. Il devra vérifier l’identité du billet, son état, l’événement, l’occurrence, la période et la journée locale avant toute admission. Un billet classique à entrée unique ne doit être admis qu’une fois. Un pass à entrée unique par journée exige un journal distinct par billet et journée.

Les sorties et retours exigent des transitions d’entrée et de sortie horodatées, un contrôle de présence et une opération atomique empêchant les doubles admissions concurrentes. Un refus ou une répétition doit être journalisé sans créer une admission. Les droits acquis doivent rester ceux de l’émission.

La vente des types journaliers, personnalisés, intégraux, par occurrence et des retours multiples est refusée par le serveur. Leur ouverture nécessite une recette dédiée de Scan et une modification explicite du contrôle de vente. ORG11 et Scan n’ont pas été modifiés ici.
