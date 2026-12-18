# Supabase Test uniquement

- Migration cor_v2_private_contact enregistrée en version 20261218113519. Essai transactionnel puis application et vérification.
- security/cor-v2/test.sql exécuté sur Test, résultat passed = true puis ROLLBACK. Utilisateurs et sessions synthétiques SQL, sans connexion navigateur. Profil, téléphone, révision périmée, isolation, accès direct refusé, consultation des appareils, lecture portefeuille et persistance ORG08.
- RLS et FORCE RLS des tables privées ACC01 actives. Droit EXECUTE anonyme sur cor_v2_contact absent.
- Bucket acc01-photos privé, 5 Mio, image/webp acceptée. Aucune écriture Storage hébergée testée.
- RLS de payout_requests active. Trois déclencheurs actifs associés à payout_closed. INSERT, UPDATE et DELETE directs interdits à service_role. Aucun mouvement de fonds.
