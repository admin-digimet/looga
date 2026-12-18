# Organizer · Corrections V2

Base develop 1435794, [PR 16](https://github.com/admin-digimet/looga/pull/16). Développement et tests ciblés terminés. La validation de bout en bout sur une Preview reliée à Test reste ouverte.

| Lot | Changement | Preuve et limite |
|---|---|---|
| 01 | 7J par défaut, actualisation au changement de jour UTC à Abidjan | abd8561 et 3f64c2f. Bornes et comparaison testées, minuit réel non attendu |
| 02 | Courbes orange et pointillés, axes, infobulles, états vides et erreurs | abd8561. Chromium avec et sans ventes. Net non certifié masqué |
| 03 | Requête de profil limitée aux colonnes permises, identité ACC01 et photo privée | c4138e4. SQL Test, traitement local des images, Storage simulé |
| 04 | Téléphone de contact dans acc01.personal, sans changement Auth | c4138e4. Écriture et seconde session SQL Test, modification d’adresse reportée |
| 05 | Retrait des confirmations et statuts de coordonnées | c4138e4. Captures, services inactifs, marqueur AUTH01 préservé |
| 06 | Destination Mobile Money résolue au serveur par auth01_contact et masquée. Aucune saisie bancaire | c4138e4. Capture immuable en mémoire testée, aucun ordre créé. Lors d’une future ouverture, relire et figer ce numéro dans la transaction de demande |
| 07 | Huit caractères avec les quatre classes, authentification actuelle, appareils et révocation | c4138e4. GoTrue local et API simulée, sessions SQL Test. Un accès existant peut rester valable jusqu’à expiration |
| 08 | Déconnexion et mention de suppression indisponible | c4138e4. Redirection simulée. Verrou API conservé |
| 09 | Préférences ORG08, sécurité obligatoire, paramètres régionaux, visibilité en aperçu | 4a10128 et 579a07e. Préférence ventes relue sur Test sous une autre session |
| 10 | Bandeau noir segmenté et accès aux rubriques manquantes | 4a10128. Calcul ORG07 inchangé, tests à 0, 60 et 100 % |
| 11 | Liste initiale et grille persistante, mêmes filtres, stocks, liens et menu | 4a10128. Recherche, catégorie, statut, ordre et rechargement en laboratoire. Aucune action destructive |

## Diagnostic et repli

Sur Test, authenticated peut lire name, avatar_url, role et is_active. La colonne phone est interdite. Son inclusion faisait échouer le SELECT complet. Le repli historique ne récupérait pas is_active et empêchait donc l’appel ACC01. La requête corrigée réussit avec les droits existants. Vercel déclare les variables URL, clé publique et clé serveur en Preview. La présence de la variable serveur ne prouve pas la validité de sa valeur.

Test a reçu 20261218113519_cor_v2_private_contact depuis security/cor-v2/contact.sql. Seul le serveur peut appeler la nouvelle RPC en dehors de son propriétaire. Le serveur déduit l’identité et la session. La RPC réutilise acc01_personal pour contrôler les droits et la révision et inscrit une activité sans numéro. Pas de nouveau droit sur profiles. Les anciens utilisateurs sans numéro privé peuvent l’ajouter. Un numéro Auth historique affiché ne devient pas automatiquement une destination de retrait.

Principal attend une autorisation distincte. Vérifier les signatures et ACL ACC01, la colonne contact_phone et l’absence de conflit avant d’appliquer uniquement contact.sql. Contrôler ensuite l’historique, les permissions et le gel financier. Sans RPC, seule la modification du téléphone reste indisponible en présence des autres dépendances. Ne jamais exécuter test.sql sur Principal. Pour revenir en arrière, rétablir le code précédent puis retirer uniquement la fonction public.cor_v2_contact(uuid,uuid,uuid,text) après vérification des dépendances. Garder les données, révisions et journaux.

## Preuves et réserves

Les fichiers de preuves couvrent 35 tests Organizer et 41 tests API et ciblage, plus GoTrue local et PostgreSQL Test. Les compilations Next webpack ont utilisé des variables synthétiques et un cache webpack désactivé dans une copie isolée. Les captures before et after proviennent de Chromium avec des adaptateurs locaux et un profil synthétique éditable, y compris avant correction. Elles ne reproduisent pas le refus SQL. Les numéros 1, 10, 18, 21 et 30 correspondent au profil, aux coordonnées, à la sécurité, à la gestion et aux paramètres. Les onglets de ventes, le mode grille après rechargement, la modification du téléphone, le changement d’une préférence et la sortie de session ont été exercés localement.

La Preview Organizer de 579a07e dirige le visiteur anonyme de /account vers la connexion et son code client cible Principal. Ne pas y créer de compte de recette. Vérifier sur une Preview Test avec identité synthétique la session réelle, le stockage privé, les modifications après reconnexion, le changement de mot de passe et la révocation. Le contrôle local des règles de mot de passe ne certifie pas la politique hébergée. Le changement d’adresse, les OTP, la récupération de mot de passe et la double authentification Organizer restent reportés. Les réserves antérieures restent ouvertes. Aucun GO production, reversement, GeniusPay ou suppression de compte.

## Contrôle complémentaire CV20

Le premier passage des 34 contrôles complémentaires a signalé une régression. Si la projection avec avatar échouait, le nom historique disparaissait. La seconde lecture porte désormais sur name, role et is_active pour le seul utilisateur connecté. Le test CV20 attend cette projection et interdit toute demande de phone. Il contrôle aussi le refus d’un compte inactif et le fonctionnement dégradé sans la nouvelle RPC. Les 34 contrôles passent après correction, soit 110 tests ciblés réussis au total.
