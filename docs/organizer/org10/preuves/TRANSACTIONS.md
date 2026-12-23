# Preuves transactionnelles anonymisées

Sur Supabase Test, deux appels SQL indépendants ont été lancés à une seconde d’intervalle. La première session a conservé le verrou pendant cinq secondes. La seconde demandait les mêmes deux dernières places.

| Contrôle | Résultat observé |
| --- | --- |
| Session A | 5 617 ms, réservation de deux places |
| Session B | 5 128 ms, refus attendu après attente du verrou |
| Lecture après les deux sessions | Une réservation active, quantité totale deux |
| Nettoyage | Données synthétiques de cette exécution supprimées après contrôle des identifiants |

Une seconde exécution a lancé trois sessions indépendantes. A réservait deux billets journaliers, B demandait deux pass couvrant deux journées et C réduisait la capacité globale à une place. B et C ont attendu le verrou puis ont été refusées. La lecture finale a confirmé une réservation de deux places. Le nettoyage ciblé a été confirmé par une lecture ne trouvant plus l’événement synthétique.

Les scripts se trouvent dans `security/org10/concurrency-*.sql`. Remplacer `__RUN__` par un UUID neuf. Exécuter la préparation sur Test, puis A et B dans deux sessions indépendantes, B pendant l’attente de A. Vérifier les réservations et exécuter le nettoyage ciblé. Ces scripts ne doivent jamais être exécutés sur Principal.

`security/org10/verify-bis.sql` vérifie également les journées, les plafonds, les occurrences, les erreurs de prix, les droits, les états et l’isolation. Les données de cette recette sont annulées dans la transaction. Les droits avancés y sont exercés par une fonction privée réservée au propriétaire de la base. La vente publique reste fermée.
