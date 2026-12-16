# Synchronisation du 16 décembre 2026

Principal `pqecuknwvwgdjjemfyjk` et Test `qkmfnrwqjmecpkgbjfjk`. Sources de develop au commit 00f8f31b5542a699e64c015fde0bfacd2e2e1884, sous security/acc01. Les empreintes MD5 des scripts Git correspondent aux instructions enregistrées dans les deux historiques.

Migration | Source | Test | Principal
---|---|---|---
acc01_private_personal_profile | personal.sql | 20261216163719 | 20261216171136
acc01_staff_sessions_and_closure_review | access.sql | 20261216163925 | 20261216171200

## Contrôles

Principal ne contenait ni schéma, ni bucket, ni migration ACC01. ORG04 à ORG07 présents, colonnes des dépendances contrôlées concordantes. Première étape validée avec personal, limits, acc01_personal et le bucket. La seconde a remplacé cette fonction et ajouté activity, son index et acc01_security.

[Empreintes et contrôles](preuves/sync-principal.json). Les clés beforeFull, middle et afterFull décrivent Principal avant, entre et après les migrations. Les empreintes acc.* concordent avec testFull après application, y compris colonnes, contraintes, index, propriétaires, droits et fonctions. Aucun trigger applicatif ou politique sur les trois tables privées. RLS forcée, schéma réservé à postgres. Pour les fonctions, les trois indicateurs après le MD5 représentent EXECUTE pour anon, authenticated et service_role. Seul le dernier est vrai. Deux appels en lecture avec UUID aléatoires sans session ont été refusés sous service_role, transaction annulée.

Le serveur doit établir l’identité et la session. Les fonctions vérifient leur association et le profil actif, limitent les champs modifiables et les opérations au compte visé. Aucun droit de tableau de bord ajouté. Nom complet composé côté application. Date et référence photo séparées de profiles, dont la lecture historique est plus large. Bucket acc01-photos privé, WebP uniquement, 5 242 880 octets. Chemin par utilisateur géré par le serveur. Les règles historiques avatars, larges pour les utilisateurs connectés, restent distinctes et inchangées. Aucun essai réel de photo ni de changement Auth.

Les sept empreintes existing.* restent inchangées sur Principal aux trois étapes. Les différences globales préexistantes entre environnements sur fonctions, index et droits/RLS hors ACC01 restent hors périmètre. Ce contrôle structurel ne certifie pas les parcours ORG, CAT, FIN, LOC, CV ou DF.

Aux trois étapes, org04_payout_stop, org04_payout_update et org04_payout_delete actifs appellent payout_closed qui lève 42501. RLS active, aucune écriture INSERT, UPDATE, DELETE ou TRUNCATE pour service_role sur payout_requests. Aucune transaction financière. Aucun changement GeniusPay, MFA Back Office, SMS, justificatifs ou suppression. Maintenir ces ouvertures interdites. Confidentialité visuelle et 2FA Organizer reportée.

## Previews READY du commit applicatif

- https://looga-back-office-j6vb4j2dg-digi-met.vercel.app/ — HTTP 200
- https://looga-webapp-fq7udv2jk-digi-met.vercel.app/ — HTTP 200
- https://looga-organizer-5z5nc548e-digi-met.vercel.app/account — HTTP 200
- https://looga-organizer-5z5nc548e-digi-met.vercel.app/settings — HTTP 200
- https://looga-organizer-5z5nc548e-digi-met.vercel.app/auth/personal — HTTP 200

Accès via Vercel sans compte Looga. Connexion proposée sur les routes Organizer. Ni la cible effective des variables privées ni la persistance authentifiée ne sont certifiées.

## Repli

En cas d’incident, suspendre les écritures ACC01 côté application et revenir à la version compatible. Si nécessaire, retirer dans une transaction contrôlée EXECUTE à service_role sur public.acc01_security(uuid,uuid,text) puis public.acc01_personal(uuid,uuid,text,jsonb). Vérifier les refus et le gel financier. Conserver tables, données, historique et bucket. Corriger par migration additive validée sur Test avant de rétablir les droits. Aucune sauvegarde distante créée ni donnée transférée.
