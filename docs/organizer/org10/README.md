# ORG10 — Billetterie avancée

## État

Développement sur feature/org10-advanced-ticketing à partir de 77ec9b3fcb0ac0b877d106066e8f3fa6f08a73b8.

**GO limité** pour la revue et la recette sur Test. **NO GO** pour une clôture complète et la fusion tant que les parcours payants multicatégories, les droits avancés et les capacités journalières transactionnelles ne sont pas opérationnels de bout en bout. Aucun déploiement en production ni changement de Principal.

## Réalisation

Organizer permet de gérer les catégories, leurs avantages, les périodes, la suspension, les limites et les capacités. Les contrôles serveur protègent les changements après émission. La Webapp affiche les offres, les frais, les droits et les états, et propose un panier multicatégories. Les commandes gratuites utilisent une fonction SQL atomique. Les paniers payants avancés disposent uniquement d'une simulation isolée. Les parcours financiers historiques restent en place.

Les droits journaliers, multijours, récurrents et les entrées multiples peuvent être préparés. Leur vente reste fermée tant que Scan et les mécanismes d'occurrences ne garantissent pas leur contrôle. La réservation simulée ne bloque aucun stock réel. Voir BILLETTERIE et RESERVES.

## Validation

RECETTE détaille les tests locaux et SQL Test. SQL décrit les huit migrations additives appliquées sur Test et leur ordre. Principal n'a pas été consulté ni modifié. Les contrôles hébergés et liens exacts sont communiqués dans la demande de fusion et le bilan de livraison. Les captures de preuves sont issues de Chromium avec données synthétiques.

Aucun paiement réel, reversement, changement GeniusPay ou modification des protections ORG04 et FIN01. Les historiques restent intacts.
