# Résultats et reproduction

171 tests Node exécutés, 168 réussis et trois échecs historiques. Ce décompte comprend 36 cas ACC01 (16 unitaires ou médias et 20 avec services simulés), 88 cas de contrats et d’isolation (85 réussis), 47 tests du tableau de bord (47 réussis). Les simulations historiques ne font pas l’objet d’un nouveau décompte séparé.

En complément, le scénario tests/acc01/auth.sh lance GoTrue 2.177.0 et PostgreSQL isolés, avec clés éphémères. Fournir PG_BIN, GOTRUE_BIN, AUTH_MIGRATIONS, NODE_PATH vers pg, et Node 24. Les tests de retrait utilisent uniquement les utilisateurs de cette instance. Aucune identité réelle et aucune modification de table interne Auth par SQL. Le contrôle financier séparé tests/fin01/freeze.cjs confirme huit refus.

tests/acc01/api.cjs requiert les dépendances Organizer sur NODE_PATH. tests/acc01/browser.cjs requiert esbuild, Playwright, Chromium et LAB_DIR temporaire. Les composants sont réels, les réponses simulées. Les 90 fichiers JPEG couvrent les vues 01 à 30 aux largeurs 390, 768 et 1440. Les mots de passe et codes ne sont pas capturés. La géométrie du document, la navigation, l’état du formulaire, le double envoi et le refus de suppression sont contrôlés. Les contrastes et le clavier n’ont pas été certifiés exhaustivement.

La compilation Next.js utilise une copie de l’index, des variables de laboratoire et un cache webpack désactivé. TypeScript autonome et intégré sans erreur. Les autres applications et bibliothèques partagées ne sont pas modifiées. Les résultats détaillés se trouvent dans preuves/.

## Principal

Deux refus SQLSTATE 42501 sans session valide en lecture seule. Cinq réponses HTTP 200 sans authentification applicative. Voir [périmètre et preuves](SYNC-PRINCIPAL.md).
