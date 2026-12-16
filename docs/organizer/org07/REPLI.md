# Repli conservateur

1. Fermer les écritures ORG07 côté serveur et conserver les preuves sans URL signée. Vérifier les opérations en cours.
2. Revenir aux versions applicatives de la base 6b0b26c de façon coordonnée. Conserver les triggers de renouvellement, les tables et les protections ORG04. L’ancien parcours n’affiche pas le badge.
3. Sur Test uniquement, si nécessaire, révoquer EXECUTE sur org07_public(uuid) pour anon et authenticated et sur org07_manage(uuid,text,jsonb) pour service_role dans une transaction contrôlée. Tester les refus et la lecture des événements avant validation.
4. Conserver tous les dossiers, journaux et fichiers. Ne pas supprimer le schéma ni les buckets. Ne restaurer une ancienne valeur métier qu’après comparaison de version et autorisation spécifique. Vérifier le gel financier et les permissions avant réouverture.

Cette procédure est préparée. La transaction de recette annulée ne démontre pas une restauration intégrale.
