# Catalogue · 81 contrôles

I = inspection du code, U = tests unitaires ou simulation avec adaptateur, S = SQL synthétique sur Test ou métadonnées, W = Webapp locale Chromium, M = composant isolé avec réponse rejouée, P = Photon HTTP. Les contrôles par couche ne certifient pas un parcours hébergé complet.

| Référence | Fonctionnalité | État initial | Action réalisée | Tests | Statut final |
|---|---|---|---|---|---|
| CAT01.01 | Référentiel unique des quatre catégories | Existant | Groupes partagés | U | Conforme |
| CAT01.02 | Remplacement des 23 anciennes catégories du sélecteur Organizer | Existant | Sélecteur EventForm conservé | I | Conforme |
| CAT01.03 | Correspondance des anciennes catégories avec les nouvelles | Partiel ou non testé | Couverture exhaustive des 23 clés | U | Développé |
| CAT01.04 | Catégories lors de la création d'un événement | Partiel ou non testé | Garde serveur validateEvent | S | Développé |
| CAT01.05 | Catégories lors de la modification d'un événement | Partiel ou non testé | Contrôle route PATCH | S | Développé |
| CAT01.06 | Cohérence des données Supabase | Existant | Contraintes communes contrôlées | S | Conforme |
| CAT01.07 | Filtres par catégorie sur la Webapp | Partiel ou non testé | Extension des liens directs aux familles | W | Développé |
| CAT01.08 | Affichage sur les cartes événementielles | Existant | Libellé commun sur les cartes | W | Conforme |
| CAT01.09 | Recherche par catégorie | Partiel ou non testé | Recherche des libellés sans accents | U | Développé |
| CAT01.10 | Compatibilité avec les événements historiques | Existant | Conservation des clés historiques | U | Conforme |
| CAT01.11 | Harmonisation des libellés, couleurs et icônes | Existant | Photos et styles conservés | I | Conforme |
| CAT01.12 | Tests fonctionnels essentiels | Partiel ou non testé | Tests ajoutés au paquet partagé | U | Développé |
| CAT02.01 | Référentiel des trois villes | Existant | Trois valeurs canoniques | U | Conforme |
| CAT02.02 | Champ ville structuré dans Supabase | Existant | Colonne existante conservée | S | Conforme |
| CAT02.03 | Sélecteur de ville dans Organizer | Existant | EventForm et choix historique | I | Conforme |
| CAT02.04 | Indicateur visuel de liste déroulante | Existant | Chevron SVG existant | I | Conforme |
| CAT02.05 | Enregistrement à la création | Existant | Écriture synthétique Abidjan | S | Conforme |
| CAT02.06 | Modification de la ville | Existant | Modification Assinie puis Grand-Bassam | S | Conforme |
| CAT02.07 | Filtre par ville sur la Webapp | Partiel ou non testé | Filtre structuré par défaut, historique client et référentiel mobile | W | Développé |
| CAT02.08 | Combinaison des filtres ville et catégorie | Existant | Intersection famille et ville | W | Conforme |
| CAT02.09 | Affichage de la ville sur les événements | Partiel ou non testé | Ajout de la ville absente des cartes | W | Développé |
| CAT02.10 | Cohérence entre ville et lieu | Existant | Évite la répétition du nom de ville | W | Conforme |
| CAT02.11 | Compatibilité avec les lieux secrets | Existant | Lieu masqué et ville publique | S | Conforme |
| CAT02.12 | Tests de persistance et de filtrage | Partiel ou non testé | Ajout de scénarios SQL et JS | S | Développé |
| CAT05.01 | Ajout d'un événement aux favoris | Existant | Bascule locale | W | Conforme |
| CAT05.02 | Retrait d'un événement des favoris | Existant | Retrait confirmé dans la vue | W | Conforme |
| CAT05.03 | Indicateur visuel de favori | Existant | Cœur et aria-pressed | W | Conforme |
| CAT05.04 | Page Mes favoris | Existant | Consultation publique des favoris locaux | W | Conforme |
| CAT05.05 | Stockage local pour les visiteurs non connectés | Partiel ou non testé | Stockage visiteur et repli sans Web Locks | W | Développé |
| CAT05.06 | Persistance dans Supabase | Partiel ou non testé | Synchronisation active par défaut | S | Développé |
| CAT05.07 | Association au compte utilisateur | Existant | Session et clé du compte | U | Conforme |
| CAT05.08 | Synchronisation après connexion | Partiel ou non testé | Relecture à la connexion | U | Développé |
| CAT05.09 | Fusion des favoris locaux et distants | Partiel ou non testé | Import explicite protégé et reprise après erreur | U | Développé |
| CAT05.10 | Prévention des doublons | Existant | Index unique et file idempotente | S | Conforme |
| CAT05.11 | Synchronisation entre appareils | Existant | Deux clients avec serveur simulé | U | Conforme |
| CAT05.12 | Persistance après déconnexion et reconnexion | Existant | Changement de compte et reconnexion | U | Conforme |
| CAT05.13 | Gestion des événements terminés | Existant | Historique sans achat | I | Conforme |
| CAT05.14 | Gestion des événements supprimés ou annulés | Existant | Indisponibilité sans réservation | I | Conforme |
| CAT05.15 | Isolation entre utilisateurs | Existant | Garde de session et RLS | S | Conforme |
| CAT05.16 | Exploitation dans les recommandations | Partiel ou non testé | Consentement et portée du visiteur | U | Développé |
| CAT05.17 | Gestion des erreurs réseau | Existant | File conservée sur erreur | U | Conforme |
| CAT05.18 | Compatibilité future avec Looga Client | Existant | Adaptateur partagé sans modifier Client | I | Conforme |
| CAT05.19 | Tests fonctionnels et de sécurité essentiels | Partiel ou non testé | Test de synchronisation ajouté | U | Développé |
| CAT04.01 | Identification des centres d'intérêt | Existant | Profil normalisé | U | Conforme |
| CAT04.02 | Sélection des catégories préférées | Partiel ou non testé | Choix depuis l’accueil | W | Développé |
| CAT04.03 | Sélection de la ville préférée | Partiel ou non testé | Choix multiple explicite | I | Développé |
| CAT04.04 | Enregistrement des préférences dans Supabase | Partiel ou non testé | Table privée et règles par propriétaire | S | Développé |
| CAT04.05 | Modification des préférences | Partiel ou non testé | Enregistrement distant et réinitialisation | S | Développé |
| CAT04.06 | Exploitation des favoris | Partiel ou non testé | Affinité locale facultative en plus du compte | U | Développé |
| CAT04.07 | Exploitation des catégories consultées | Non collecté | Aucun suivi de navigation | I | Reporté |
| CAT04.08 | Exploitation de l'historique des réservations | Existant | Billets valides ou utilisés avec accord | U | Conforme |
| CAT04.09 | Calcul de pertinence des événements | Partiel ou non testé | Coefficients centralisés réellement utilisés | U | Développé |
| CAT04.10 | Classement personnalisé | Existant | Tri déterministe | U | Conforme |
| CAT04.11 | Section « Pour vous » | Partiel ou non testé | Titre, réglages et état vide | W | Développé |
| CAT04.12 | Recommandations pour les nouveaux utilisateurs | Existant | Découverte sans historique | U | Conforme |
| CAT04.13 | Recommandations pour les visiteurs non connectés | Partiel ou non testé | Préférences locales distinctes | W | Développé |
| CAT04.14 | Suggestions d'événements similaires | Partiel ou non testé | Même famille et organisateur non suspendu | I | Développé |
| CAT04.15 | Diversification des recommandations | Existant | Répartition 7/2/1 sur dix | U | Conforme |
| CAT04.16 | Exclusion des événements terminés | Partiel ou non testé | Contrôle temporel et stock disponible | U | Développé |
| CAT04.17 | Actualisation des recommandations | Partiel ou non testé | Relecture lors des modifications | W | Développé |
| CAT04.18 | Confidentialité et respect des préférences | Partiel ou non testé | RLS et consentement distinct | S | Développé |
| CAT04.19 | Tests de pertinence | Existant | Classement et diversité vérifiés | U | Conforme |
| CAT04.20 | Tests fonctionnels essentiels | Partiel ou non testé | Parcours visiteurs sur deux largeurs | W | Développé |
| CAT03.01 | Autorisation de géolocalisation | Existant | Action explicite dans la recherche | W | Conforme |
| CAT03.02 | Récupération de la position du visiteur | Existant | Position temporaire en mémoire | W | Conforme |
| CAT03.03 | Gestion du refus de géolocalisation | Existant | Message de repli | W | Conforme |
| CAT03.04 | Sélection manuelle d'une ville | Existant | Choix depuis le filtre | W | Conforme |
| CAT03.05 | Coordonnées GPS des événements | Existant | Validation des coordonnées | U | Conforme |
| CAT03.06 | Recherche d'adresses via Photon | Existant | Recherche explicite bornée à la ville, suggestions sur demande | P | Conforme |
| CAT03.07 | Sélection du lieu sur une carte | Existant | Sélection sur Leaflet | M | Conforme |
| CAT03.08 | Repère cartographique déplaçable | Existant | Déplacement et confirmation | M | Conforme |
| CAT03.09 | Enregistrement des coordonnées | Existant | Persistance SQL et rappel du composant | S | Conforme |
| CAT03.10 | Calcul de la distance visiteur–événement | Existant | Haversine | U | Conforme |
| CAT03.11 | Classement par proximité | Existant | Tri stable | U | Conforme |
| CAT03.12 | Filtrage par rayon | Existant | 5, 10, 25 ou 50 km | U | Conforme |
| CAT03.13 | Affichage de la distance | Partiel ou non testé | Mention à vol d’oiseau | W | Développé |
| CAT03.14 | Section « À proximité de vous » | Partiel ou non testé | Titre dans la recherche et carte au-dessus de la grille | W | Développé |
| CAT03.15 | Exclusion des événements à lieu secret | Partiel ou non testé | Relecture sans cache et exclusion en base et côté client | S | Développé |
| CAT03.16 | Gestion des événements sans coordonnées | Existant | Hors classement uniquement | U | Conforme |
| CAT03.17 | Gestion de l'indisponibilité cartographique | Existant | Liste disponible sans tuiles | W | Conforme |
| CAT03.18 | Tests sur ordinateur et mobile | Partiel ou non testé | Recette adaptative Chromium | W | Développé |
