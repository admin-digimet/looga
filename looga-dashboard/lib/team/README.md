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

## T02.15 — Audit intermédiaire, lecture seule (8 décembre 2026)
Code audité à 18948674877e30c3d04a7d6c8e38647b5ad44ae1. Les 8 sous-lots sont examinés ; RLS et sauvegarde/restauration non vérifiées faute d'accès direct. RT02 et RT10 restent ouvertes. Aucun changement de schéma, aucune invitation réelle, aucune modification Scan.
## T02.16 — Sécurisation ciblée des API existantes
Autorisation explicite : routes team, affectations et fiche individuelle, tests dédiés. Les statuts précédents de ce document décrivent les phases historiques.
- e5f0f0a : filtre organizer_id dans la mutation admin elle-même, identification authentifiée de l'organisation, booléen strict, lecture de l'agent bornée et erreurs explicites.
- eebcfb4, f610bc6 : contrôle de propriété événement et agent, refus des agents inactifs à l'ajout, refus des événements past/cancelled, doublons et retrait inexistant, jointure de lecture bornée. Les courses concurrentes nécessitent encore des contraintes et RLS vérifiées.
- 449e9b2 : validation de l'ancien contrat name/email/password, erreurs génériques, compensation Auth sur échec du profil ou compte staff. La compensation reste best effort ; si résultat réseau ambigu, un compte déjà associé n'est pas supprimé ; réconciliation et contraintes réelles non vérifiées.
- ac768be : fiche historique bornée à l'organisation, erreurs de lecture explicites. Les statistiques restent limitées par les contrats/identifiants et pagination réels ; l'absence d'erreur ne démontre pas l'exhaustivité.
- 6f781b3 : 9 tests de handlers réels via doubles de base isolés (pas de Supabase réel). Run 48040192838 : trois compilations, recette Login et tests historiques réussis ; Vercel 3/3. Run 48040192735 : 64/65 tests ; échec du contrôle de périmètre antérieur, Chromium non exécuté.
- c57de8a : périmètre historique T02.02–14 vérifié sur SHA historique ; liste exacte des fichiers autorisés T02.16 et garde de non-régression sur HEAD.
- 9d87673 : les tests de handlers sont exécutés par le workflow Team, qui se déclenche aussi sur les routes autorisées.
La recette du nouveau HEAD reste à confirmer. Ne pas déclarer SEC01/02 définitivement closes avant la recette applicative ; ne pas assimiler les doubles de base à un audit RLS réel. Pas de changement Supabase, Scan, GeniusPay, Back Office, ni performance. RT01 à RT10 non levées globalement. Aucun raccordement /team-preview vers /team autorisé. RT-LOCAL-CACHE, couverture Chromium exhaustive et maintenance Node restent reportées.

## T02.16 clôture fonctionnelle / T02.17 préparation sans migration
SHA 0d0ab36eb499ed11dfe6086c2334aebb0ac4316c : 75/75 tests essentiels, HTTP/Chromium et trois builds réussis, Vercel 3/3 (runs 48042306877, 48042306692). T02.16 clôturé fonctionnellement, RLS/sauvegarde non vérifiées.
T02.17 : voir [contrats et réserves](T02.17-CONTRATS.md) et [propositions SQL non exécutées](T02.17-SQL-PROPOSITIONS.md). 12 scénarios synthétiques de spécification, aucun transport réel. Pas de modification de runtime ni de schéma. RT02 et RT10 ouvertes ; aucune intégration réelle. Contrôle historique T02.16 conservé au SHA de clôture et nouveau périmètre exact de documentation/tests T02.17.

## T02.18 — invitation et activation isolées
T02.17 validé documentaire sur 4046cf54b1c1856433fb2e25d6e153302764e984 (77/77 tests CI dont 12 scénarios regroupés, trois builds et Vercel 3/3). Voir [T02.18](T02.18-INVITATIONS.md). T02.18.01–10 : implémentation locale dans /team-preview, sans nouveau chemin public ni transport réel ; .11–12 verrouillés. Aucune migration, API réelle, Scan, GeniusPay, Back Office ou optimisation. Recette du nouveau SHA à confirmer.

## T02.19 — Scan isolé
T02.18.01–10 validés sur 7c6e31fafa1b21cfc21c9b3b0ee6a8a3f2054c2c (87/87 tests, HTTP/Chromium, trois builds et Vercel 3/3). T02.18.11–12 restent bloqués. Voir [T02.19](T02.19-SCAN.md). T02.19.01–13 simulation locale dans /team-preview, tests essentiels ; .14–16 bloqués, RT02/RT10 ouvertes. Pas de changement réel ni performance. CI du nouveau SHA à confirmer.

## T02.20 — Préparation de l'intégration
T02.19.01–13 validés sur fdf7d05231e628f5d1a23a8df13b832386df5b64 : 105/105, Chromium, trois builds et Vercel 3/3. .14–16 bloqués. Voir [T02.20](T02.20-INTEGRATION.md). .01–10 préparation isolée ; .11 documentaire partielle ; .12–15 bloqués. Nouveau fournisseur asynchrone fictif, aucun raccordement réel. CI à confirmer. Toutes réserves maintenues.

## T02.21 — Recette finale, phase A
T02.20 validé préparatoire sur 3593a02 : 119/119, Chromium, trois builds et Vercel 3/3 ; .03/.11 partiels, .12–15 bloqués. Base 8f92000eeb151af34f5331697662b33def5e4114 avec Reset orange préservé. Voir [recette consolidée et RS01–RS12](T02.21-RECETTE.md). 20 dimensions et axe ; résultats du nouveau SHA à confirmer. .11–16 bloqués. Aucune migration, connexion réelle ou optimisation.
