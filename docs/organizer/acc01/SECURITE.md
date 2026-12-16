# Sécurité

Le serveur dérive acteur et session de getUser et getClaims. Le contrôle SQL recoupe la session active, la suspension, le profil et le rattachement actif de l’agent. Les fonctions SECURITY DEFINER ont un search_path vide et un droit d’exécution serveur uniquement. Les clients ne lisent pas auth.sessions. La projection des appareils exclut IP, identifiants de session, jetons et chaînes brutes du navigateur.

Origine, en-tête applicatif, liste de champs, validation et révision protègent les écritures. Limite partagée de cinq tentatives sensibles par quinze minutes, espacées de cinq secondes. Les contrôles fournisseur restent applicables. Le journal minimal conserve les types de demandes et refus, l’acteur et la date, sans corps de requête. Les intentions ne sont pas des confirmations fournisseur. Les étapes de suppression sont tracées uniquement en laboratoire.

Les trois triggers ORG04 sont actifs sur Test et Principal. Les deux catalogues indiquent RLS sur payout_requests et aucun droit direct de création, modification, suppression ou troncature pour service_role. Aucun changement des chemins GeniusPay, FIN01 ou du Back Office. Aucun appel financier.
