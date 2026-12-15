# ORG04-S V4 · S09 ouvert · S10 NO GO

Périmètre exclusif qkmfnrwqjmecpkgbjfjk. Base V3 7db79bd et brouillon 4dc5b1b conservés. Découpage opérationnel des dix lots selon la demande, en l’absence de cahier V4 détaillé dans le dépôt. Les numéros ci-dessous désignent les travaux vérifiés, sans attester une recette graphique.

|Lot|Exécution et limites|
|---|---|
|V4.01 Auth|PostgreSQL hébergé 17.12, postgres non superutilisateur. Absence de délégation directe du schéma auth aux rôles applicatifs techniques. Accès encapsulé. 35 contrôles GoTrue/PostgREST locaux et quatre connexions Test.|
|V4.02 Propriétaires|Transferts temporaires puis retrait de SET et INHERIT. Les droits ADMIN de création de rôles de postgres restent sensibles. 14 rôles sans LOGIN ni BYPASSRLS. Ne pas appliquer v4-draft.|
|V4.03 Prévol et sauvegarde|14 relations comparées, 21 fonctions, 34 politiques et 10 triggers ciblés concordants. Deux colonnes supplémentaires sur events, city et is_location_secret. Zéro attente au prévol. 20 éléments privés dans org04_s09_backup.baseline, dont 11 empreintes de données. Aucun export complet des lignes.|
|V4.04 Accès|Neuf tables privées sous RLS forcée. Refus des anciens chemins sensibles et des écritures financières directes. Authenticator peut sélectionner les rôles de réception et règlement sans héritage. Aucun JWT technique fourni aux clients.|
|V4.05 Scan|Bail 15 min, contrôle toutes les 4 min, renouvellement dans les 6 dernières minutes par échange Auth et jeton plus récent, plafond 8 h. Sur Test, échéance synthétique raccourcie à 3 min, renouvellement accepté, ancien jeton et session déconnectée refusés. TypeScript et export Android hors ligne réussis. Essai continu sur appareil à faire.|
|V4.06 Gratuit|Webapp par free_once et Client par tickets/purchase. Deux intentions identiques de contenu, deux billets distincts, deux rejeux, stock de 5 à 3. Ancienne signature dédupliquée par session.|
|V4.07 Paiement|Sur Test dans une transaction annulée, réservation puis rejeu reconcile, lien fictif 1020 XOF, règlement refusé avant reçu, reçu durable et double règlement simulé. Billet valide, stock 2 à 1, un terminal et une notification en base. Aucun envoi push prouvé. Aucune transaction fournisseur. Les séquences peuvent conserver des trous.|
|V4.08 Gel|FIN01 ouvert. Création refusée avec HTTP 403. Les cascades vides de suppression puis de mise à jour de reviewed_by bloquaient le nettoyage. Deux migrations ont déplacé DELETE et UPDATE au niveau ligne. INSERT et TRUNCATE restent bloqués par instruction. Test de non-régression local dans tests/payout-cascade.sql.|
|V4.09 Interactions|Organizer par API, visibilité de son agent, autre organisation isolée, désactivation et refus tiers. Scan par Edge, premier passage valide, rejeu cohérent, autre intention déjà utilisée, agent désactivé refusé. Client et Webapp par API. Back Office limité aux refus et routes locales. Pas de parcours administrateur positif hébergé, ni de recette des cinq interfaces.|
|V4.10 Conservation|150 contrôles PostgreSQL locaux dont restauration après validation, 28 tests Node et 63 Organizer, 35 Auth. Voir proofs. Nettoyage confirmé, zéro compte ou session de recette et zéro billet ou paiement en attente, 11 empreintes identiques. Les journaux système Auth suivent la rétention de la plateforme.|

## Historique Test

1. 20261215085953 org04_s09_v4_test_security. Sauvegarde, quatre candidats adaptés au même contexte transactionnel, gateway et contrôles.
2. 20261215093501 org04_s09_empty_payout_cascade.
3. 20261215094832 org04_s09_empty_reviewer_cascade.

Chaque fichier horodaté suppose une transaction de migration distincte. Ne pas rejouer sur Test. verify.sql contrôle l’état final avant reprise de trafic, avec empreintes initiales. Après activité légitime, rapprocher les changements au lieu de remplacer la référence.

Fonctions actives déployées sur Test selon proofs/edges.json. payment v5, df07-payment-sandbox v2, scan v3, tickets v3. events v2 inchangée. Le paquet payment rassemble index.ts et payment.mjs au même niveau en adaptant l’import. Pour scan et tickets, inclure _shared et ajuster les chemins relatifs au paquet. Le contrôle JWT global Edge est désactivé, donc les handlers doivent vérifier la session ou la signature. Sans authentification, scan/validate et tickets renvoient 401. Ancienne synchronisation et ancien sandbox renvoient 410. Initialisation externe 503 et callback non signé 401.

## Restauration et réserves

La répétition sur Test après les trois COMMIT a utilisé BEGIN, search_path pg_catalog,public, verify des contrôles initiaux, rollback-empty.sql et ROLLBACK de la répétition. Les 21 définitions historiques et le droit gratuit ont été retrouvés. V4 est restée active après vérification. Ce contrôle ne démontre pas la restauration complète des ACL, des données perdues ou des anciennes Edge. Le laboratoire a vérifié séparément une restauration persistante après COMMIT. Ne jamais appliquer rollback-empty après activité sans rapprochement ni réouvrir les opérations financières.

Le fournisseur est suspendu. Pour la suite, confirmer gratuité, hôte et contrat de signature, déposer uniquement dans le coffre Test GENIUSPAY_SANDBOX_PUBLIC, GENIUSPAY_SANDBOX_PRIVATE et GENIUSPAY_SANDBOX_WEBHOOK_SECRET. Provisionner par émetteur serveur de confiance deux JWT courts et distincts PAYMENT_INBOX_JWT et PAYMENT_CALLER_JWT avec rotation. Tester hors clientèle les callbacks signés, référence ou montant erroné, doublons, retard, échec, rapprochement et Wave mobile et QR desktop. Le wrapper Test actuel bloque explicitement toute initialisation. Le worker d’expiration reste arrêté. Ne pas ouvrir le payant sans cette recette.

Aucune Preview distante créée. La gratuité et l’isolation de la configuration n’ont pas pu être établies. Une clôture exige encore les parcours réels des cinq interfaces et la recette positive d’administration, avec une durée représentative pour Scan. Les reversements restent indépendamment gelés.
