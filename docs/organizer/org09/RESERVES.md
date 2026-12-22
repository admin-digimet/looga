# ORG09 — Réserves

- **Bloquant pour intégration** : migrations absentes de Principal par décision explicite ; cible Supabase des Previews et recette authentifiée sur deux organisateurs à confirmer avant fusion.
- Recetter l’envoi réel des médias, les URL signées, la reprise après reconnexion, la publication et le rendu Webapp sur un environnement autorisé. Les essais Chromium fournis utilisent un serveur et un stockage simulés.
- Les URL signées expirent après une heure ; recharger la page pour les renouveler. Une erreur de signature peut laisser une affiche absente jusqu’au prochain chargement.
- Après une interruption au milieu de plusieurs téléversements, des objets privés sans référence peuvent rester dans le bucket. Aucun nettoyage automatique destructeur ; définir une procédure de nettoyage contrôlée ultérieurement.
- Un brouillon serveur demande les informations de base, une ville, des dates et au moins un type de billet. La récupération locale exclut le lieu précis et ne conserve pas les fichiers ni le programme complet.
- Le contrôle de version évite les écrasements de l’événement ; l’écriture du lieu et des billets utilise les mécanismes existants et peut nécessiter une reprise après erreur partielle. Recharger le brouillon en cas de conflit.
- Les comparaisons historiques Command Center échouent déjà sur la référence de départ : CC04.04, CC04.05, RC02 et RC04. Elles ont été reproduites avec les sources de départ. Aucune assertion de sécurité supprimée.
- Recette Wallet historique : 29/35 avec fins de ligne normalisées, comme à la référence de départ (R23.12 à R23.15, périmètre MVP et DF07). Sur Windows sans normalisation, les comparaisons textuelles ajoutent des échecs CRLF. Le périmètre DF07 est étendu uniquement aux cinq nouveaux fichiers Webapp et studio ; les assertions financières restent actives.
- Aucune optimisation de performance, purge ou modification des protections financières. Les anciennes affiches du bucket public conservent leur visibilité historique.
