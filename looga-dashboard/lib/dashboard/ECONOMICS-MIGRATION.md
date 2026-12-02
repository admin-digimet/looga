# D05.1 — Inventaire de suppression des frais acheteurs
Référence audit : c0575a91e62a2ae0fddf4dfec775b1f2352938be. Périmètre ciblé, non exhaustif ; aucune modification Supabase.

## Références confirmées dans le dépôt
- `packages/event-ui/event-tickets.ts` (lignes 16,22,23) : supprimer les 2 % de ticketTotals, ligne de récapitulatif et note billetterie ; supprimer le mode d'arrondi perTicket après adaptation des appels. `event-checkout.ts` utilise ticketTotals et TicketSummary : vérifier toutes les étapes et confirmations simulées.
- `looga-webapp/components/TicketModal.tsx` (32–33) : supprimer serviceFee, montant grandTotal = prix × quantité ; aligner récapitulatif et CTA. `looga-webapp/lib/api/payment.ts` : initPayment transmet eventId, ticketTypeId et quantity, pas le montant ; le serveur reste autoritaire. Vérifier tickets, PDF et confirmation.
- `looga-client/src/app/payment/[eventId].tsx` (37–39,233–234,335) : SERVICE_FEE_RATE, total et ligne frais. Vérifier parcours mobile, confirmation et tickets.
- `looga-dashboard/components/events/EventRevenueSimulator.tsx` (6–7,17–20,27–28,41–44) : supprimer BUYER_RATE, buyerFee, ligne 2 %, total payé = brut, revenu Looga = commission seule. L'aperçu Event Studio via package partagé doit suivre.
- `looga-dashboard/lib/payouts.ts`, `app/(dashboard)/payouts/NewPayoutModal.tsx`, `PayoutsClient.tsx` : 8 % calculés au reversement sur montant brut. Harmoniser avec commission par billet, base brute/nette et arrondis, pas de double prélèvement. Ne pas modifier isolément.
- `back-office/lib/finance.ts`, `back-office/app/(admin)/payouts/PayoutsTable.tsx` : commission 8 % au reversement, affichage et exports. Même rapprochement à vérifier avec API et finances organisateur.

## Vérifications serveur et recette (ultérieures)
Le commentaire du client mobile indique que l'Edge Function /payment/init ajoute Math.round(base * 0.02). Le code de cette fonction n'a pas été inspecté directement : confirmer et supprimer côté serveur, vérifier montant envoyé à GeniusPay, signature/webhook, rapprochement et remboursements. Ne pas publier les changements d'affichage avant cohérence serveur. Aucun accès Supabase lors de D05.1.
Tester prix affiché = montant débité pour billets gratuits/payants, quantités, annulation, reprise de paiement, remboursement, historique et exports ; distinguer paiements antérieurs (anciens tarifs). Vérifier conditions commerciales, frais du prestataire, revenus back-office, PDF et éventuels autres consommateurs. Looga Scan : vérifier absence de dépendance au montant ; aucune modification identifiée à ce stade.
