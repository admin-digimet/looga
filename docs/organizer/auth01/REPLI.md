# Repli

Suspendre les nouvelles demandes AUTH01, laisser expirer les intentions puis vérifier leur absence. Revenir par PR à la version applicative précédente uniquement après vérification de la compatibilité du parcours historique. Si nécessaire, retirer les droits de préparation et désactiver uniquement zz_auth01_signup une fois les demandes arrêtées. Conserver le nettoyage des intentions expirées, les profils, les comptes, les preuves et le journal. Contrôler la connexion existante et les protections ORG04. Aucun DROP CASCADE et aucune suppression automatique de compte.

Conserver le rôle de base sans confiance dans les métadonnées et la distinction des adresses non vérifiées, y compris en repli. Ne pas restaurer la fonction historique vulnérable. Désactiver d’abord la création puis contrôler les intentions en cours avant toute intervention sur les triggers. Ne pas supprimer les comptes ou leurs journaux.
