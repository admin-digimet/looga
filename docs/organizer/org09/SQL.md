# ORG09 — SQL, sécurité et synchronisation

## Test

Projet `qkmfnrwqjmecpkgbjfjk` : migrations appliquées dans cet ordre :

1. `security/org09/202612220001_org09_event_studio.sql` : colonne nullable `events.studio_content`, validation de forme et chemins, bucket privé `org09-event-media`, politiques de lecture, insertion et suppression. Les médias publiés doivent être référencés. Les anciens médias du bucket public `events` restent lisibles ; les écritures historiques sont limitées au préfixe utilisateur.
2. `security/org09/202612220002_org09_studio_guards.sql` : contrôle des champs imbriqués et associations, garde de publication et présence des médias et des billets. Les événements historiques sans contenu studio restent valides.
3. `security/org09/202612220003_org09_typed_content.sql` : types et limites des champs imbriqués, identifiants uniques et contrôle des activités publiées dans les dates de l’événement, y compris pour les écritures directes.

La recette `security/org09/verify-rollback.sql` a réussi sur Test avec identités et événements synthétiques dans une transaction annulée : propriétaire, refus interorganisateur, champs privés, chemins croisés, média manquant et publication. Les politiques et le caractère privé du bucket ont été contrôlés. Le téléversement Storage avec de vrais comptes reste à recetter.

## Principal : préparation uniquement

Principal n’a été ni consulté ni modifié. Après autorisation spécifique, examiner d’abord son schéma, ses politiques existantes, le bucket et l’historique des migrations. Vérifier notamment l’existence et la définition des trois politiques `auth_*_events`. Appliquer les trois fichiers dans l’ordre si compatibles, puis exécuter les contrôles de schéma et politiques. Les essais avec comptes et médias doivent utiliser des identités de recette autorisées. Ne fusionner vers develop que si l’environnement ciblé par la Preview est compatible.

## Repli conservant les données

En cas d’incident, suspendre la publication depuis le studio et revenir à la version applicative précédente. Conserver la colonne et le bucket, ainsi que les médias et événements existants. Ne pas rendre le bucket public et ne pas supprimer les objets. Examiner séparément les politiques et les gardes avant toute modification corrective. Une restauration des anciennes politiques d’écriture doit faire l’objet d’une revue de sécurité spécifique.
