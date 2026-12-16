# Catalogue Looga · CAT01 à CAT05

[81 contrôles individuels](MATRICE.md) · [PR 3](https://github.com/admin-digimet/looga/pull/3) · [sources modifiées](preuves/fichiers.txt) · [commits fonctionnels](preuves/commits.txt) · [recettes](preuves/)

Base develop eb46286. Les colonnes sont exclusives. Développé inclut correction ou ajout de preuve automatisée. Conforme désigne une fonction existante vérifiée au niveau précisé dans la matrice.

|Chantier|Conformes|Développés|Reportés|Bloqués|Décision de développement|
|---|---:|---:|---:|---:|---|
|CAT01|6|6|0|0|GO|
|CAT02|9|3|0|0|GO|
|CAT03|14|4|0|0|GO local|
|CAT04|6|13|1|0|GO hors suivi de navigation|
|CAT05|13|6|0|0|GO local|

## Choix et portée

- CAT01 conserve les photos et le titre de la page d’accueil. Le référentiel packages/event-ui/category-catalog.ts associe les 23 clés sans réécriture. Théâtre et humour restent dans Concerts, sport et auto-moto dans Festivals, les activités diverses dans Lifestyle. Ces associations historiques restent discutables. Le serveur refuse les clés inconnues. Les liens courts étendent une famille à ses anciennes clés.
- CAT02 privilégie city. Les adresses historiques sans ville structurée restent visibles dans la liste générale. La recherche stricte ne leur invente aucune ville. Les formulaires et le chevron sont ceux d’Organizer.
- CAT05 conserve les clés séparées et la file locale. Import volontaire depuis Mes favoris, après connexion, avec Web Locks. Le transfert attend le drainage et la relecture du serveur avant de nettoyer la source. Sans Web Locks, sérialisation dans le même onglet et import indisponible. Les anciennes données non attribuables restent intactes et hors import. La synchronisation se relance à la connexion, au retour réseau et au focus. La variable NEXT_PUBLIC_LOOGA_FAVORITES_SYNC=false suspend le distant. Les entrées indisponibles restent sans achat. Une écriture durablement refusée peut nécessiter le retrait de l’entrée en attente.
- CAT04 ne collecte aucun parcours de navigation (04.07 reporté, absence de finalité justifiée). Dans packages/event-ui/recommendations.ts les poids indicatifs sont 30 pour le choix explicite, 25 pour les favoris, 15 pour les achats autorisés, 10 pour la ville, 10 pour les vues normalisées, 5 pour la proximité de date et 5 pour la nouveauté. Les choix explicites priment sur les indices indirects. Les critères absents sortent du dénominateur. Diversification sur dix résultats avec sept affinités, deux découvertes et une nouveauté si disponibles. Favoris et achats sur consentement distinct. Aucun GPS nécessaire.
- CAT03 conserve la demande explicite et les rayons 5, 10, 25, 50 km. Distance à vol d’oiseau. Photon propose des résultats sur action explicite pour limiter les requêtes. Pas d’envoi à chaque frappe. Le classement reste disponible sans fond de carte. LOC10 demeure inchangé. Les événements secrets sont exclus de la requête géographique et filtrés au décodage. Les coordonnées sont nulles dans la projection publique et la position du visiteur reste en mémoire.

## Bases et sécurité

Migration unique cat04_private_catalog_preferences dans [01-preferences.sql](01-preferences.sql), Test 20261216100005 puis Principal 20261216100138. Relation absente au prévol des deux côtés, dépendances Auth présentes. Création additive sans reprise de données. Après application, les deux bases ont RLS activée et forcée, trois politiques, mise à jour authentifiée et aucune lecture anonyme de catalog_preferences ni de event_private_locations. Empreinte MD5 commune e1fef6b17c732e73e69e8eceae488f39 des colonnes, contraintes et expressions de politiques examinées. Elle ne représente ni les données ni une sauvegarde.

[Recette SQL](test.sql) sur Test uniquement, résultat catalog_ok=true puis ROLLBACK. Identités synthétiques, rôles simulés, ville et catégorie à la création et en modification, valeurs invalides, GPS public, refus GPS secret, doublons et isolement des favoris, écriture et isolement des préférences. Principal a reçu des contrôles de métadonnées. Aucune réapplication des migrations CAT02, CAT05 ou LOC10.

## Validation et limites

- 29 tests Node réussis avec NODE_PATH=$PWD/looga-webapp/node_modules node --test packages/event-ui/*.test.cjs. Deux instances du store avec réseau simulé et panne, changement de compte, reprise et suppression distante.
- Next build --webpack et TypeScript en copie isolée, cache de compilation désactivé, paramètres locaux synthétiques, Organizer 16.2.2 et Webapp 16.2.4. Previews de 0c94cc9 READY sur Vercel pour Webapp, Organizer et Back Office. Vérifier le statut final dans la PR et sur le SHA de develop.
- Chromium 390 et 1440 px avec réponses REST synthétiques, images externes et tuiles bloquées. Photon HTTP 200 pour Abidjan, réponse bornée rejouée dans le composant Organizer isolé, sélection, déplacement et confirmation. Les tuiles réelles, les appareils physiques et les sessions Auth hébergées multi-appareils restent à valider. Les formulaires complets Organizer n’ont pas été soumis via navigateur.
- Validation opérationnelle et production en NO GO. Pas de changement de Looga Client, ORG01 à ORG06, CV10, DF07, GeniusPay ou reversements. Les tests CAT ne valent pas recette de ces autres périmètres. REP01 à REP16 restent ouverts, ainsi que REP17 (anciennes Edge Functions), REP18 (deux tests historiques wallet-isolation.cjs) et REP19 (invitations Principal).

## Repli

Revenir par PR sur develop aux versions des fichiers applicatifs de eb46286 en conservant tout changement ultérieur indépendant. Pour isoler les préférences en cas d’incident, révoquer transactionnellement SELECT, INSERT et UPDATE sur public.catalog_preferences pour authenticated, conserver la table et les politiques, puis vérifier le refus. Rétablir uniquement ces trois droits après correction et reprise du contrôle d’isolation. Ne supprimer aucune donnée. Le retour au client précédent ne requiert aucune destruction SQL. Les synchronisations en attente doivent rester sur l’appareil jusqu’à reprise.

## Complément après intégration

Le commit 78f467c de develop a produit trois Previews READY (Webapp, Organizer, Back Office). Les cinq contrôles TypeScript distants ont réussi. Organizer login recipe retrouve REP18. La recette temporelle a révélé que le banc de test en mémoire ne chargeait pas le référentiel partagé. Le correctif de tests utilise le véritable module et ajoute les cas canoniques, historiques et invalides. Les 38 tests du groupe Organizer passent localement après correction. Aucun changement du code applicatif dans ce complément.
