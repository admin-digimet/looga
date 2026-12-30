# UX10 · Recette reproductible

## Préparation

Depuis looga-webapp, Node 24.22.3, npm et dépendances des verrous du dépôt, Python 3 avec Playwright, Chromium système dans /usr/bin/chromium. Utiliser une copie sans configuration distante, port 3146 libre. Le préchargement Node simule la lecture serveur. Les scénarios interceptent les transports avant la navigation. Les dates des scénarios week-end sont ancrées en Africa/Abidjan. Les autres fixtures sont relatives au jour d’exécution.

```bash
bash tests/ux09.sh
NEXT_PUBLIC_SUPABASE_URL=http://127.0.0.1:3146 NEXT_PUBLIC_API_URL=http://127.0.0.1:3146 npm run build
NODE_OPTIONS="--require=$PWD/tests/ux09-ssr.cjs" npm run start -- -H 127.0.0.1 -p 3146
```

Dans un autre terminal, même dossier, définir DOSSIER vers le répertoire de preuves. Pour une reprise ciblée, passer les identifiants W au lanceur. Installer les moteurs Playwright et leurs bibliothèques locales pour les passages supplémentaires.

```bash
set -euo pipefail
export UX_CAPTURES="$DOSSIER/apres"
bash tests/ux10.sh
for suite in ux143-browser ux09-browser ux09-feature ux09-variants; do
  UX_CAPTURES="$(mktemp -d)" python3 -Bu tests/$suite.py
done
for engine in firefox webkit; do
  ENGINE=$engine UX_CAPTURES="$DOSSIER/$engine" python3 -Bu tests/ux10-browser.py W01 W02 W03 W04 W08 W09 W16 W17 W19 W22
done
cd ..
python3 -B looga-webapp/tests/ux10-register.py --captures "$DOSSIER"
```

Le validateur rapproche les pages source, le manifeste Next quand présent, les vues, les résultats et les identifiants. Il rejette une ligne absente, dupliquée ou sans preuve. Les trois essais négatifs ne mesurent aucune fonctionnalité.

## Résultats locaux

- Historique avant et après, bash tests/ux09.sh, 106 + 10 tests réussis. La suite ux143 couvre notamment 18 puis 27 liens uniques, carte, refus et révocation, favori, secret, expiration et double action. Les familles historiques ne correspondent pas individuellement aux 101 lignes héritées.
- UX10 Node, 11 tests réussis de priorité, publication, bornes et liens, dont continuité interne après authentification. Aucune bannière réelle connectée.
- UX10 guest, 11 redirections et favoris publics, sans requête privée observée vers billets ou profils. Le contrôle ne mesure pas chaque image transitoire.
- UX10 filters, deux villes avec compteur et conservation de la requête, deux catégories avec suppression puis rechargement. Le jeu simulé renvoie une page de 18 éléments et ne vérifie pas le filtrage SQL.
- UX10 focus, ouverture clavier de la réservation, titre ciblé, fermeture Échap et bouton, quantité restaurée et retour au déclencheur. Menu sur nom long, destinations, Échap, clic extérieur. La première recette a reproduit une sortie de Tab du dialogue. Boucle corrigée puis testée dans les deux sens.
- UX10 journeys, recherche active et compacité, quatre destinations, week-end vendredi 6, dimanche 2 encore à venir et lundi 6 pour la semaine suivante, galerie et artiste, deux billets gratuits repris puis stock insuffisant sans paiement. Édition de profil annulée puis simulée, préférence basculée, déconnexion annulée, QR spécimen carré portrait et paysage, succession A puis B, rechargement, retour, 403 et expiration. Le test initial attendait six événements même le dimanche malgré quatre expirations. La modale QR rend un SVG, le détail un canvas. Les sélecteurs de test ont été corrigés sans changer les QR.
- Trois npm run build réussis avant et après dans looga-webapp, looga-dashboard et back-office. TypeScript sans émission réussi sur Webapp, looga-client et looga-scan. Aucun changement applicatif hors Webapp.
- ESLint sur la référence isolée, 88 erreurs et 45 avertissements. Lors de la première compilation de recette, 85 erreurs et 46 avertissements. Aucune hausse d’erreurs par fichier et règle. Un nouvel avertissement no-img-element sur EditorialSpotlight. Trois erreurs require du premier essai UX10 ont été éliminées en passant le test en module ES.

Les séries de tests complémentaires ont aussi été lancées séparément pendant la mise au point du lanceur. Les fichiers JSON enregistrent moteur, route, identité simulée, taille, couleurs calculées, largeur du titre, police et débordement. Défilement horizontal global toléré jusqu’à 1 px. Les captures sont des fenêtres de 900 px de haut, sans page privée réelle. Les captures avant servent à la comparaison, sans test de conformité. Les valeurs de contraste du corps ne certifient pas les superpositions.

## Grille WCAG 2.2 A et AA

Chaque numéro conserve le niveau de preuve de sa ligne. « Partiel » indique une observation sur un échantillon et non la conformité du critère. La grille ne remplace pas un audit.

