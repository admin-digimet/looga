# Migration

security/org07/profile.sql appliqué une fois via Apply Migration sous le nom org07_profiles_and_manual_review sur qkmfnrwqjmecpkgbjfjk. Réutilisation de public.organizers, public.profiles et Storage. Ajouts du schéma org07, des tables profile, requests et audit, des index, des triggers de renouvellement et des fonctions org07_manage et org07_public. Deux buckets créés. Aucun remplissage rétroactif.

Avant et après, une organisation. Une transaction synthétique avec ROLLBACK a validé la création d’un utilisateur fictif, la modification d’identité, Assinie, la projection publique et la soumission avec chemin fictif. Contrôle final de zéro ligne dans profile et requests et zéro objet dans les nouveaux buckets. Les permissions et le gel sont détaillés dans SECURITE.md. Principal non consulté pour ORG07. Aucune nouvelle sauvegarde distante.
