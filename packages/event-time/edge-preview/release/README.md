# DF07 — Dossier consolidé de bascule

État : BLOQUÉ, NON DÉPLOYÉ. Source : d195bf407894f5bc29787095f2c37a89472f489c. Ce dossier remplace les suppléments SQL successifs comme inventaire consolidé, pas comme autorisation d'exécution.

- migration-candidate.sql : 10 définitions exactes, 4 index, 4 politiques restrictives, 1 trigger et ACL alignées sur test. Les trois colonnes temporelles et la contrainte existent déjà sur principal, aucune colonne supprimée. Précondition volontairement bloquante tant que les critères de recette ne sont pas approuvés. Exécuter uniquement après répétition complète sur une base de référence compatible et coordination des versions clientes.
- preflight-readonly.sql : inventaire en BEGIN READ ONLY / ROLLBACK, sans lignes personnelles.
- edge-test : 4 archives source exactes, avec chemins originaux, fichiers partagés et empreintes Supabase. Payment V4 conserve ses deux verrous de test. Ne pas les supprimer automatiquement ni prendre cette archive pour une version de production prête à activer.
- edge-principal : 4 archives source originales pour récupération contrôlée; ne pas restaurer automatiquement les vulnérabilités historiques.
- original-functions.sql : trois définitions originales pour analyse de récupération uniquement.
- manifest.json : inventaire et critères bloquants. Aucune clé ni donnée utilisateur.

## Séquence de bascule future
1. Vérifier les empreintes et les comptes, tester la concurrence réelle, le contrat sandbox GeniusPay et le rapprochement sans webhook. Vérifier l'absence de régression des clients et l'installation de Scan RPC et Client. L'ancienne application Scan ne peut pas écrire après restriction des droits.
2. Préparer une version compatible des Edge et des clients; ne pas activer de paiement réel. Coordonner une fenêtre sans création de transactions. Préparer les archives de restauration, puis répéter la migration sur une base de référence dédiée. Le cron principal s'exécute sous postgres; ne pas copier le cron dans test ni créer un job supplémentaire.
3. Refaire le préflight principal, appliquer le SQL seulement après validation explicite des gates, déployer les fonctions compatibles dans un ordre coordonné. Vérifier les 75 comptes (le nombre peut évoluer légitimement avant la bascule), RLS, droits, stocks, dates, scan, route de paiement désactivée tant que la recette prestataire n'est pas acquise.
4. Contrôler les cinq applications. Pour la récupération, privilégier une correction en avant et le blocage des opérations sensibles. Aucun retour automatique vers les anciennes protections vulnérables, aucune restauration destructive après des transactions.

## Limites
L'archive Edge test n'est pas une version de production déverrouillée. La date de fin obligatoire à la publication, la concurrence réelle, les achats multi-appareils, la résolution des réservations sans résultat prestataire, la vérification du téléphone physique, et la recette signée GeniusPay restent à traiter. Lighthouse et performance Portefeuille sont en échec dans les recettes historiques; optimisation reportée. Aucune migration principale exécutée dans ce lot.

## Répétition éphémère
Workflow `DF07 consolidated migration rehearsal` : PostgreSQL 17.6, schéma public extrait en lecture seule, rôles/Auth simulés et deux comptes fictifs. Contrôle du verrou, rollback intégral, application sur base locale CI et concurrence réelle avec deux sessions se chevauchant. Aucun accès Supabase ou GeniusPay depuis CI. Ce n'est pas une reproduction complète de l'infrastructure Auth, Storage ou cron Supabase.

## Sandbox GeniusPay
Voir [sandbox/README.md](sandbox/README.md). Fonction de recette séparée, verrouillée par défaut, ne fait pas partie des quatre fonctions candidates à la production. Activation et notification authentiques restent en attente des secrets sandbox.