| Critères | Méthode et preuve | Limite |
|---|---|---|
| 1.1.1, 1.3.1, 1.3.2, 1.3.3 | Inspection des libellés, h1, contrôles et icônes, guest et journeys | Partiel, vérifier les alternatives et l’ordre avec lecteur |
| 1.2.1, 1.2.2, 1.2.3, 1.2.4, 1.2.5, 1.4.2 | Aucun média temporel dans le jeu de référence | Non exercé, vérifier tout futur contenu éditorial |
| 1.3.4, 1.4.4, 1.4.10 | Matrice et rotation du QR | Partiel, zoom natif et toutes orientations manquants |
| 1.3.5, 1.4.1, 1.4.5, 1.4.12 | Formulaires et affiches | Non vérifiés systématiquement, espacement personnalisé à faire |
| 1.4.3, 1.4.11 | Valeurs calculées dans les JSON, inspection du focus | Partiel, photos, survol et contours à mesurer |
| 1.4.13, 2.1.1, 2.1.2, 2.4.3, 2.4.7, 2.4.11 | focus et journeys, Tab, Maj+Tab et Échap | Sortie du dialogue corrigée, obstacles fixes à revoir sur appareil |
| 2.1.4, 2.2.1, 2.2.2, 2.3.1 | Expiration simulée et mouvement réduit | Délais et flashes non audités |
| 2.4.1, 2.4.2, 2.4.4, 2.4.5, 2.4.6 | Contrôles des destinations et titres | Partiel, évitement et titres de documents à contrôler |
| 2.5.1, 2.5.2, 2.5.3, 2.5.4, 2.5.7, 2.5.8 | Clics, contrôles nommés et accès clavier à la galerie | Partiel, gestes, mouvement et tailles réelles à auditer |
| 3.1.1, 3.1.2 | Environnement fr-FR | Langue des passages non auditée |
| 3.2.1, 3.2.2, 3.2.3, 3.2.4, 3.2.6 | Contrôles de navigation, destination et assistance | Partiel, cohérence de chaque variante à contrôler |
| 3.3.1, 3.3.2, 3.3.3, 3.3.4, 3.3.7, 3.3.8 | Formulaire contact, annulation et validation du profil, reprise | Partiel, pas d’opération financière ni authentification distante |
| 4.1.2, 4.1.3 | États aria-pressed, aria-checked et alertes | Partiel, annonces vocales non entendues |

## Relecture visuelle et correction

Les captures de lecture, aide et identification montrent la suppression des anciens fonds sombres. La fiche billet W17 avait hérité d’un texte sombre sur le dégradé. Un aplat violet derrière le titre blanc corrige le contraste indépendamment du visuel. Le contrôle W17 vérifie désormais les deux couleurs calculées. La taille de la bannière éditoriale a aussi été spécifiée avec Image. La seconde compilation isolée utilise le port local 3147, avec substitution du port de boucle dans la copie des tests et du préchargement. Les quatre mesures de ux10-contrast.py sont de 5,27 pour les boutons Connexion et Inscription, 15,33 pour le corps de page Aide et Explorer. Ces valeurs concernent uniquement ces paires.

## Résultats consolidés

Les quatre suites historiques ux143-browser, ux09-browser, ux09-feature et ux09-variants ont chacune terminé avec code 0, sur la compilation ae951bf. Les 116 tests Node historiques et les 11 nouveaux sont passés de nouveau sur 0d5c182. Les 34 vues Chromium ont chacune passé 24 configurations sur ae951bf, soit 720 sur les 30 vues de référence et 96 sur les quatre vues complémentaires. W17 a montré les limites de ce premier contrôle géométrique, d’où la vérification de contraste ajoutée après examen des images. La matrice distingue les moteurs dans Moteurs.md, livré avec les captures.

Après passage à Image, le lint final recense 85 erreurs et 45 avertissements. Aucune augmentation du nombre de messages par fichier, niveau et règle par rapport au point de départ. Le détail comparatif figure dans ESLint.tsv.

La recompilation Webapp de 0d5c182 a réussi. Le rejeu ciblé Chromium W01 et W17 sur cette version a validé les 48 configurations, dont le titre blanc sur fond #351850 pour W17. Le total reste 816 configurations uniques. Les chiffres Firefox et WebKit sont séparés dans le dossier de clôture, à côté des JSON des séries.

## Complément WebKit et rendu des contenus

Avec texte à 200 %, WebKit réservait la largeur intrinsèque de la plus longue option du sélecteur de ville, jusqu’à 95 px de débordement à 320 px. Après isolement du champ, Explorer conservait 67 px de débordement liés au tri. Les deux contrôles disposent maintenant d’un conteneur borné avec focus extérieur, et le libellé du tri peut revenir à la ligne. Aucun masquage horizontal global. Les 24 configurations d’Explorer ont été rejouées avec ces règles sur les trois moteurs. Le préchargement initial sur la page d’identification attend la fin des requêtes pour éviter d’interrompre les préchargements Next sur WebKit. Le délai de capture est passé à 60 s après un dépassement à 12 s sur W11. Aucune exception navigateur n’est ignorée.

Sur le code 60300fa, npm run build Webapp et python3 -Bu tests/ux10-content.py réussis. Le contrôle utilise une copie isolée sur 3148 avec substitution du port local dans les fixtures et le préchargement. Il couvre six affichages de prix, le badge avec trois réponses simulées, le développement au clavier des descriptions, les retours à la ligne et le balisage non interprété, le tri des consultations et la disparition du groupe sans signal. Aucun classement réel ni aucune autorité de vérification n’est déduit de ces fixtures.

Les matrices cumulées regroupent les exécutions locales et reprises ciblées. Le port 3146 a servi à valider le correctif de ville et le rendu général. Le port 3147 a servi au rejeu d’Explorer après le correctif du tri. Le port 3148 a servi au test du formateur mutualisé et du contenu. Les résultats précédents ne sont pas présentés comme une recette intégrale exécutée sur le commit documentaire de publication.

Le rejeu de W11 sous WebKit a terminé ses 24 mesures. Sous Firefox, un premier chargement de W05 a été interrompu pendant l’amorçage. Le fichier JavaScript a répondu HTTP 200 et la reprise avec attente réseau a passé les 24 contrôles. Les séries complémentaires sont reproductibles en retirant les identifiants après tests/ux10-browser.py dans la boucle des moteurs. Voir les résultats par écran dans l’archive de clôture.
