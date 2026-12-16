# Supabase

Aucune migration créée ou appliquée. Contrôles de métadonnées sur Test qkmfnrwqjmecpkgbjfjk uniquement. Principal hors intervention. La dernière migration observée est cat04_private_catalog_preferences, après ORG06 et ORG05. Les définitions de contrôle sont dans controle-test.sql. Aucune sauvegarde distante.

Les liens payments_ticket_id_fkey et tickets_event_id_fkey existent. Les index df07_payment_ticket_uidx, df07_payment_reference_uidx, idx_tickets_event, idx_events_organizer, idx_payout_requests_organizer et idx_payout_requests_created_at sont présents. Aucun ajout. Aucune table publiée dans supabase_realtime relevée lors du contrôle. Les ventes et futurs changements de statut sont relus au prochain rafraîchissement, sans promesse d’instantanéité.

Aucune colonne publique correspondant à commission, refund ou fee dans l’inventaire. Les paiements admettent pending, success, failed et refunded. Les demandes admettent pending, approved, paid et rejected. Les méthodes de demande autorisées par la contrainte sont wave, orange_money, mtn_momo et bank_transfer. Moov est présent côté encaissement, absent côté demande de reversement. Aucun des quatre opérateurs n’est validé pour le transfert.
