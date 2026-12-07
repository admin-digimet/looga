# Looga — Registre des optimisations reportées
Date : 2026-12-07. Stratégie validée : terminer fonctionnellement Webapp et Organizer, recette transversale, puis optimisation avant lancement. Référence de clôture fonctionnelle I01.10.04 : 67b9f0714ec5262c96848bdad58ad411143a60a2. Les seuils actuels restent inchangés. Aucun défaut fonctionnel ou de sécurité ne devient acceptable sous cette réserve.

| ID | Périmètre | Réserve / preuve | Critère de reprise |
| --- | --- | --- | --- |
| OPT-01 | Organizer — LCP mobile | CI Events 47786914913, job 146519287740 : dashboard 2693 ms, événements 2676 ms, compte 2267 ms, paramètres 2271 ms; seuil 2500 ms. | 4/4 pages conformes, mesures répétées et protections conservées. |
| OPT-02 | Wallet — LCP mobile | CI 47786914912, job 146519288186 : synthèse 2423, transactions 2878, reversements 2430, comptes 2738, documents 2740 ms. | 5/5 onglets conformes au seuil 2500 ms et autres limites existantes; aucune régression financière. |
| OPT-03 | CSS initial / inlineCss | Laboratoire 146519287307 : LCP moyen Organizer 2616 → 2370 ms; Wallet 2752 → 2643 ms. CSS externes 4 → 0; HTML moyen 9,7 → 58,8 Ko, total 281,3 → 304 Ko (+8,1%). 7/198 échecs Chromium, actualisation lente; 36 captures, aucun défaut axe détecté, comparaison finale styles/géométrie non exécutée. | Comparer les versions production isolées, diagnostiquer les 7 échecs, terminer comparaison visuelle et tester les visites répétées; tous seuils et protections. Ne pas activer inlineCss avant preuve et validation. |
| OPT-04 | Rendu initial et ressources | CSS commun ~111 Ko décompressés/19,3 Ko transférés, potentiel blocage ~457–461 ms au commit 678a891; optimisations JS/CSS et rendu à étudier après MVP. | Mesures reproductibles, réduction des ressources critiques sans changement visuel ou fonctionnel. |
| OPT-05 | Webapp et Organizer — recette finale performance | Audit de performance global et mobile réel, latence réelle des API, navigation cache chaud/froid non couvert par les mesures précédentes. | Inventaire par parcours après MVP, budgets et seuils existants vérifiés; aucune prétention de défaut spécifique Webapp sans mesure. |

Acquis figés : polices locales (8 graisses, 3 préchargements), proxy strict GET/HEAD, cache versionné, aucun transfert redondant observé. Ne pas rouvrir sans preuve de régression. CSS externes restent le défaut. Recettes fonctionnelles, accessibilité, responsive, sécurité, compilations restent obligatoires à chaque lot; garder les recettes Lighthouse ordinaires et leurs résultats, sans relance systématique du laboratoire expérimental. Références : https://github.com/admin-digimet/looga/actions/runs/47786914913 et https://github.com/admin-digimet/looga/actions/runs/47786914912. Reprise après finalisation des deux sites, avant lancement officiel.

