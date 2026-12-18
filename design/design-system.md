# Système de design ECA Surveillance

Version 0.1 — 18.12.2026. Implémentation : `web/src/styles/tokens.css`.

## Sources

- **Capture d'écran eca-vaud.ch fournie par Steve** (18.12.2026) : référence visuelle principale (fond blanc, mot clé en rouge, blocs rouges arrondis, boutons pilule).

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
déformer, recolorer ou séparer. Le prototype affiche un **logo officiel**, pas le logo :
Logo officiel fourni par Steve le 18.12.2026 (`assets/eca/Logo_ECA_positif_CMJN.jpg`) ; l'en-tête utilise une version PNG transparente sans descripteur (`web/src/assets/eca-logo-compact.png`). Une version vectorielle (SVG/PDF) reste souhaitable pour l'Android.

**À valider avec l'ECA** : police institutionnelle, pictogrammes officiels, droit d'usage du logo
dans une application opérationnelle.

## Couleurs d'état (proposition)

Jamais la couleur seule : chaque état = **couleur + pictogramme + libellé en majuscules**.

| État | Pictogramme | Couleur |
|---|---|---|
| Disponible | cercle vide | `#6B6B72` |
| En préparation | crayon | `#0B5CAD` |
| Engagée | triangle « lecture » plein | `#137A3E` |
| Contrôle attendu | chronomètre | `#B36B00` |
| Alarme intermédiaire | triangle d'avertissement | `#E07800` |
| Alarme critique | triangle + **motif hachuré** + bordure 6 px | `#C8001A` |
| En retrait | flèche retour | `#5B3FB5` |
| Sortie confirmée | coche | `#2F2F35` |
| Défaillance système | bandeau noir/blanc inversé | `#000` |

Le rouge critique est distinct du rouge ECA (décision D-08).

## Typographie

Textes : **Manrope** (OFL), géométrique, proche du site eca-vaud.ch (D-22). Chiffres : **Inter**, chiffres
tabulaires (largeur constante) pour tous les chronomètres. Les deux sont embarquées (sous-ensemble latin). Chronomètre : taille proportionnelle à la carte (jusqu'à ~220 px). Libellés d'état en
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

## Affichage

Un seul affichage standard (mode jour/nuit supprimé à la demande de Steve, D-17) : fond blanc et gris
très clair, texte quasi noir, contraste élevé pour le plein soleil. La lisibilité de nuit sera vérifiée en essai.

## Les trois propositions

- **A — Tableau numérique type REGIS** ✅ retenu, version épurée (D-17) : voyant, numéro, grand décompte sur fond gris clair, étiquettes nominatives neutres, bandeau d'état fin en haut de carte, carte entièrement colorée en alarme.
- **B — Deux grandes cartes** : bandeau d'état coloré, chronomètre géant, barre d'échéances, pressions.
- **C — Terrain XXL** : bord d'état épais, état et chronomètre très grands, une commande principale 96 px.

Comparaison interactive : ouvrir le prototype (page d'accueil).
