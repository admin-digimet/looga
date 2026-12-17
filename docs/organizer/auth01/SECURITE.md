# Contrôles

Le POST impose la même origine et JSON. Les champs supplémentaires sont refusés. Validation partagée, huit caractères minimum et quatre classes, confirmation obligatoire. Aucun changement des comptes existants. La clé serveur prépare uniquement une intention à adresse unique, sans mot de passe. Son identifiant aléatoire est transmis dans les métadonnées de création. Le rôle ne provient pas du formulaire. Les métadonnées seules ne suffisent pas à rattacher un compte. L’intention exige une adresse correspondante, expire après trois minutes et est consommée avec la création. Annulation en fin de requête et nettoyage des expirées toutes les dix minutes.

L’insertion Auth déclenche la création ACC01, de l’organisation et d’ORG07 dans la même transaction. Une exception annule ces écritures. Si la réponse est perdue après validation, reprendre par la connexion, sans recréer ou supprimer le compte. Le téléphone de contact privé ne devient pas un moyen de connexion vérifié. Un numéro Auth existant conserve la priorité.

Sur Test, deux tables privées RLS forcée, préparation réservée au service, aucune exécution anonyme des nouvelles RPC. Les trois triggers de gel, RLS et interdiction du DML service_role sur payout_requests sont actifs. Aucun changement financier, MFA Back Office, Scan ou ORG05.

## Accès sans confirmation

Le serveur appelle admin.createUser avec email_confirm=true uniquement pour le nouveau compte créé par AUTH01. GoTrue remplit donc email_confirmed_at. Cette valeur technique autorise la connexion et ne constitue pas une preuve de possession de la boîte. Le marqueur serveur app_metadata.auth01_email_unverified est posé lors de la création, contrôlé en fin de transaction et conservé. Organizer et Webapp traitent cette adresse comme non vérifiée. Aucun badge, téléphone confirmé, invitation acceptée ou privilège lié à une adresse n’est accordé. La création ne touche ni aux réglages communs ni aux comptes existants. Tout consommateur futur de email_confirmed_at doit tenir compte du marqueur. Le parcours ultérieur de confirmation devra le lever côté serveur sur preuve réelle.

Le déclencheur handle_new_user ignore le rôle demandé et initialise user. Seul le parcours de création muni de l’intention privée à usage unique et du marqueur serveur permet à AUTH01 de créer l’organisation et le profil organisateur. Les inscriptions directes ordinaires conservent le rôle user. ORG05 exige toujours une invitation et une identité confirmée. Les missions et privilèges ne sont pas dérivés du formulaire.

Connexion par signInWithPassword sans session persistée dans le client de vérification. Le contrôle des profils actifs et du rattachement non suspendu utilise les droits de la session et précède setSession. Le layout répète les contrôles et propose une sortie locale en cas de refus. Le proxy retrouve sa version antérieure.
