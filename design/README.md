# Prototypes et système de design

Ouvrir `index.html` avec un navigateur. Le fichier embarque le HTML, le CSS et le JavaScript. Aucun serveur ni réseau requis. Les entrées de démonstration restent en mémoire jusqu’au rechargement.

| Proposition | Tablette | Smartphone | Évaluation à confirmer |
|---|---|---|---|
| A · Tableau | Cartes compactes, trois colonnes lorsque la largeur le permet | Une colonne | Vue d’ensemble plus dense, cibles standard |
| B · Deux cartes | Deux colonnes équilibrées | Une colonne | Point de départ pour valider la lecture et la saisie |
| C · Commandes XXL | Deux colonnes, chiffres et commandes agrandis | Une colonne, commandes agrandies | Meilleure cible tactile attendue, plus de défilement |

Chaque version permet d’engager en un geste, de déclencher une alarme de démonstration en un geste, de l’acquitter puis de la résoudre en deux gestes distincts, et d’ajouter une équipe en un geste. Ces comptages concernent la maquette, sans préjuger des contrôles d’engagement réels.

## Système provisoire

Fond jour `#EEF1F5` (238, 241, 245), texte `#162332` (22, 35, 50), commande `#123650` (18, 54, 80), accent `#AE1733` (174, 23, 51), nuit `#101923` (16, 25, 35). Typographie système embarquée par l’appareil, chiffres tabulaires, espacements usuels 8/12/16 px. Cibles de 48 px et de 68 px pour les commandes C. Libellés et encadrements distinguent les états sans dépendre de la seule couleur. Le symbole typographique ECA est un emplacement provisoire.

Le site [ECA Vaud](https://www.eca-vaud.ch/) a répondu HTTP 403. Palette, typographie et symbole sont des choix de prototype. Les boutons, pictogrammes, contrastes, espacements, logo et hiérarchie du site restent à documenter depuis une copie accessible ou une charte officielle. ECASmoke était absent du workspace et son interface reste à comparer.

## Scénario de test

Ouvrir le fichier, sélectionner une des trois propositions et essayer les profils Tablette et Smartphone. Engager les deux équipes à des instants différents. Simuler les deux alarmes, acquitter puis résoudre une seule alarme et vérifier que l’autre reste visible. Ajouter une troisième équipe, basculer en mode nuit, puis terminer l’engagement résolu et vérifier l’historique. Refaire le parcours en mode avion.
