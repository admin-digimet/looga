# Sécurité

L’API Organizer vérifie l’origine, la session, le profil actif et l’organisation du propriétaire. L’identifiant et l’acteur sont déterminés côté serveur. Le Back Office applique requireAdmin, AAL2 et requireSuperAdmin. La RPC privée de gestion vérifie aussi le rôle, la propriété et la suspension. Le secret de service est réservé au serveur. La lecture publique passe par une projection restreinte sans pièces, identifiants personnels ni notes internes.

Les trois tables org07 imposent RLS. Aucun droit de gestion pour anon ou authenticated. Les réponses privées sont no-store. La version du profil et la révision des demandes protègent les écritures. Les décisions et suspensions alimentent le journal. Les consultations y enregistrent l’autorisation de lecture avant signature, sans prouver le téléchargement.

Sur Test, org04_payout_stop, org04_payout_update et org04_payout_delete sont actifs et appellent payout_closed. RLS active sur payout_requests, aucun droit INSERT, UPDATE, DELETE ou TRUNCATE pour service_role. Les huit refus locaux figurent dans preuves/gel.txt. Les chemins de paiement sont inchangés. Aucun appel fournisseur effectué.
