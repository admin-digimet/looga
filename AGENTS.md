# Looga Abidjan

## Travail sur les interfaces

Pour toute conception, revue, correction ou implémentation UI/UX de Looga (Webapp, Organizer, Back Office et autres interfaces), lire [.agents/skills/ui-ux-pro-max/SKILL.md](.agents/skills/ui-ux-pro-max/SKILL.md) au début du travail. Appliquer aussi cette règle aux changements fonctionnels qui modifient une interaction. Les tâches sans incidence sur les interfaces sont hors périmètre.

- Examiner les composants existants et les décisions validées sur la branche de travail. Préserver l’identité Fusion Looga et les parcours approuvés. Une suggestion générique ne remplace pas une décision produit.
- Consulter le moteur local avec une requête adaptée, sans donnée privée. Depuis la racine, par exemple, exécuter `python3 -B .agents/skills/ui-ux-pro-max/scripts/search.py "keyboard focus touch target" --domain ux -n 3` (sous Windows, utiliser `py -3`). Si Python manque, utiliser les références Markdown du même dossier et signaler la limite.
- Pour un audit, présenter les constats vérifiés et les recommandations séparément avant toute modification visuelle. Pour une implémentation demandée, se limiter au périmètre autorisé.
- Vérifier selon le parcours les formats mobile et ordinateur, le clavier, le focus visible, les contrastes, les cibles tactiles, les débordements et les états de chargement, vide et erreur. Distinguer les contrôles exécutés de ceux restant à faire.
- Ne pas publier de données, modifier les droits ou déclencher de transaction pour une revue visuelle. Ne pas inclure cet outil de développement dans le code livré au navigateur.
