# Historique des versions

Toutes les évolutions significatives d’ECAir sont consignées dans ce fichier.

Le projet suit le versionnement sémantique :

- `PATCH` (`3.0.1`) pour une correction sans nouvelle fonction ;
- `MINOR` (`3.1.0`) pour une nouvelle fonction compatible ;
- `MAJOR` (`4.0.0`) pour une évolution importante ou incompatible.

## 3.0.0 — 16 août 2026

- extraction de la surveillance ARI dans une application ECAir autonome ;
- reprise des équipes, porteurs, missions, pressions, alarmes et chronomètres ;
- reprise des réglages, de l’historique et du rapport PDF ;
- sauvegarde automatique locale avec validation des données restaurées ;
- configuration PWA pour installation et fonctionnement hors ligne sur Android ;
- centralisation du numéro de version dans `package.json`.


## Refonte — prototype 0.1

- Trois variantes interactives de tableau de surveillance et vues tablette et smartphone.
- Deux équipes initiales, ajout d’équipe, chronomètres fictifs et traitement indépendant des alarmes simulées.
- Cahier des charges, matrice REGIS 500, analyse des risques et registre des décisions initialisés.
