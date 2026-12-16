# Recette

Les fichiers de preuves isolent les résultats par environnement. Les trois builds Next.js avec TypeScript se sont terminés avec le code 0 sur des copies temporaires sans cache webpack et avec configuration synthétique. Aucune compilation ne vaut validation d’une session réelle.

- tests/org07/unit.cjs contrôle le référentiel, les entrées, les scores, le cycle événementiel et les spécimens.
- tests/org07/api.cjs exécute les gestionnaires et contrôles réels avec doublures Auth, RPC et Storage. Les essais de remplacement, échec, retrait et signature sont simulés.
- tests/org07/db.cjs applique le SQL sur PostgreSQL jetable, avec deux connexions pour les décisions concurrentes. Le test FIN01 est isolé dans une seconde base.
- tests/org07/browser.cjs monte les composants réels de lab.jsx dans Chromium avec esbuild et des réponses synthétiques. Les 78 vues contrôlent le débordement. Le clavier, les conflits de saisie et le double envoi sont testés de manière ciblée.
- Les suites dashboard-organization, wallet-live-mvp et wallet-isolation donnent 45/48 sur la base et la branche. Avec dashboard-account, 50/53. La suite test:dashboard distincte donne 47/47. Les échecs ne sont pas retirés.
- La première série de Previews de la PR, commit 1f4c7d7, a répondu avec une page de connexion pour /settings et /verification et une 404 pour /organisateur/invalide. Aucun compte réel utilisé.
