# Repli non destructif

1. Conserver le gel SQL et les refus des handlers. Maintenir les circuits GeniusPay désactivés.
2. En cas d’incident de confidentialité, rendre temporairement la page indisponible et répondre 503 sans contenu financier aux lectures via un correctif revu. Vérifier les réponses anonymes et inter-organisations.
3. Revenir par PR dédiée sur develop au code antérieur à la fusion FIN01, en préservant les évolutions indépendantes. Ne pas exposer l’ancien calcul brut comme solde disponible ni reconnecter l’ancien formulaire. Garder la lecture indisponible tant que le contrat de données ne concorde pas.
4. Rejouer les tests S06, FIN01, compilation et recette de non-écriture. Aucune table à restaurer, aucune demande à supprimer et aucun trigger à désactiver.
