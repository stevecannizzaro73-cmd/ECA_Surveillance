# Prototypes et système de design

Ouvrir `index.html` avec un navigateur. Le fichier embarque le HTML, le CSS et le JavaScript. Aucun serveur ni réseau requis. Les entrées de démonstration restent en mémoire jusqu’au rechargement.

| Proposition | Tablette | Smartphone | Évaluation à confirmer |
|---|---|---|---|
| A · Tableau | Cartes compactes, trois colonnes lorsque la largeur le permet | Une colonne | Vue d’ensemble plus dense, cibles standard |
| B · Deux cartes | Deux colonnes équilibrées | Une colonne | Point de départ pour valider la lecture et la saisie |
| C · Commandes XXL | Deux colonnes, chiffres et commandes agrandis | Une colonne, commandes agrandies | Meilleure cible tactile attendue, plus de défilement |

Chaque version permet d’engager en un geste, de déclencher une alarme de démonstration en un geste, de l’acquitter puis de la résoudre en deux gestes distincts, et d’ajouter une équipe en un geste. Ces comptages concernent la maquette, sans préjuger des contrôles d’engagement réels.

## Système provisoire

Le style s’inspire de la capture ECA Vaud fournie pour le projet. Le fond jour est blanc, les surfaces secondaires gris clair `#F2F2F2`, le texte anthracite `#161616` et l’accent rouge `#D51A28`. Arial et Helvetica utilisent les polices locales. Le mode nuit adapte les contrastes et les commandes C conservent une hauteur de 68 px. Chaque état reste identifiable par son libellé. Le triangle et le lettrage de l’en-tête forment un repère provisoire, en attente du fichier de logo autorisé.

L’en-tête reprend la sobriété de la référence, avec un filet gris et une hiérarchie rouge et noire. La palette reste une interprétation visuelle de la capture.

## Scénario de test

Ouvrir le fichier, sélectionner une des trois propositions et essayer les profils Tablette et Smartphone. Engager les deux équipes à des instants différents. Simuler les deux alarmes, acquitter puis résoudre une seule alarme et vérifier que l’autre reste visible. Ajouter une troisième équipe, basculer en mode nuit, puis terminer l’engagement résolu et vérifier l’historique. Refaire le parcours en mode avion.
