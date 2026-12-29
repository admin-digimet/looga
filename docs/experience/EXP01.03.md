# EXP01.03 — Design System Fusion Looga
Date : 29/12/2026 UTC. Base develop2 : 6008325dc4587eabd46b01e361f3644ce84ee68a. 
Référence normative : EXP00.05 DS v0.2 et tokens JSON v0.2 (validés dans EXP00.20). Aucun changement aux parcours historiques.

## Périmètre
- Tokens indépendants de React dans `packages/event-ui/experience-tokens.ts`, sans modification du barrel historique : couleur (dont 5 statuts), familles, 7 rôles typographiques, espacements, tailles, rayons, breakpoints, motion/ombre.
- Style opt-in dans `looga-webapp/lib/experience/design-system.ts`. Toutes règles d'éléments sous `.looga-experience`, noms @font-face préfixés, aucun style global ni CDN. Les valeurs typographiques sont exprimées en rem et interlignes relatifs pour permettre l'agrandissement.
- `components/experience/controls.tsx` propose ExperienceScope, ExperienceUI (réutilise la fabrique existante Button, Skeleton, StatusMessage, EmptyState, Dialog), Badge, Field, Select, Chip, IconButton. Les nouveaux composants restent opt-in ; aucun provider, accès métier ou état transactionnel.
- `/experience-preview/design-system` : route HTML locale séparée et dynamique, avec la protection héritée d'EXP01.02 ; 404 en production, y compris Vercel Preview. Le socle /experience-preview est intact. Démo native : boutons ouvrent un popover local, champs saisissables, sélecteur ville, raccourcis sélectionnables, accordéons. Les états sont tous fictifs et textuels. Pas de tentative de recherche réelle ni d'envoi. CSP identique au socle sauf font-src 'self' pour 2 ressources locales ; scripts, formulaires, connect, iframe et cache interdits. Les 4 actifs de police/licence non sensibles sont publics, sans nécessité de connexion ; aucune page ou donnée de preview n'est publique.
- Cartes événements, média, navigation, hero du véritable accueil, billetterie, QR, cartes/lieu, organisateurs et autres compositions DS08–DS22 restent aux lots prévus. Le hero ici est uniquement une démo textuelle ; aucun remplacement du logo. Les écrans Webapp, Client, Organizer, Scan et BO, fichiers CSS historiques et dépendances restent inchangés.

## Polices
Fichiers source variable upright Google Fonts, licences SIL Open Font License 1.1 complètes copiées sans modification :
- Archivo : https://github.com/google/fonts/blob/main/ofl/archivo/Archivo%5Bwdth%2Cwght%5D.ttf — blob cc64253d36665a5ca0d6719cdf1e32b3de453b51 ; OFL blob 8597481ebc941863ab228e79ea4305507cd73cc6.
- Inter : https://github.com/google/fonts/blob/main/ofl/inter/Inter%5Bopsz%2Cwght%5D.ttf — blob 047c92f6e2212473dc436020afed689527076d44 ; OFL blob 21f6aff961064c2e429f570995e446bcdd555422.
- Dérivés WOFF2 préparés avec FontTools 4.61.1 + Brotli, sous-ensemble Unicode U+0020–036F, U+1D00–1EFF, U+2000–206F, U+20A0–20CF et quelques symboles (2122, 2212, 25A0, 25AA, 25CF, 2713, 2192, 2190). Archivo axes wght 700–800, wdth 100 ; Inter wght 400–700, opsz 14. Polices sous-ensembles locales, noms CSS privés, pas de téléchargement ultérieur ; 143 384 octets au total. Caractères latins français vérifiés ; Inter supporte ƐɛƆɔ, Archivo ne les contient pas dans la source : fallback Inter puis système. Les autres glyphes/scripts non inclus utilisent le fallback système. Aucune licence nouvelle ou coût.
- Archivo 52 932 octets SHA256 6a0dfa2044e55f14564a6d4ee02e44582064b82b80151029392073e54651319f ; Inter 90 452 octets SHA256 c962b67eacbb709b7168c53311937a1dd63453f0db0ca48bcfda46d484f7d0b9.
- `font-display: swap` et fontes variables : un fichier par famille, weights utiles uniquement. Aucun changement des fontes historiques Syne/DM Sans sur routes historiques.

## Recette
Depuis looga-webapp (Node 24+) :
```sh
node --test tests/experience-foundation.test.cjs tests/experience-foundation-http.test.cjs tests/experience-design-system.test.cjs tests/experience-design-system-http.test.cjs
```
47/47 tests réussis localement, dont 15 tests de non-régression du socle et 32 nouveaux (17 paires de contraste incluses). 17/17 seuils numériques conformes, fichiers WOFF2 vérifiés, labels/id/structure HTML vérifiés, aucun import ou appel métier, routes du harnais et CSP vérifiées. Le harnais HTTP ne représente pas le runtime Next ni les parcours historiques : pas de certification fonctionnelle sur les 5 apps.
Browser (si binaire déjà installé) :
```sh
python tests/experience-design-system-browser.py /chemin/vers/preuves-exp03
```
Échec de lancement Chromium avant toute recette : wrapper disponible, vrai binaire /usr/lib/chromium/chromium absent. Tests 320,390,768,1024,1440, contrôle des deux font faces réellement chargées, clavier, contrôles natifs, overflow, 200 % du texte et absence de requêtes externes préparés mais NON EXÉCUTÉS. Accessibilité complète, rendus visuels et lecteur d'écran non certifiés. 
Pour voir l'aperçu sur un checkout de confiance en local, sans variables réelles ni réseau externe, depuis looga-webapp :
```powershell
$env:LOOGA_EXP_PREVIEW_ENABLED = "1"
npm run dev -- --hostname 127.0.0.1 --port 3107
```
Aller sur http://127.0.0.1:3107/experience-preview/design-system. Arrêter le serveur et retirer la variable. Ne jamais configurer le flag sur Vercel ni exposer le serveur de dev ; garde hostname non équivalente à une authentification. 
La compilation Next/TS des trois apps web reste à contrôler sur les Previews Vercel automatiques de develop2 après intégration. Les 2 apps natives ne sont pas compilées ici. Aucun workflow GitHub Actions modifié. La non-régression des vrais parcours reste à certifier ; ni production, ni migration, ni données réelles, ni finance.
