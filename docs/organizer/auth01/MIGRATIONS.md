# Supabase Test

1. 20261217145923_auth01_atomic_organizer correspond à security/auth01/signup.sql.
2. 20261217150010_auth01_journal_resolution correspond à security/auth01/journal.sql.

Appliquer ensemble dans cet ordre avant tout raccordement. Le premier script ajoute le téléphone privé non vérifié à acc01.personal, le code pays à org07.profile, les intentions et preuves de consentement privées, la tâche de nettoyage et le déclencheur de création. Le second corrige la résolution de public.journal depuis le déclencheur historique de journalisation. Le schéma public ne doit pas accorder CREATE aux clients.

Pour Principal, obtenir une autorisation AUTH01 distincte. Vérifier historique, droits des schémas, cron, journal, handle_new_user, ordre des triggers, profil initial user et absence de conflits. Contrôler les ACL, RLS, colonnes et restrictions de reversement après chaque étape. Ne transférer aucune donnée. Ne jamais lancer test.sql sur Principal.

## Finalisation sur Test

3. 20261217151957_auth01_guard_roles impose user et contrôle la preuve serveur différée.
4. 20261217152028_auth01_profile_journal résout la dépendance du journal de création de profil.

Pour Principal uniquement, les quatre opérations Test sont regroupées dans deux fichiers sous security/auth01/principal. 01-auth01-atomic.sql réunit les étapes 1 et 2. 02-auth01-roles.sql réunit les étapes 3 et 4. Vérifier les empreintes dans preuves/principal.sha256 et contrôler au préalable que handle_new_user est toujours compatible. Vérifier les dépendances des anciennes applications et l’absence de création légitime reposant sur le rôle demandé côté client. Ne pas réexécuter ces fichiers sur Test. Ne pas ouvrir le parcours avant validation des deux scripts. Autorisation distincte requise.
