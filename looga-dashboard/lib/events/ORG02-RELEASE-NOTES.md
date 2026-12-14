# ORG02 — Gestion des participants

Les données viennent de `tickets`, liées à `profiles` par `user_id` et à `ticket_types` par `ticket_type_id`. Chaque lecture et export est authentifié et filtré par `event_id` après validation que l’événement appartient à l’organisateur connecté. Les politiques RLS existantes restent actives.

Les billets `valid` et `used` sont les seuls statuts confirmés, conformément aux agrégations d’ORG01. Les acheteurs sont dédupliqués par identifiant utilisateur. Les réservations sont dédupliquées par `reservation_id` (avec l’identifiant du billet comme repli si l’ancienne ligne n’a pas de réservation liée). Les places confirmées sont la somme des quantités enregistrées. Un statut `used` ne prouve pas combien de personnes ont été admises : les admissions restent indisponibles et sont réservées à ORG03.

Le modèle actuel expose un billet avec une référence et sa quantité, pas une identité par place. Les réservations groupées ne sont donc pas développées en participants nominatifs. Aucun statut de transaction ou de paiement n’est inféré à partir du statut de billet.

PostgREST renvoie des pages de 1 000 lignes. Les totaux globaux et exports lisent toutes les pages côté serveur et échouent sans résultat partiel si une page échoue. La base ne fournit pas de snapshot transactionnel partagé entre ces requêtes : une réservation créée ou modifiée pendant le parcours peut momentanément déplacer la frontière des pages. L’ordre par identifiant rend le parcours déterministe, mais ne garantit pas une cohérence transactionnelle. Ce point est à approfondir dans ORG03. La liste paginée est recalculée à la demande et ne met pas en cache des données privées.

La recherche est insensible à la casse via `ILIKE`; le repli Unicode des accents n’est pas disponible de façon fiable dans le contrat PostgREST courant sans fonction SQL/extension, et aucune migration n’est ajoutée pour ce lot.

L’export CSV contient uniquement la référence, le nom d’acheteur lorsqu’il est disponible, la catégorie, la date, la quantité, le montant facial et le statut du billet. Il est généré à la demande, protégé contre l’injection de formules et marqué privé/non-cacheable.
