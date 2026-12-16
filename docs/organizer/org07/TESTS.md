# Recette

Les fichiers de preuves isolent les résultats par environnement. Les trois builds Next.js avec TypeScript se sont terminés avec le code 0 sur des copies temporaires sans cache webpack et avec configuration synthétique. Aucune compilation ne vaut validation d’une session réelle.

- tests/org07/unit.cjs contrôle le référentiel, les entrées, les scores, le cycle événementiel et les spécimens.
- tests/org07/api.cjs exécute les gestionnaires et contrôles réels avec doublures Auth, RPC et Storage. Les essais de remplacement, échec, retrait et signature sont simulés.
- tests/org07/db.cjs applique le SQL sur PostgreSQL jetable, avec deux connexions pour les décisions concurrentes. Le test FIN01 est isolé dans une seconde base.
- tests/org07/browser.cjs monte les composants réels de lab.jsx dans Chromium avec esbuild et des réponses synthétiques. Les 78 vues contrôlent le débordement. Le clavier, les conflits de saisie et le double envoi sont testés de manière ciblée.
- Les suites dashboard-organization, wallet-live-mvp et wallet-isolation donnent 45/48 sur la base et la branche. Avec dashboard-account, 50/53. La suite test:dashboard distincte donne 47/47. Les échecs ne sont pas retirés.
- La première série de Previews de la PR, commit 1f4c7d7, a répondu avec une page de connexion pour /settings et /verification et une 404 pour /organisateur/invalide. Aucun compte réel utilisé.

## Intégration de la PR 6

Le commit de fusion 4ba4063 a produit trois Previews READY. Sur looga-organizer-gft692jdl-digi-met.vercel.app/settings et looga-back-office-opz4ehlcn-digi-met.vercel.app/verification, réponse 200 avec connexion. Sur looga-webapp-b69fcw015-digi-met.vercel.app/organisateur/invalide, réponse 404. Aucun parcours authentifié hébergé certifié.

Sur Test, une seconde transaction annulée a exercé org07_manage sous service_role avec deux profils synthétiques. La validation a rendu le badge visible. Le propriétaire ne recevait pas la note privée. Le changement du nom confirmé a retiré le badge.

Les contrôles GitHub ont relevé une divergence des manifestes et un menu mobile restant ouvert dans le scénario d’abandon. Les manifestes d’origine ont été restaurés. Next.js 16.2.2 apporte déjà sharp 0.34.5 via le verrou npm. Conserver les dépendances optionnelles lors de l’installation. Le test mobile ferme explicitement le menu après le refus de navigation. Les assertions P12 et REP18 sont conservées.

## Recette du correctif

Adaptateur CI local sur le parcours de compatibilité sans migration, avec Chromium. Le test fonctionnel P12 est distinct de la comparaison historique de fichiers qui reste en échec.

~~~
P12 PASS 320 568
P12 PASS 390 844
P12 PASS 1440 900
PASS
✔ historical .04.01 and current .04.02 font transport contracts (37.873578ms)
✔ two pinned OFL packages; all previous lock entries intact (49.421823ms)
✔ selective public Latin assets match all eight original binaries and CSS weights (107.853056ms)
✓ Compiled successfully in 23.0s
  Finished TypeScript in 16.3s ...
~~~
