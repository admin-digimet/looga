# Matrice des 24 scénarios

Nº | Vérification | Résultat
---|---|---
1 | Inscription | GoTrue local et Supabase Test via sonde, navigateur simulé
2–5 | Champs, e-mail, téléphone, date | Validateur partagé testé
6–8 | Longueur, critères, confirmation | Tests Node et mot de passe conforme local
9 | Adresse existante | Refus GoTrue local
10 | Double soumission | Chromium simulé et unicité SQL Test
11–12 | Organisation et profil invalides | Retour arrière SQL Test
13–14 | ACC01 et ORG07 | Lecture, mise à jour, isolation SQL Test
15 | Connexion après création | GoTrue local et Supabase Test
16 | Compte historique | API simulée, compte hébergé non utilisé
17 | Identifiants invalides | GoTrue local et API simulée
18 | Session invalide | Serveur simulé et contrôle SQL Test
19 | Deux organisateurs | Refus croisés Test
20 | Agents | Non-régression ciblée locale
21 | Privilèges | Refus de champs étrangers et RPC privée
22 | Finance | FIN01 et contrôles des permissions sur Test
23 | Reports | Accès par mot de passe sans preuve de possession des coordonnées
24 | Responsive | 20 captures locales, service simulé
