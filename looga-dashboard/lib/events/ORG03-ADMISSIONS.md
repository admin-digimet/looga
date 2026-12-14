# Proposition non exécutée — Admissions partielles

validate_ticket_scan et les fonctions Edge scan consultées sur Test et Principal opèrent sur le billet. Looga Scan appelle la RPC sans quantité. Le passage à used et les répétitions already_used ne prouvent pas combien de personnes ont franchi le contrôle. Aucune quantité admise persistée dans ticket_scans. Les effectifs, restes, taux et répartitions par jour, catégorie et réservation restent indisponibles.

## Contrat proposé

Créer un journal append-only admission_operations avec UUID, ticket_id, event_id, scan_id unique, request_id unique, quantité entière strictement positive, agent authentifié et instant serveur timestamptz. Lier le couple billet et événement par clé étrangère composite. Dériver catégorie et réservation du billet. Conserver les refus dans les scans sans opération positive. Prévoir des corrections compensatoires autorisées et auditées avec référence à l’original.

Une RPC vérifie l’identité, l’affectation active à l’événement, la validité du billet et la fenêtre d’accès. Verrouiller le billet FOR UPDATE avant le calcul du reste. Rejouer une clé de requête identique sans nouvel effet, rejeter les paramètres divergents. Refuser tout dépassement, écrire scan et opération et passer à used seulement à épuisement dans une transaction unique. Interdire l’écriture directe aux clients sous RLS. Sérialiser annulations et corrections sur le même verrou.

Après autorisation, tester d’abord sur Test puis activer par événement neuf. Adapter Looga Scan pour demander la quantité, afficher le reste et rejouer la même clé lors des reprises réseau. Pas de validation partielle hors ligne sans arbitrage serveur. Bloquer les anciens clients sur les événements activés. Ne jamais convertir les anciens used en admissions certaines. Marquer les périodes antérieures comme incomplètes.

Tester les courses sur la dernière place, les rejeux, l’accès anonyme, l’agent révoqué, les croisements d’événements, les quantités négatives et les coupures réseau. Retour arrière par désactivation des nouvelles activations et gel des événements partiellement consommés pour rapprochement. Conserver le journal, sans rouvrir les billets partiels au flux historique.
