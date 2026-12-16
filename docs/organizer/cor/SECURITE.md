# Contrôles

Profil organisateur actif et organisation non suspendue. Filtres sur l’organisation ou ses événements. Le relevé FIN01 contrôle les droits et la session puis le tableau vérifie à nouveau les identifiants renvoyés. Seuls les agrégats et les libellés d’activité nécessaires sont rendus.

Les origines d’invitation doivent correspondre exactement à la configuration HTTPS ou au domaine fourni par Vercel en Preview. Aucun domaine dérivé du Host. Les vérifications ORG05, la rotation, les 48 heures et l’usage unique sont conservés. Aucun envoi annoncé en l’absence du fournisseur.

Sur Test, trois triggers ORG04 de blocage actifs sur payout_requests, RLS active, aucun droit INSERT, UPDATE, DELETE ou TRUNCATE pour service_role. Aucun changement de payout_closed, des politiques, de GeniusPay ou des mécanismes ACC01 et ORG07.
