# Matrice comparative REGIS 500 / ECA Surveillance

Version 0.1 — 18.12.2026 — **document de travail, non validé.**

## Sources consultées

| Réf. | Source | Contenu |
|---|---|---|
| S1 | Dräger, fiche article R54993 — <https://www.draeger-mo.com/en/artnr/r54993/drager-regis-r-500> | Description commerciale REGIS 500 |
| S2 | Dräger, fiche produit REGIS 300 et 500 (9041428, EN) — <https://www.poseidonms.com/wp-content/uploads/2024/01/regis-300-and-500-pi-9041428-en-master.pdf> | Caractéristiques, numéros d'article |
| S3 | Dräger, page produit REGIS 300/500 — <https://www.draeger-mo.com/en/products/safety-equipment/breathing-protection-equipment/drager-breathing-apparatus/drager-regis-r-300-and-500/groups/g+c+p+a+view> | Comparatif 300 / 500 |
| S4 | Manuel REGIS **300** (ECB) — <https://www.noe122.at/atemschutz/handbuch-atemschutz%C3%BCberwachung-regis-300.pdf> | Acquittement, batterie, test — **modèle 300, pas 500** |
| S5 | Fiche produit allemande 9041405 — <https://foppa.ch/wp-content/shopbilder/regis-300-und-500-pi-9041405-de-de.pdf> | Identifiée, non encore analysée |

**Manquant : le mode d'emploi officiel du REGIS 500** (Gebrauchsanweisung). Sans lui, le comportement
exact des signaux, de l'acquittement et de la batterie du 500 reste **non confirmé**. Voir Q-01.

## Ce que la documentation dit du REGIS 500 (faits documentés)

- Surveille **3 équipes simultanément**, **3 porteurs maximum par équipe** (S1, S2, S3).
- **Fiches de codage** (plugs) : l'insertion règle automatiquement la durée **entre 25 et 120 min** et
  **démarre le décompte** (S1, S3). Fiche rouge = APR standard/courte durée, **25 min** (R 54 996) ;
  fiche bleue = longue durée / circuit fermé, **120 min** (R 54 997) (S2).
- Alarmes : **1/3 et 2/3** du temps (formulées pour le répétiteur, commun 300/500) ; **REGIS 500 en plus :
  mi-temps, puis 10, 5 et 0 min restantes** (S1, S2, S3).
- **Fin de durée : bip continu**, la **LED de l'équipe clignote** pour l'identifier (S2, S3).
- Grand écran rétroéclairé (sur appui), **horloge** intégrée (S3).
- Fiche papier sur pince : nom du porteur, pression de départ, réserve d'air, heures de début/fin, lieu (S2).
- **Étiquettes nominatives** à mousqueton ; la **couleur indique le type d'APR** (S1, S2).
- **Répétiteur d'alarme externe** optionnel (R 54 994 + émetteur R 54 995), portée **jusqu'à 40 m** (S2).
- 24 × 23 × 5,8 cm, 0,9 kg (S2).

## Ce qui n'est PAS documenté pour le 500 (à confirmer)

