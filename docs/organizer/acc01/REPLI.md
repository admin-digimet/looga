# Repli

Revenir au code applicatif dfa947b après contrôle des changements ultérieurs. Maintenir fermées les actions de suppression et les intégrations SMS. Si nécessaire, révoquer transactionnellement EXECUTE de service_role sur public.acc01_personal(uuid,uuid,text,jsonb) et public.acc01_security(uuid,uuid,text). Conserver le schéma, les photos privées et le journal. Ne supprimer aucune donnée métier et ne pas réutiliser les anciennes politiques avatars.

Recontrôler login, compte historique, paramètres, absence de droit direct et gel financier. Un retour de code ne restaure ni un mot de passe, ni une adresse Auth, ni une session révoquée. Les corrections d’identité requièrent les mécanismes officiels Auth. Aucune restauration distante n’a été exécutée.
