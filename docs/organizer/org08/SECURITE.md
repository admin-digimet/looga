# Isolation

ORG04 vérifie le lien session et acteur. Les destinataires doivent rester actifs et rattachés. Les agents reçoivent uniquement des messages de mission génériques, de sécurité et Looga. Aucun montant, lieu privé, jeton, note interne ou code OTP dans les messages automatiques. Les destinations sont limitées à des routes internes qui réappliquent leurs propres contrôles.

Les huit tables privées sont sous RLS forcée. Le signal ne donne aucun droit d’écriture aux clients. Contrôle Test des trois triggers financiers, empreinte de payout_closed inchangée et aucun droit direct de service_role sur les opérations financières de payout_requests. Aucun changement GeniusPay ou MFA.

Principal a refusé les cinq accès sans session valide ou sans habilitation dans preuves/refus.sql. Politique de signal limitée à auth.uid(), aucune permission anonyme sur les RPC. Trois triggers ORG04 actifs liés à payout_closed(), RLS et interdiction DML service_role préservées. Aucun changement du MFA ou de LOC10.
