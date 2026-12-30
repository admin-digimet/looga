# UX10 · Migration de la Webapp

PR [19](https://github.com/admin-digimet/looga/pull/19), feature/looga-experience-143 vers develop2. Départ dfa18ae74a75600755d6984efb4de2d6aa60c5f4. Matrice initiale ae951bfe227b566db169643833729e0d1d63fbdf. Contrôle complémentaire de W01 et W17 après correction sur 0d5c182df5c3485c34be26ee2ac0a9695bb6f8bc. Les commits suivants contiennent les contrôles et documents. Le SHA de publication et la recette distante sont consignés hors dépôt après le push.

## Décision

NO GO pour la fusion. Les preuves locales portent sur le rendu et les comportements explicitement testés. Les prérequis éditoriaux, les contrôles de confidentialité distants, les appareils physiques et l’accessibilité complète restent ouverts. Aucun accord financier.

Le périmètre comporte 26 routes page Next, 30 parcours de référence et 4 vues complémentaires. Voir UX10_ROUTES et UX10_TESTS. Le registre passe de 101 à 103 décisions sur 143 classées conformes ou vérifiées, dont 46 conformes existantes et 57 implémentées vérifiées. Restent 28 à vérifier, 11 partielles et une bloquée. Les 101 historiques ne sont pas 101 nouveaux tests unitaires. Le serveur de données simulé ne certifie pas le filtrage distant.

## Les 42 décisions ouvertes au départ

| ID | Décision | Avant | Après | Preuve ou contrôle restant |
| --- | --- | --- | --- | --- |
| UX01.04 | Profondeur | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Comparer bordures, ombres, plans et contraste des cartes, menus, panneaux et modales en thèmes clair et sombre. Aucun contenu sous une couche inactive. |
| UX01.05 | Animations | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Tester ouverture, fermeture et interruption de transition. Avec réduction des animations, aucune attente de fin d’animation pour accéder au contenu. |
| UX01.07 | Iconographie | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Contrôler cohérence Lucide, alignement, noms des boutons et masquage des icônes décoratives. Préserver les logos. |
| UX01.10 | Accessibilité adaptative | PARTIEL | PARTIEL | Vérifier les primitives communes avec clavier, texte agrandi, contraste et mouvement réduit. Tester au moins une instance par variante et les composants spécifiques. |
| UX02.08 | Indicateur animé de la destination active. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Vérifier aria-current unique à la navigation directe, au retour et sur les routes enfants pertinentes. Indicateur visible sans animation et sans couleur seule. |
| UX02.10 | Avatar utilisateur avec menu contextuel. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Tester l’avatar avec et sans photo, nom long, liens, fermeture extérieure et par Échap, restitution du focus et session expirée. |
| UX02.11 | Accès à la connexion immédiatement identifiable. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Lien Connexion desktop et accès invité vérifiés, variantes mobiles à compléter |
| UX02.12 | Pied de page simplifié et hiérarchisé. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Parcourir les liens et accordéons des pieds, vérifier destinations réelles, lecture, focus et dernier lien non recouvert. |
| UX02.13 | Retour arrière conservant la position de défilement. | PARTIEL | PARTIEL | Rejouer retour depuis la 27e carte avec tri, recherche, proximité autorisée puis révoquée, carte et changement de largeur. Mesurer la visibilité de la carte. Documenter les appareils réels manquants. |
| UX03.04 | Bannière éditoriale de remplacement si disponible. | BLOQUÉ | BLOQUÉ | Sélecteur testé, contrat éditorial absent |
| UX03.09 | Cartes catégories photographiques immersives. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Quatre destinations distinctes testées, replis visuels à compléter |
| UX03.11 | Événements populaires selon les données disponibles. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Distinguer popularité mesurée et contenu éditorial. Vérifier ordre réel et absence de section sans signal disponible. |
| UX03.12 | Section « Ce week-end ». | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Bornes ven/dim/lun testées, recoupement multijour à compléter |
| UX03.13 | Section « Près de toi » avec consentement. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Aucune permission au chargement. Tester acceptation, refus, révocation et alternative ville sans fuite de coordonnées. |
| UX03.14 | Section événements gratuits. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Vérifier gratuité explicite, prix inconnu, offre mixte et vente fermée. Zéro absent ne signifie pas gratuit. |
| UX03.18 | Chargement progressif des contenus secondaires. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Retarder les réponses secondaires, puis les faire échouer. Les actions essentielles restent utilisables, sans saut majeur ni répétition de cartes. |
| UX04.12 | Affichage « À partir de » lorsque pertinent. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Comparer tarif unique, fourchette réelle, plusieurs catégories au même tarif, gratuit, mixte et prix absent. Utiliser le formateur partagé. |
| UX04.15 | Animation légère au survol. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Tester pointeur, focus et tactile. Aucune dépendance au survol, mouvement réduit respecté et action favori indépendante. |
| UX05.05 | Sélection de plusieurs catégories. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ ET VÉRIFIÉ | Deux catégories, retrait, restauration après rechargement et 18 liens distincts sur données simulées |
| UX05.06 | Sélection de plusieurs villes. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ ET VÉRIFIÉ | Abidjan et Assinie, compteur, retrait successif et maintien de q |
| UX05.07 | Calendrier avec période personnalisable. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Tester bornes inclusives, même jour, période inversée, date absente, URL rechargée et annulation du brouillon. |
| UX05.18 | Carte interactive inspirée de l'expérience Trybe. | PARTIEL | PARTIEL | Vérifier les tuiles publiques en Preview si accessibles, regroupement de points voisins et identiques, zoom, focus, aperçu, liste de secours, absence de lieu confidentiel. |
| UX06.08 | Organisateur identifié avec statut de vérification réel. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Comparer organisateur vérifié, non vérifié et statut absent. Ne jamais déduire un badge depuis le nom ou le logo. |
| UX06.10 | Description avec développement progressif. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Vérifier texte court, long et vide, Lire plus / Réduire au clavier, retours à la ligne et contenu non interprété comme HTML exécutable. |
| UX06.11 | Dates multiples organisées chronologiquement. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Tester dates non triées, occurrences passées et futures, plage multijour et absence de date. Aucun décalage de jour. |
| UX06.13 | Artistes et intervenants en cartes immersives. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Un artiste sans photo testé, séries longues à compléter |
| UX06.14 | Galerie horizontale avec agrandissement. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Ouverture clavier, flèche, Échap et retour du focus testés, média cassé à compléter |
| UX06.15 | Localisation avec carte interactive. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Tester une adresse publique avec coordonnées valides, sans coordonnées, erreur de tuiles et lieu secret. Ne jamais fabriquer de position. |
| UX06.17 | Accès à l'itinéraire uniquement si autorisé. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | N’afficher l’itinéraire que pour les lieux publics autorisés. Vérifier le lien sans transmettre de position personnelle. |
| UX06.23 | Conditions d'accès clairement accessibles. | PARTIEL | PARTIEL | Pas de champ public de conditions propre à la fiche |
| UX06.26 | Masquage des sections non renseignées. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Masquer à la fois titre, contenu, séparateur et ancre de navigation de chaque section sans donnée exploitable. |
| UX07.16 | Gestion des erreurs et reprise sécurisée. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Baisse de stock et reprise testées, pannes et double clic à compléter |
| UX07.19 | Gestion complète du focus clavier. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Boucle Tab et Maj+Tab vérifiée, restitution à contrôler sur tous les déclencheurs |
| UX08.05 | Respect des zones de sécurité mobiles. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Contrôler barres fixes, dialogue et QR en portrait et paysage avec zones protégées. Distinguer simulation et appareil physique. |
| UX08.06 | Cibles tactiles de 48 px minimum pour les actions principales. | IMPLÉMENTÉ À VÉRIFIER | IMPLÉMENTÉ À VÉRIFIER | Mesurer les rectangles interactifs des actions principales, notamment favoris, raccourcis, loupe, fermeture et quantités. Corriger les écarts au standard produit de 48 px. |
| UX08.07 | Navigation intégrale au clavier. | PARTIEL | PARTIEL | Parcourir chaque famille de pages sans souris, y compris carte, menus, filtres, galerie, profil et billet. Aucun piège clavier hors dialogue modal. |
| UX08.08 | Focus visible et jamais masqué. | PARTIEL | PARTIEL | Tester visibilité du focus au-dessus des barres et sous l’en-tête avec défilement, zoom, clavier ouvert et messages d’erreur. |
| UX08.09 | Compatibilité avec les lecteurs d'écran. | PARTIEL | PARTIEL | Lecteur réel non testé |
| UX08.10 | Contrastes adaptés aux différents thèmes. | PARTIEL | PARTIEL | Mesurer les paires réellement rendues, y compris focus, survol, erreurs et photos. Viser 4,5:1 pour texte normal et 3:1 pour grand texte et éléments graphiques essentiels, selon critères applicables. |
| UX08.15 | Adaptation aux connexions lentes. | PARTIEL | PARTIEL | Simuler latence, coupure et reprise, échec image, chargement retardé et absence de double action. Documenter séparément le réseau mobile réel. |
| UX08.16 | Compatibilité avec les principaux navigateurs. | PARTIEL | PARTIEL | Moteurs locaux, appareils réels manquants |
| UX08.17 | Objectif de conformité WCAG 2.2 AA. | PARTIEL | PARTIEL | Grille de couverture sans certification |

## Rapprochement UX09

19 vérifications historiques, CV07 à vérifier physiquement et CV18 partielle. Les familles indiquent les liens fonctionnels sans modifier le compte rendu daté.

| CV | Surface | Contrôle UX09 | Statut historique | Famille UX |
| --- | --- | --- | --- | --- |
| CV01 | /, /search | Une surface dès lg, deux contrôles nommés | vérifié | UX02 |
| CV02 | /, /search | Rechercher un événement… et nom permanent | vérifié | UX02 |
| CV03 | /search | Valeur vide distincte, nom et décompte | vérifié | UX05 |
| CV04 | / | Grille à deux rangées, mêmes champs | vérifié | UX02 |
| CV05 | /, /events/[id] | Accès haut conditionné aux onglets | vérifié | UX02 |
| CV06 | /, /profile | Menu compte, entrée bureau et pied existant | vérifié | UX02 |
| CV07 | / | Deux seuils de défilement et maintien du champ | implémenté à vérifier | UX08 |
| CV08 | Pages publiques | Grille, logo ajusté, cibles de 48 px | vérifié | UX02 |
| CV09 | / | Fond dérivé, affiche entière et repli stable | vérifié | UX03 |
| CV10 | /search | Barre commune, remise à zéro unique, ancre par entrée d’historique | vérifié | UX05 |
| CV11 | /search | Grille projetée 44 px, zoom, liste, exclusion des lieux secrets | vérifié | UX05 |
| CV12 | /search | Formateur commun cardDate et textContent | vérifié | UX04 |
| CV13 | /events/[id] | Taille relative, hauteur de ligne et mots sécables | vérifié | UX06 |
| CV14 | Fiche et modale | Présentation selon tarif et sélection, conservation du calcul | vérifié | UX07 |
| CV15 | /auth/login | Lien vers /contact hors soumission | vérifié | UX02 |
| CV16 | /contact | useId, erreurs liées, focus et annonces | vérifié | UX08 |
| CV17 | /cgu, /confidentialite | Détection à l’échelle du document | vérifié | UX01 |
| CV18 | Aide, sécurité, fiche et informations | Messages opérationnels corrigés et revue éditoriale séparée | partiel | UX07 |
| CV19 | /payment/error | Résolution par navigation, repli protégé, état explicite sans requête | vérifié | UX07 |
| CV20 | /search | Messages selon les critères et retrait individuel | vérifié | UX05 |
| CV21 | /organisateur | Préparation de publication, métadonnées et étapes | vérifié | UX06 |