Acquittement, motifs sonores exacts, comportement après zéro (le REGIS 300 continue en négatif jusqu'à −99 min, S4),
alimentation et autonomie (REGIS 300 : pile 9 V, ~2 ans, alerte « Battery Low » = 2 h restantes, S4),
pressions intermédiaires, secteurs, fonction de test.

## Matrice

Légende état : ✅ prototype web · 🟡 partiel / simulé · ⬜ non commencé · ❓ à définir

| # | Fonction | REGIS 500 (documenté) | Source | Équivalent ECA Surveillance | État | Validation métier | Méthode de test |
|---|---|---|---|---|---|---|---|
| 1 | Nombre d'équipes | 3 simultanées | S1–S3 | 2 affichées, ajout jusqu'à 6 (provisoire) | ✅ | Q-04 capacité réelle | Test auto + essai ergonomique 4/6 équipes |
| 2 | Porteurs par équipe | 3 max | S1–S3 | 2 par défaut, 3e ajoutable | ✅ | Q-03 doctrine VD | Test auto |
| 3 | Sélection de la durée | Fiche de codage rouge 25' / bleue 120' | S2 | Profil unique « Standard » 30 min (Steve) ; longue durée non utilisée | ✅ | ✅ Q-05 | Test auto (durées) |
| 4 | Démarrage | Insertion de la fiche = démarrage | S1 | Bouton DÉMARRER à appui maintenu (1,2 s) | ✅ | Q-02 infos obligatoires | Test auto + essai gants |
| 5 | Décompte | Temps restant affiché | S1 | Restant géant + écoulé + heure de départ | ✅ | — | Test auto, comparaison chronomètre |
| 6 | Alarme 1/3 | Oui (répétiteur) | S2 | Intermédiaire | ✅ | Q-06 | Test auto (8:20 pour 25') |
| 7 | Alarme mi-temps | Oui (500) | S2 | Intermédiaire | ✅ | Q-06 | Test auto |
| 8 | Alarme 2/3 | Oui (répétiteur) | S2 | Intermédiaire | ✅ | Q-06 | Test auto |
| 9 | 10 / 5 min restantes | Oui (500) | S2 | Intermédiaires | ✅ | Q-06 | Test auto |
| 10 | Fin du temps (0) | Bip continu + LED équipe | S2 | Alarme critique persistante, son continu, carte en alarme | ✅ | Q-06, Q-07 | Test auto + essai bruit |
| 11 | Après zéro | Non documenté (300 : négatif) | S4 | Dépassement affiché « +mm:ss », alarme ouverte jusqu'à la sortie | ✅ | Q-08 | Test auto |
| 12 | Acquittement | Non documenté (300 : appui bref) | S4 | ACQUITTER par équipe (96 px) ; coupe le son de cette équipe seulement | ✅ | Q-07 | Test auto multi-équipes |
| 13 | Identification de l'équipe en alarme | LED clignotante | S2 | Carte encadrée, motif, icône, bandeau global, puce dans la barre d'équipes | ✅ | — | Essai < 3 s |
| 14 | Identité porteurs | Étiquette + fiche papier | S2 | Saisie nom + répertoire local + anti-doublon | ✅ | Q-09 format identité | Test auto doublon |
| 15 | Type d'APR | Couleur de l'étiquette | S1 | Profil de l'équipe (type par porteur à étudier) | 🟡 | Q-05 | — |
| 16 | Pression de départ | Fiche papier | S2 | Clavier XXL, obligatoire avant démarrage (hypothèse) | ✅ | Q-02, Q-10 | Test auto |
| 17 | Pressions intermédiaires | Non documenté | — | CONTRÔLE : saisie, horodatage, âge affiché | ✅ | Q-10 | Test auto |
| 18 | Heures début / fin, lieu | Fiche papier | S2 | Journal automatique ; lieu facultatif (phase 2) | 🟡 | — | Test auto journal |
| 19 | Secteur / mission | Non documenté | — | Champs facultatifs | ✅ | Q-02 | — |
| 20 | Sortie | Non documenté pour le 500 | — | SORTIE à appui maintenu, sortie partielle, pression finale facultative | ✅ | Q-08 | Test auto |
| 21 | Répétiteur externe 40 m | Option | S2 | Vibration + flash + son de l'appareil ; répétiteur futur (montre/2e appareil) à étudier | ⬜ | Q-12 besoin réel | Essai terrain |
| 22 | Éclairage écran | Rétroéclairage sur appui | S3 | Écran maintenu allumé pendant engagement ; mode jour / nuit | 🟡 | — | Essai nuit / soleil |
| 23 | Horloge | Intégrée | S3 | Heure dans l'en-tête | ✅ | — | — |
| 24 | Batterie | Non documenté (300 : alerte 2 h) | S4 | Niveau affiché ; alertes faible/critique en natif | 🟡 | Q-13 seuils | Essai décharge |
| 25 | Test de fonctionnement | Non documenté (300 : test via boutons) | S4 | TESTER LES ALARMES + panneau de contrôle + confirmation perçue | 🟡 | Q-11 conditions minimales | Essai bruit réel |
| 26 | Robustesse physique | Boîtier, protections caoutchouc | S1 | Dépend de la tablette (coque, IP) | ❓ | Q-14 matériel | — |

**Écart volontaire (D-19)** : ECA Surveillance applique les temps vaudois fournis par Steve (10, 20, 30 min) au lieu des seuils REGIS 500 des lignes 6 à 10 (1/3, mi-temps, 2/3, 10 et 5 min restantes).

## Améliorations proposées (n'existent PAS sur le REGIS 500)

Clairement séparées des fonctions reprises : prochaine échéance affichée, barre de progression avec
échéances, journal chronologique, anti-double-engagement, sortie partielle, pressions intermédiaires horodatées,
détection d'incohérence d'horloge, vibration et flash de l'appareil, mode nuit, ajout d'équipes au-delà de 3,
rapports futurs, intégration future avec la mobilisation.

**Aucune équivalence fonctionnelle complète n'est revendiquée avant les essais comparatifs (phase 4).**
