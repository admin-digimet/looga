# FIN01 · contrôles de clôture

Chaque ligne constitue un point du bilan. C = conforme, D = développé et testé, S = développé en simulation locale, R = reporté volontairement, B = bloqué. Les numéros de captures correspondent au suffixe après la largeur. Les contrôles de compilation et les réserves transversales figurent dans TESTS.md.

| Réf. | Fonctionnalité | État initial | Modification | Test | Niveau de preuve | Résultat | Réserve |
|---|---|---|---|---|---|---|---|
|01a|Carte et COR12|Brut indicatif|Solde orange, brut, commissions et net|01–02|Chromium 3 largeurs|D|Données fictives|
|01b|Gel|Action suspendue|Bouton désactivé, aucun formulaire monté|Bouton, POST, PATCH et triggers|UI, handlers et PostgreSQL local|C|Contrôle hébergé limité|
|02a|Disponibilité immédiate|Ancien calcul brut|Rapprochement, agrégats entiers, pas de délai|670 000, incertitude, doublon, déficit|Unitaires FIN01|D|Pas de transfert|
|02b|Net et solde historiques|Pas de journal suffisant|Indisponible si non démontrable|Commission absente|Schéma Test et modèle|B|COR02, COR06|
|03a|Devis 8 % et 2 %|Devis divergent|Constantes du Command Center, frais acheteur séparés|10 200 payés et 9 200 nets|KPI et FIN01|D|Arrondi par billet pour la commission|
|03b|Conditions historiques|Taux implicite|Aucune estimation définitive|Commission différente et inconnue|Modèle|D|Montants réels manquants en 02b|
|04a|Six indicateurs|Synthèse précédente|Ordre, teintes, icônes et valeurs communes|03|Chromium|D|Aucune certification comptable|
|05a|Montant et modes|Parcours ancien|Modal locale, total, partiel, mode bancaire grisé|09 et bornes|Chromium local|S|Aucun ordre réel|
|05b|Réservation opérationnelle|Gel|Aucune mutation|Contrôle absence POST|Laboratoire|R|Infrastructure future|
|06a|Comptes|Méthodes partielles|Quatre opérateurs, 10 chiffres, sélection, ajout, modification, défaut, suppression|10|Chromium local|S|Mémoire uniquement|
|06b|Vérification titulaire et plafonds|Non certifiés|Information, plafond fictif|Contrôle des méthodes SQL|Métadonnées Test|R|Moov absent des demandes|
|07a|Confirmation|Ancien tarif|Résumé, frais nuls, 24 h cible, consentement et référence unique|11, retour, double clic|Chromium local|S|Pas de garantie distribuée|
|08a|Suivi|Historique partiel|Statuts, incertitude, filtre, compteur, détail et pagination|06, filtre refusé, masquage|Chromium et modèle|D|Pas de motif public vérifiable|
|08b|Notifications, annulation, justificatif|Non disponibles|Actions indisponibles|Inspection des détails|Code|R|Gel|
|09a|Journal|Vue limitée|Recherche, tri, filtres et détails|04–05, pagination, filtre type|Chromium|D|Date et événement inspectés dans le code|
|09b|Exports|Absents|CSV et Excel XML bornés au filtre|Téléchargements, formules, XML|Chromium et tests JS|D|Pas de test dans Excel natif|
|09c|Remboursements historiques|Statut sans montant net|Aucune ligne fictive|Déduction synthétique unique|Modèle et schéma|B|Écritures manquantes|
|10a|Documents|Panneau différé|4 cartes, sélecteurs, historique vide|07|Chromium|D|Pas de source documentaire|
|10b|Génération|Hors périmètre|Aucun faux document|Inspection|Code|R|Chantier ultérieur|
|11a|FAQ et contact|Ancienne aide|6 réponses, accordéon clavier, lien de contact|08 et page contact Webapp|Chromium et dépôt|D|Pas d’envoi d’e-mail|
|12a|Masquage|Comportement partiel|Commande unique et masquage des détails|01, 02, 05 et rechargement|Chromium|D|Masquage visuel|
|12b|Sessions|Préférence à isoler|Empreinte de session, purge au changement de compte ou perte de session|Déconnexion, autre org, réponse HTML|Client et handlers simulés|D|Auth distante non testée|
|13a|Actualisation|Rafraîchissement global|Lecture mutualisée, focus, reprise, icône, intervalle limité|Compteurs et quatre événements réseau simultanés|Chromium|D|Pas de notification temps réel|
|13b|Erreur et reprise|Disponibilité partielle|Dernière lecture de la session, alerte et nouvelle tentative|12–13|Chromium|D|Pas de stockage des soldes|
