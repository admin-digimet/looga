# ORG09 — Recette

## Local

- `node tests/org09/unit.cjs` : 6/6 réussis, contrats de contenu, limites, chemins, associations, dates et calendrier.
- `node tests/org09/browser.cjs` : formulaire réel avec API et Storage synthétiques ; création, publication et modification aux largeurs 320, 390, 768 et 1440 px. Reprise après erreur et lieu secret vérifiés à 390 px. Captures avant/après dans `preuves/`. La référence avant est chargée depuis le commit de départ ; la recette utilise les styles du build local et la feuille du studio correspondante.
- TypeScript et builds Next de `looga-dashboard`, `looga-webapp` et `back-office` avec configuration Supabase synthétique locale. Aucune transaction réelle.
- Recettes de non régression : 55/55 réussis pour participants, ventes, métriques Command Center, validation et dates. Command Center isolation : 19/23 ; les quatre échecs historiques ont aussi été reproduits à la référence de départ.
- Wallet isolation : 29/35 après normalisation des fins de ligne, identique à la référence de départ. Sans normalisation sur Windows : 16/35. Voir les six échecs historiques dans [Réserves](RESERVES.md).
- Gitleaks 8.24.3 : aucun secret détecté dans le lot applicatif indexé. Le workflow ORG09 scanne aussi le diff complet de la branche.
- La première Preview Webapp a échoué sur le chargement Google Fonts de Next. Les mêmes familles sont désormais fournies par des fichiers locaux verrouillés.

## SQL et hébergement

Les contrôles SQL avec annulation ont réussi sur Test. Principal n’a pas été consulté. La recette authentifiée avec vrais comptes et médias et la vérification des Previews restent nécessaires. Les captures synthétiques ne constituent pas une recette hébergée.

## Reproduction Chromium

Compiler Organizer, installer `esbuild@0.25.12` et `playwright-core@1.56.1` dans un préfixe npm isolé, puis définir `ORG09_TOOLS` vers ce préfixe et `CHROME_PATH` vers Chromium. Exécuter le script depuis la racine. `ORG09_SCREENSHOTS` permet de choisir le dossier de sortie.