## Actualisation des mesures — I01.10.05, 7 décembre 2026
Référence de mesure : 2aef2362ebf94fa2d5399eda250010d7c77ebc90. Recette Events Lighthouse [47803455724 / 146575168029](https://github.com/admin-digimet/looga/actions/runs/47803455724/job/146575168029), recette Wallet Performance [47803455779 / 146575167980](https://github.com/admin-digimet/looga/actions/runs/47803455779/job/146575167980). Médianes de trois mesures mobiles par page/onglet, seuil inchangé de 2500 ms.

| Réserve | Page / onglet | LCP mobile (ms, arrondi) | Performance / accessibilité |
| --- | --- | ---: | --- |
| OPT-01 | Tableau de bord | 2868 | 95 / 100 |
| OPT-01 | Événements | 2872 | 95 / 100 |
| OPT-01 | Mon compte | 2265 | 98 / 100 |
| OPT-01 | Paramètres | 2264 | 98 / 100 |
| OPT-02 | Synthèse | 2730 | 96 / 100 |
| OPT-02 | Transactions | 2435 | 97 / 100 |
| OPT-02 | Reversements | 2859 | 95 / 100 |
| OPT-02 | Comptes | 2737 | 95 / 100 |
| OPT-02 | Documents | 2729 | 96 / 100 |

Events : deux pages dépassent le LCP; CLS mobile 0, accessibilité et performance desktop 100, compilation secondaire réussie. Wallet : quatre onglets dépassent le LCP; accessibilité 100, performance desktop 100, CLS mobile maximal 0,000164, réduction des scripts de 8362 octets par rapport au baseline R23.18 avec transport des polices commun. Les deux échecs de recette sont des dépassements de seuil, pas des échecs de compilation. Variabilité inter-exécutions à conserver dans l'analyse future; aucune causalité attribuée au formulaire local isolé. OPT-03 reste reporté, expérimentation CSS A/B ignorée sur push. Aucun seuil, aucune police, aucune règle CSS, aucun runtime financier ou applicatif modifié dans cette mise à jour documentaire. La clôture de I01.10.05 reste conditionnée au résultat fonctionnel Events Browser (job 146575167515), indépendamment des réserves de performance.

## Actualisation des mesures — I01.10.06
Référence runtime 91f0048de360872320334956642d5ed31896c5b2. Correctifs de tests 4871343 et db796b3 sans modification du runtime. Events Lighthouse job 146583436304 : LCP mobile (ms) tableau de bord 2875, événements 2998, compte 2523, paramètres 2267. Wallet Performance job 146583435887 : synthèse 2666, transactions 2841, reversements 2421, comptes 2870, documents 2682. Accessibilité et performance desktop 100; réduction scripts Wallet 8362 octets préservée. Dépassements OPT-01 (3/4) et OPT-02 (4/5), sans causalité établie avec le formulaire isolé. Recettes fonctionnelles conformes, aucune optimisation supplémentaire ni modification des seuils.

## Actualisation des mesures — I01.10.07
Référence d9b0aaa2c43ce917f43c83bfb13f44fbd114d08f. Events Lighthouse job 146593205023 : LCP mobile (ms) tableau de bord 2678, événements 2668, compte 2511, paramètres 2262. Wallet Performance job 146593204501 : synthèse 2687, transactions 2833, reversements 2833, comptes 2865, documents 2679. Accessibilité et performance desktop 100, réduction scripts Wallet 8362 octets préservée. OPT-01 (3/4) et OPT-02 (5/5) dépassent le seuil 2500 ms; aucune causalité établie avec le formulaire isolé. Recettes fonctionnelles conformes, aucune optimisation ni seuil modifié.

## Actualisation des mesures — I01.10.08
Référence f2b84b5aa185a20244277b7586bbc87cff078048, Events Lighthouse job 146600469319 : LCP mobile (ms) tableau de bord 2887, événements 2711, compte 2559, paramètres 2270. OPT-01 : 3/4 au-dessus de 2500 ms; accessibilité 100, performance desktop 100, CLS mobile 0, TBT mobile 83–118 ms. Wallet non relancé sur ce commit; dernière mesure OPT-02 d9b0aaa conservée, aucun nouveau résultat imputé. Aucun seuil modifié ni optimisation engagée. Events Browser 198/198 et Register réussis.

## Actualisation des mesures — I01.10.10
Référence 342a18bad9ad05f087ee3528a922cf845bfd914a, Events Lighthouse job 146629439344 : LCP mobile (ms) tableau de bord 2707, événements 2684, compte 2531, paramètres 2531. OPT-01 : 4/4 au-dessus de 2500 ms; accessibilité 100, performance desktop 100, CLS mobile 0, TBT mobile 58–75 ms. Recette fonctionnelle Events Browser 198/198 et Register réussies. Wallet non relancé; OPT-02 inchangée. Aucune causalité établie avec la bienvenue isolée; aucune optimisation ni modification de seuil.
