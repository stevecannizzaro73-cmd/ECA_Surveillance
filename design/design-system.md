# Système de design ECA Surveillance

Version 0.1 — 18.12.2026. Implémentation : `web/src/styles/tokens.css`.

## Sources

- **Charte logo ECA 2024** (PDF officiel, eca-vaud.ch/files/202303/Charte-ECA_logo_2024-28-11-2024.pdf) : couleurs, règles du logo.
- Site eca-vaud.ch : analyse limitée (contenu chargé dynamiquement ; police et styles non lisibles depuis notre environnement).
- ECASmoke : **non accessible** depuis ce dépôt ; cohérence à vérifier si Steve donne accès (lecture seule).

## Couleurs institutionnelles (officielles)

| Nom | Pantone | RGB | HEX | Usage dans l'app |
|---|---|---|---|---|
| Rouge ECA | 485 C | 228 40 52 | `#E42834` | Logo / marque uniquement |
| Gris ECA | 425 C | 97 96 101 | `#616065` | Textes secondaires, état « Disponible » |
| Blanc | — | 255 255 255 | `#FFFFFF` | Fonds mode jour |
| Noir | — | 0 0 0 | `#000000` | Texte |

**Logo** : symbole triangle + « ECA » + « Prévenir Secourir Assurer », éléments indissociables ;
taille minimale 25 mm (sans descripteur en dessous) ; version négative sur fond rouge ; ne pas
déformer, recolorer ou séparer. Le prototype affiche un **emplacement « ECA »**, pas le logo :
le fichier vectoriel officiel est à fournir (Q-16).

**À valider avec l'ECA** : police institutionnelle, pictogrammes officiels, droit d'usage du logo
dans une application opérationnelle.

## Couleurs d'état (proposition)

Jamais la couleur seule : chaque état = **couleur + pictogramme + libellé en majuscules**.

| État | Pictogramme | Jour | Nuit |
|---|---|---|---|
| Disponible | cercle vide | `#6B6B72` | `#8D8D96` |
| En préparation | crayon | `#0B5CAD` | `#4F9CF0` |
| Engagée | triangle « lecture » plein | `#137A3E` | `#3FBF6F` |
| Contrôle attendu | chronomètre | `#B36B00` | `#F0B000` |
| Alarme intermédiaire | triangle d'avertissement | `#E07800` | `#FF9A1F` |
| Alarme critique | triangle + **motif hachuré** + bordure 6 px | `#C8001A` | `#FF3347` |
| En retrait | flèche retour | `#5B3FB5` | `#A58BFF` |
| Sortie confirmée | coche | `#2F2F35` | `#5C5C66` |
| Défaillance système | bandeau noir/blanc inversé | `#000` | `#FFF` |

Le rouge critique est distinct du rouge ECA (décision D-08).

## Typographie

Inter (OFL), embarquée, sous-ensemble latin. **Chiffres tabulaires** (largeur constante) pour tous les
chronomètres. Chronomètre : taille proportionnelle à la carte (jusqu'à ~220 px). Libellés d'état en
majuscules grasses. Proposition A : chiffres à chasse fixe type afficheur.

## Zones tactiles

| Jeton | Taille | Usage |
|---|---|---|
| `--touch-min` | 56 px | En-tête, commandes secondaires |
| `--touch-main` | 72 px | Commandes principales (objectif 64–80 dp) |
| `--touch-xxl` | 96 px | ACQUITTER, commande unique en mode terrain |
| Touches du clavier | 80 px | Saisie des pressions |
| `--gap-touch` | 12 px | Espace minimal entre deux commandes |

Commandes protégées : **appui maintenu 1,2 s** avec remplissage progressif (D-06). Aucune action
importante par balayage.

## Alarmes visuelles

Carte encadrée (6 px), motif, pictogramme, motif d'alarme en texte, bouton ACQUITTER 96 px ;
pulsation lente (≤ 1 Hz, désactivée si « réduire les animations ») ; pas de modale ; indicateur
global dans l'en-tête ; bandeau d'alarme au-dessus de toute fiche ouverte.

## Modes jour / nuit

Jour : contraste maximal pour le plein soleil. Nuit : fond quasi noir, pas de blanc pur, couleurs
d'état éclaircies pour rester distinctes.

## Les trois propositions

- **A — Tableau numérique type REGIS** : colonnes, voyant LED, afficheur LCD, étiquettes jaunes.
- **B — Deux grandes cartes** : bandeau d'état coloré, chronomètre géant, barre d'échéances, pressions.
- **C — Terrain XXL** : bord d'état épais, état et chronomètre très grands, une commande principale 96 px.

Comparaison interactive : ouvrir le prototype (page d'accueil).
