# Supabase Test

1. 20261217145923_auth01_atomic_organizer correspond à security/auth01/signup.sql.
2. 20261217150010_auth01_journal_resolution correspond à security/auth01/journal.sql.

Appliquer ensemble dans cet ordre avant tout raccordement. Le premier script ajoute le téléphone privé non vérifié à acc01.personal, le code pays à org07.profile, les intentions et preuves de consentement privées, la tâche de nettoyage et le déclencheur de création. Le second corrige la résolution de public.journal depuis le déclencheur historique de journalisation. Le schéma public ne doit pas accorder CREATE aux clients.

Pour Principal, obtenir une autorisation AUTH01 distincte. Vérifier historique, droits des schémas, cron, journal, handle_new_user, ordre des triggers, profil initial user et absence de conflits. Contrôler les ACL, RLS, colonnes et restrictions de reversement après chaque étape. Ne transférer aucune donnée. Ne jamais lancer test.sql sur Principal.
