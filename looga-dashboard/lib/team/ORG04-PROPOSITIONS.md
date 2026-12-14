# ORG04 — Mesures proposées, non exécutées

Aucune de ces mesures n’est une migration appliquée. Soumettre chaque changement à autorisation, commencer sur Test avec deux organisations synthétiques et une procédure de retour arrière. Ne pas modifier les données de Principal pour la recette.

## 1. Statut agent et révocation en ligne

Préférer une seule RPC set_staff_active recevant compte, état attendu, nouvel état et clé d’idempotence. Aucun acteur ou propriétaire fourni par le client. Refuser par défaut. Exiger une session, un profil organizer actif, une organisation approuvée non suspendue et un agent appartenant à cette organisation. Interdire tout changement d’identité, de profil ou de propriétaire. Ne pas ouvrir UPDATE globalement.

Dans une transaction, verrouiller dans le même ordre l’organisation, le compte et les relations pertinentes. Vérifier à nouveau les droits, l’état et les conflits. Une désactivation conserve l’identité et les liens, incrémente une version d’autorisation et écrit un reçu de décision. Les contrôles de billet et changements d’affectation doivent partager la sérialisation du compte. L’opération commencée après la révocation doit être refusée. Tester aussi le cas où la validation obtient le verrou en premier.

Privilégier SECURITY INVOKER et les politiques de ligne avec privilèges de colonnes minimaux. Si un propriétaire de fonction dédié est indispensable, limiter ses droits, figer le chemin de recherche, révoquer EXECUTE public et anonyme et vérifier l’acteur dans la fonction. La seule présence du rôle authenticated ne suffit pas. Ne jamais déplacer une clé privilégiée vers le navigateur.

## 2. Affectations et contrôle direct — ORG06

Ajouter une période de validité, un état suspendu et une version par affectation. Interdire les liens interorganisations par contraintes composites. Remplacer les droits génériques de mutation par des opérations limitées au propriétaire. La réactivation d’un compte ne doit restaurer aucun lien sans sélection explicite et nouvelle validation. Conserver les événements terminés et annulés en consultation historique. Dans l’attente, toute affectation visible bloque la réactivation, y compris une affectation historique. Ne pas effacer l’historique pour contourner ce blocage.

Aligner les RPC et les politiques restrictives des deux projets. Vérifier l’identité Auth, le rôle, les statuts, l’événement et le billet dans chaque transaction. Préserver les contrôles temporels canoniques et faire valider les règles des dates inconnues. Réduire les grants par colonne et utiliser une projection de contrôle sans prix, coordonnées financières ni profils non nécessaires. Vérifier les lectures directes sous chaque rôle, avec et sans lien, avant et après révocation, y compris avec un jeton antérieur. Exiger zéro mutation en cas de refus. Les travaux sur les quantités admises et les instantanés restent séparés.

## 3. Journal des permissions

Créer un journal append-only avec identifiant d’opération, organisation, acteur serveur, compte, cible événement éventuelle, action, état avant/après minimal, résultat, motif codifié, instant serveur et version. Unicité de la clé par organisation. Aucun QR, mot de passe, jeton, email, nom ou charge utile métier. Ajout exclusivement par service de confiance. Pas d’UPDATE ou DELETE par les clients. Lecture par propriétaire de l’organisation et audit habilité. Consigner les succès dans la transaction et les refus dans un canal durable indépendant des rollbacks, sans divulguer les cibles étrangères. Proposition de conservation de 12 mois à valider avec le responsable des données, puis purge contrôlée et tracée. Ne pas inventer de passé.

## 4. Rapprochement des scans

Conserver staff_id historique. Créer un rapprochement dérivé, versionné, sans modifier la source. Accepter seulement un lien unique entre profil et organisation de l’événement valide à la date du contrôle. Distinguer propriétaire, compte agent, identité inconnue et conflit. Ne jamais attribuer par le nom. Ajouter pour les opérations futures un identifiant de compte et une identité Auth établis par le serveur, plus un instant et une version d’autorisation. Présenter les ambiguïtés séparément. Aucune déduction d’admission.

## 5. Hors connexion — proposition T02.17

Autorisation signée d’au plus 15 minutes liée à l’utilisateur, au compte, à l’organisation, à l’événement, à l’appareil et à la version. Stockage sécurisé, refus sans preuve valide, horloge fiable et expiration stricte. Isoler et chiffrer les files par contexte. Après changement d’identité, conserver les opérations non rapprochées sous leur contexte initial. Synchroniser avec reçus idempotents par opération, nouvelle vérification serveur, rejet tracé et rapprochement manuel des conflits. Une décision locale reste provisoire. Aucune garantie de retrait immédiat hors connexion.

## 6. Isolation financière — correction séparée

Avant toute opération privilégiée de reversement, vérifier le profil organizer actif, la propriété explicite et les statuts métier avec une source serveur. Ne pas créer d’organisation implicitement dans ce parcours. Appliquer la même décision aux lectures, écritures, pièces jointes et exports. Protéger les champs sensibles dans les projections et politiques de ligne. Tester refus staff même si une relation d’organisation existe, jeton ancien, organisation suspendue, accès croisé et compte sans rôle. Conserver les règles de calcul, plafonds et protections existantes.

## Validation et retour arrière

Comparer les décisions prévues et observées sur Test, exercer PostgREST et RPC avec sessions synthétiques autorisées et transactions annulées. Inclure concurrence, reconnexion, profil manquant et panne réseau. Activer progressivement après revue des grants, RLS et fonctions. En cas d’écart, fermer les mutations concernées, rétablir la dernière politique sûre et conserver les journaux. Ne pas rétablir automatiquement d’anciennes habilitations.
