# Architecture

Les notifications clients de public.notifications restent séparées. org08.notifications mutualise les contenus. recipients porte la lecture et le rattachement. preferences utilise une révision optimiste. once_only et orders dédoublonnent les transitions. outbox contient les échéances avec reprise. campaigns et audit conservent les décisions. Un signal opaque invalide le cache de l’utilisateur.

Les déclencheurs de vente différés évaluent les lignes confirmées à la fin de la transaction. Les autres créations sont transactionnelles. Un échec SQL de déclencheur métier peut annuler l’écriture source. Tester ce couplage sur Test avant toute ouverture. Le déclencheur Auth isole les erreurs dans une exception et ne copie aucune valeur sensible.
