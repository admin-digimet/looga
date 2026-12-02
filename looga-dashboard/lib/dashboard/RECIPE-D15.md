# D15 — Recette finale Organizer (prévisualisation uniquement)

Référence D14.1 : c9fbe0ae70b246baadc4e3c431d7085931e2dc3c. Trois statuts Vercel success constatés. Diff depuis d1148244895569bde4ec14cd2d34106d5a411e49 : 37 fichiers, uniquement périmètre dashboard isolé, package.json Organizer pour tests, et package.json Webapp pour contournement Webpack D08.1. Aucune route /, requête métier, migration ou configuration Supabase modifiée dans ce diff.

## Exécution automatisée
- npm run test:dashboard : 8 fichiers, 47 cas déclarés. Résultat à relever dans GitHub Actions ou localement.
- Vérification TypeScript stricte des modules purs, sans service externe.
- Le workflow ne reçoit aucun secret ni accès métier. Le contrôle d'isolation compare le contenu Git au point de départ D01.
- La validation Vercel ne prouve ni l'exécution des tests ni le rendu navigateur.

## Valeurs attendues (scénario actif, snapshot 02/12/2026 12h UTC)
| Période | Brut XOF | Net XOF | Billets payants | Remplissage |
|---|---:|---:|---:|---:|
| 7j | 2100000 | 1932000 | 420 | indisponible |
| 30j | 2700000 | 2484000 | 540 | 60 % |
| 90j | 3200000 | 2944000 | 640 | 55 % |
| Année | 3200000 | 2944000 | 640 | 55 % |
| Tout | 3200000 | 2944000 | 640 | 54 % |
Solde 1932000 et 3 prochains événements indépendants de la période. 30j : net précédent 460000. Prochain événement : 240/500, 48 %, net 1104000. Vérifier sommes des séries et absence de double commission ; prix de 5000 = payé 5000, frais organisateur 400, net 4600.

## Matrice navigateur — à exécuter (pas encore validée)
Accéder à /dashboard-preview sur un déploiement preview autorisé ; ne pas modifier le proxy existant. Utiliser une session de test si requise, sans consulter de données métier.
- 320, 390, 768, 1024, 1440 px : absence de débordement horizontal, cartes lisibles, colonnes et dialogues accessibles, zones tactiles, zoom 200 %. Vérifier ordre du focus clavier (ordre DOM peut différer de l'ordre mobile), retour de focus et Escape, lecteur d'écran et préférence reduced-motion.
- new : checklist 0/4, création simulée ; draft : 1/4, billetterie et informations, publication bloquée jusqu'à 3/4 ; published : tableau complet, aucune vente ; création depuis tableau complet ne revient pas à onboarding.
- active : toutes périodes, comparaison, métriques, graphique, liste accessible, trois prochains événements, alertes et activités filtrées, raccourcis, solde.
- imminent : J-1 et alerte scanner, raccourci équipe dédupliqué ; live : entrées prioritaires, événement commencé exclu des prochains ; payout : 850000 disponible, 1082000 bloqué, pas d'alerte de rejet ; unavailable : erreur, réessai, retour actif.
- Ouvrir/fermer toutes les interactions de démonstration ; aucune écriture, navigation réelle ni opération financière.
- Vérifier en production que /dashboard-preview retourne 404 et que la route / actuelle n'a pas changé. Ne pas déployer en production pour ce contrôle.
- Vérifier visuellement les seuils provisoires D11/D12 avant intégration serveur.

## Critères de sortie
Tests et compilations réussis, contrôles navigateur consignés sur les huit scénarios, anomalies bloquantes corrigées, validation utilisateur. Les seuils métier et le raccordement aux données réelles restent hors périmètre. La recette ne vaut pas autorisation de fusion ni de mise en production.

## D15.2 — Entrée directe du preview (autorisation utilisateur)
La route / redirige vers /dashboard-preview uniquement si VERCEL_ENV=preview et VERCEL_GIT_COMMIT_REF=feature/pro-event-studio. La redirection précède les requêtes métier de la page ; le layout et le proxy d'authentification existants restent inchangés. La page historique est conservée intégralement comme repli hors de cette condition. Aucune donnée réelle dans le nouveau tableau. La navigation latérale historique n'est pas rendue dans /dashboard-preview. Vérifier le lien du déploiement du commit exact, puis la redirection et les scénarios. Aucun changement Supabase ni fusion.

## D15.3 — Suppression de la page historique
Sur demande utilisateur, le code historique de la route / est retiré sur feature/pro-event-studio, sans repli. / redirige vers le nouveau tableau en preview de cette branche ou en développement local ; hors de ces environnements, / renvoie 404. Ne pas fusionner ou promouvoir cette version en production avant raccordement réel et validation d'une entrée de production. Le layout d'authentification et les autres pages sont inchangés. Les anciens déploiements Vercel immuables ne sont pas supprimés par ce commit.

## D17.06 — Intégration visuelle finale D16
Les six décisions C sont intégrées : navigation hybride commune, en-tête fintech, périodes segmentées, cockpit financier, charte éditoriale, densité adaptative. Tokens mobile : marges, cartes, espacements et arrondis de 16 px ; commandes d'au moins 44 px en hauteur. Navigation basse dans une rangée permanente hors du défilement du contenu (pas de recouvrement du contenu). Graphique à 220 px sur mobile, 260 px ailleurs. Colonnes 65/35 à partir de 1000 px de largeur de contenu disponible, après déduction de la navigation. Les panneaux de démonstration sont conservés et identifiés.
D18 : tester le menu Plus, les liens réels des rubriques et le bouton Event Studio avec un compte de test, sans enregistrer ni publier de données ; vérifier les commandes et dialogues d'Event Studio, le scroll, les zones sécurisées, les cinq périodes et le basculement brut/net, la commission effective, les deux états hors filtre, les huit scénarios, les pluriels et les valeurs indisponibles. Contrôler l'ordre de tabulation mobile (ordre visuel et DOM peuvent différer), zoom et contrastes. Les compilations ne remplacent pas la recette navigateur. Les autres rubriques existantes utilisent leurs propres données et l'authentification existante ; seules les données du dashboard preview sont fictives. Ne pas promouvoir cette branche en production.
