# Migration additive

1. security/acc01/personal.sql → acc01_private_personal_profile.
2. security/acc01/access.sql → acc01_staff_sessions_and_closure_review.

Appliquées uniquement sur Supabase Test après essais locaux. Le schéma acc01 ajoute personal, limits et activity, avec RLS forcée et sans accès direct client. La table personal complète le profil par une clé Auth unique. Le modèle existant ne comporte pas de colonne email et une règle SELECT autorise les utilisateurs authentifiés à lire profiles. Aucune date de naissance ni nouvelle photo n’y sont stockées.

Fonctions acc01_personal et acc01_security, bucket privé acc01-photos. Refus vérifié pour des identifiants synthétiques sans session même sous service_role. Aucune écriture directe dans les tables internes Auth. Aucune migration MFA ou Confidentialité.

Comparaison en lecture seule de Principal et Test effectuée sur le catalogue. Les colonnes profiles concordent et la fonction publique ORG07 est présente sur les deux. Le schéma acc01 est absent de Principal. Aucune synchronisation Principal sans autorisation ACC01 explicite. Aucun compte de test transféré.
