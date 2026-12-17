# Matrice ORG08

Lot | Existant | Développement | Preuve | Limite
---|---|---|---|---
01 | Session ORG04 | Moteur privé et audit | PostgreSQL, catalogue Test | Sept migrations sur Test
02 | Billets, paiements FIN01 | Commandes, première vente, seuils, récapitulatif | Vente synthétique, gratuit, seuils, rejeu | Paiement non exercé
03 | Dates LOC10 | Cycle événement et préparation | Publication, changement de date, annulation | Ouverture et fermeture non certifiées
04 | Exceptions ORG04 | Alerte sans montant | Test SQL | Autres sources financières bloquées
05 | ORG05/06 | Invitations, missions et agent | SQL et écran simulé | Pas de Scan natif
06 | Auth et ACC01 | Changements confirmés et révocation | Téléphone synthétique, API ACC01 | Auth hébergé à qualifier
07 | Super-admin MFA et ORG07 | Campagnes, états de dossier | Ciblage, retrait, concurrence | Aucun envoi réel
08 | Cloche COR07 | Page, fenêtre, recherche | Chromium | Pas de session hébergée
09 | Identité Auth | Lecture, restauration, archives | SQL | Deux appareils à vérifier
10 | Routes Organizer | Résolution typée et navigation | Inspection, écran | Liens de mission limités
11 | Préférences ORG07 | Révision et contrôles obligatoires | SQL et Chromium | SQL Test validé, navigateur restant
12 | Supabase | Huit tables, RLS forcée | ACL Test et Principal | Recette authentifiée restante
13 | Realtime | Signal, réconciliation, alertes flottantes | Publication Test, client simulé | Pas de diffusion réelle vérifiée
14 | Session et MFA | Règles par utilisateur et organisation | Refus SQL synthétiques | Recette distante restante
15 | Recettes existantes | PostgreSQL, Chromium, compilation | [Résultats](TESTS.md) | Locale et SQL Test
