# Calculs et arrondis

Pour chaque billet de prix entier P, le serveur calcule les frais acheteur arrondis de P × 0,02 et la commission arrondie de P × 0,08. Les deux montants sont indépendants.

| Prix | Frais | Total | Commission | Net organisateur | Brut Looga |
| --- | --- | --- | --- | --- | --- |
| 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| 25 | 1 | 26 | 2 | 23 | 3 |
| 10 000 | 200 | 10 200 | 800 | 9 200 | 1 000 |

Le total d'une ligne multiplie les montants unitaires par la quantité. Le revenu brut Looga est la somme des frais et de la commission. Les montants historiques ne sont pas recalculés. Le devis Webapp est vérifié côté serveur et les simulations ne constituent aucune écriture financière.
