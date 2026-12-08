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
