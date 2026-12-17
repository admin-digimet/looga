# AUTH01 · Inscription et connexion Organizer

Base develop 79dad8d. Le formulaire réel /register remplace la saisie unique par trois étapes. La prévisualisation reste isolée. Réutilisation de ses styles, du calcul d’âge (18 ans), du contrôle e-mail et de la présentation de bienvenue. Le modèle ACC01 valide les noms et les téléphones. CAT02 fournit la Côte d’Ivoire et les trois villes, ORG07 fournit les six types. Complétude initiale de trois rubriques sur cinq. Aucun badge automatique.

L’ancienne inscription appelait auth/register-organizer puis ignorait le résultat de setSession. La nouvelle route /auth/register utilise le client SSR et contrôle la session et la lecture privée après inscription. La page de connexion conserve son API, son contrôle setSession et son apparence. Les rôles et le rattachement sont vérifiés côté serveur. Le parcours agent reste séparé.

[Recette](TESTS.md) · [Matrice](MATRICE.md) · [Accès](SECURITE.md) · [SQL](MIGRATIONS.md) · [Reports](RESERVES.md) · [Repli](REPLI.md) · [Inventaire](FICHIERS.md)

La création, la première connexion, la persistance et la reconnexion sont validées contre Supabase Test via une sonde synthétique. La recette navigateur complète hébergée reste à faire. Principal non synchronisé.
