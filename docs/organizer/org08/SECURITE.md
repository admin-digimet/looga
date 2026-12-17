# Isolation

ORG04 vérifie le lien session et acteur. Les destinataires doivent rester actifs et rattachés. Les agents reçoivent uniquement des messages de mission génériques, de sécurité et Looga. Aucun montant, lieu privé, jeton, note interne ou code OTP dans les messages automatiques. Les destinations sont limitées à des routes internes qui réappliquent leurs propres contrôles.

Les huit tables privées sont sous RLS forcée. Le signal ne donne aucun droit d’écriture aux clients. Contrôle Test des trois triggers financiers, empreinte de payout_closed inchangée et aucun droit direct de service_role sur les opérations financières de payout_requests. Aucun changement GeniusPay ou MFA.
