# GeniusPay sandbox — recette isolée

Fonction dédiée df07-payment-sandbox, à déployer uniquement sur looga-test. Payment V4 et la production ne sont pas modifiées. Aucun secret dans ce dépôt. Les clés doivent être fournies uniquement dans le gestionnaire de secrets de looga-test par le titulaire du compte, jamais dans le chat, GitHub ou les journaux. La fonction vérifie le projet, l'opt-in, les trois préfixes sandbox, puis l'environnement marchand avant toute réservation. Elle refuse les notifications Live, n'envoie pas les données personnelles du profil au prestataire et limite les achats aux événements de recette DF07-SANDBOX- appartenant à l'utilisateur authentifié.

## Configuration manuelle (non réalisée)
- GeniusPay : Paramètres > API, mode Sandbox. Récupérer pk_sandbox_ et sk_sandbox_.
- Créer un webhook sandbox sur https://qkmfnrwqjmecpkgbjfjk.supabase.co/functions/v1/df07-payment-sandbox/webhook (payment.success et payment.failed). Conserver whsec_sandbox_.
- Secrets de looga-test : DF07_GENIUSPAY_SANDBOX_KEY, DF07_GENIUSPAY_SANDBOX_SECRET, DF07_GENIUSPAY_SANDBOX_WEBHOOK_SECRET. Activer DF07_SANDBOX_ENABLED=yes seulement au moment de la recette. Ne jamais réutiliser les secrets live.
- GET /health vérifie uniquement la configuration locale; ne prouve pas l'authentification du prestataire. Tester le webhook depuis GeniusPay, vérifier HTTP 200. Préparer ensuite un événement synthétique dédié, tester le checkout en sandbox, contrôler le statut SQL et les réceptions signées. Désactiver l'opt-in après recette.

Documentation: https://geniuspay.ci/docs/api
Les annulations, expirations et paiements incertains sans notification terminale restent à rapprocher; aucun règlement réel, retrait ou remboursement. Les tests unitaires utilisent exclusivement des doubles locaux. Les callbacks de recette n'affichent aucune donnée de paiement et n'activent pas les clients de production.
