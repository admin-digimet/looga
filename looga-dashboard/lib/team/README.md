# Mon équipe — T02.01

Statut : fondations uniquement. T01.01–T01.16 validés ; T02.02–21 non commencés.
Branche feature/pro-event-studio. Base de non-régression : 20e354be08b211e014e9446cd5852f69c401f341.
Arbre : 6ba8e84f313b470574358878e7594a423d36e424.

## Référence constatée avant modification
- Vercel Organizer, Webapp, Back Office : success.
- GitHub Actions 48009547649 : 3 builds réussis.
- GitHub Actions 48009547689 : tests et Chromium Events réussis ; Lighthouse en échec (LCP mobile / 2697 ms, /events 2675 ms, /account 2523 ms).
- GitHub Actions 48009547747 : Chromium Command Center F01 en échec (assertion 320x900). Corrections en suspens.
- Ne modifier ni seuils, ni code Command Center, ni performance. Conserver ces réserves et comparer les nouveaux résultats.

## Accès
Lancer depuis looga-dashboard : LOOGA_TEAM_PREVIEW=1 npm run dev -- --webpack --hostname 127.0.0.1 --port 3100.
Ouvrir http://127.0.0.1:3100/team-preview. Ne jamais exposer ce serveur via un proxy public.
Opt-in local, GET/HEAD seulement ; Host et hostname loopback ; Vercel et production interdits, même avec flag. Double garde proxy/page ; no-store et noindex.
Aucune donnée, aucun formulaire, aucun transport métier, aucun compte réel.
CSS exclusivement sous .team-preview, police et layout racine réutilisés sans modification.

## Recette
node --test tests/team-isolation.cjs ; tsc --noEmit --incremental false.
Workflow organizer-team-recipe : HTTP réel, Chromium 20 dimensions (coquille uniquement), axe, réseau, builds et garde production.
Workflow Login existant : trois compilations et suites historiques.
Les tests historiques Register/Command Center retirent exclusivement l'import et le bloc T02.01 exacts lors des comparaisons d'anciens snapshots ; les mocks exécutent le vrai proxy. F01 est comparé à son commit, pas au HEAD futur. Les deux allowlists historiques Events/Dashboard ajoutent uniquement les chemins T02.01 ; le test Team vérifie l'ajout exact.
Aucun changement de runtime hors ajout ciblé au proxy. /team et /team/[id], API, Scan, Supabase, GeniusPay, Back Office, Webapp inchangés.
SEC01 et RT01–RT10 restent ouverts ; aucun raccordement réel autorisé.

## T02.01.01 — diagnostic HTTP (aucune modification de runtime)
Recette initiale 48029356501 / job 147350060308 : 54/54 tests, TypeScript réussi, désactivé HTTP 404 et activé HTTP 200. Le moteur Next.js en développement renvoie effectivement Cache-Control: no-cache, must-revalidate (artefact 16154255482, enabled.headers), malgré no-store fixé dans le proxy. Le refus HTTP 404 conserve no-store. Les trois builds et déploiements Vercel du commit initial sont réussis. Le contrôle strict no-store est déplacé en fin de recette, pas supprimé : il doit rester bloquant tant que le contrat exact n'est pas satisfait ou explicitement révisé. Les vingt captures et les autres gardes doivent être exécutées indépendamment de cette anomalie. Les boutons éventuels des outils dev de Next ne font pas partie du shell ; le test vérifie l'absence de boutons métier dans .team-preview. Aucun changement du proxy, de la page, des styles ou des parcours réels.

## Stratégie accélérée validée le 8 décembre 2026
T02.01 clôturé fonctionnellement avec réserve RT-LOCAL-CACHE : run 48029985948, HTTP réel et Chromium 20/20 réussis, production 404 même avec opt-in, TypeScript et protections historiques réussis ; seul no-store sur réponse 200 locale échoue. Trois builds 48029986154 et Vercel 3/3 réussis. Le proxy et sa double garde restent inchangés.
T02.02–T02.14 regroupés en chaîne de commits avant un push unique : modèle, composants, parcours et recette essentielle. Les tests essentiels (modèle, isolation, TypeScript, Chromium 390×844 et 1440×900, garde HTTP réelle, production et trois builds) sont obligatoires. Aucun Lighthouse lancé par le workflow Team. Les 20 dimensions, audit axe exhaustif, finitions visuelles, performance et tests appareils réels sont reportés. RT-LOCAL-CACHE accepté uniquement pour une prévisualisation sans données réelles ; no-cache, must-revalidate journalisé ; les refus doivent conserver no-store.
Les nouveaux fichiers sont limités à lib/team, components/team, app/(team-preview)/team-preview, tests/team-* et workflow Team. Les allowlists historiques Events/Dashboard sont inchangées durant cette accélération ; leur extension aux nouveaux chemins dédiés sera nécessaire lors de la recette historique exhaustive. Le test Team vérifie le diff intégral depuis 1a5d472 et les anciennes protections sans modification de runtime hors prévisualisation.
### Couverture
T02.02 contrats/fixtures/selectors/reducer/provider local ; T02.03 composants et CSS ; T02.04 navigation et KPI ; T02.05 recherche, tris, filtres, 20/page ; T02.06 invitations et horloge simulée ; T02.07 fiche individuelle ; T02.08 double vue et affectations ; T02.09 statistiques et journal 20/page ; T02.10 statut et historique ; T02.11 permissions locales et démonstration hors ligne ; T02.12 scénarios ET01–ET20 ; T02.13 responsive ; T02.14 recette essentielle.
Données fictives : référence commune 8 agents, 6 actifs, 4 affectés, 2 disponibles, 1284 scans/30j (1226/39/19). Tout l'historique synthétique : 7380 scans ; aucune prétention d'exhaustivité réelle. Les invitations ne créent aucun compte Auth, ni email. Historique simulé en mémoire, remis à zéro au rechargement. Pas de QR code, aucun secret, aucun appel métier, aucune API, migration, Supabase, Scan, GeniusPay ou Back Office.
### Réserves
RT01–RT10 et SEC01–SEC10 restent bloquantes pour tout raccordement. Les contrôles de simulation ne prouvent pas la sécurité serveur. Les exigences d'accessibilité exhaustives, les détails graphiques et visuels, la conservation URL complète des filtres et de la pagination après rechargement, et la recette de tous les scénarios sur 20 dimensions restent à finaliser. T02.15–21 non autorisés dans cette phase.
