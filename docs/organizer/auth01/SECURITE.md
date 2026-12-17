# Contrôles

Le POST impose la même origine et JSON. Les champs supplémentaires sont refusés. Validation partagée, huit caractères minimum et quatre classes, confirmation obligatoire. Aucun changement des comptes existants. La clé serveur prépare uniquement une intention à adresse unique, sans mot de passe. Son identifiant aléatoire est transmis dans les métadonnées de création. Le rôle ne provient pas du formulaire. Les métadonnées seules ne suffisent pas à rattacher un compte. L’intention exige une adresse correspondante, expire après trois minutes et est consommée avec la création. Annulation en fin de requête et nettoyage des expirées toutes les dix minutes.

L’insertion Auth déclenche la création ACC01, de l’organisation et d’ORG07 dans la même transaction. Une exception annule ces écritures. Si la réponse est perdue après validation, reprendre par la connexion, sans recréer ou supprimer le compte. Le téléphone de contact privé ne devient pas un moyen de connexion vérifié. Un numéro Auth existant conserve la priorité.

Sur Test, deux tables privées RLS forcée, préparation réservée au service, aucune exécution anonyme des nouvelles RPC. Les trois triggers de gel, RLS et interdiction du DML service_role sur payout_requests sont actifs. Aucun changement financier, MFA Back Office, Scan ou ORG05.
