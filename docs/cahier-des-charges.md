# Cahier des charges — ECA Surveillance

Version 0.1 — 18.12.2026. Synthèse des instructions générales de Steve (44 sections). Les exigences
marquées **[H]** sont des hypothèses à valider (voir `questions-metier.md`).

## 1. But

Remplacer à terme le tableau Dräger REGIS 500 par une application Android native, hors ligne,
reprenant ses fonctions sous forme numérique, avec une ergonomie de terrain adaptée aux
sapeurs-pompiers vaudois. Usages : interventions, exercices, formations cantonales, entraînements.

Ce n'est **pas** un logiciel administratif : le porteur s'inscrit vite, le surveillant valide, le système suit.

## 2. Exigences générales

| ID | Exigence |
|---|---|
| EG-01 | Application Android native (pas de WebView finale), installable par APK, sans Google Play. |
| EG-02 | Fonctionnement intégral hors ligne : aucun Internet, serveur, compte, abonnement, publicité. |
| EG-03 | Données stockées localement, conservées après mise à jour. |
| EG-04 | Interface en français ; tablette (priorité 10–12" paysage) et smartphone, toutes orientations. |
| EG-05 | Charte graphique ECA ; ressources et polices embarquées. |
| EG-06 | Trois étapes : prototype de design → web fonctionnel → Android natif. |

## 3. Exigences fonctionnelles

| ID | Exigence | Proto V0.0.2 |
|---|---|---|
| EF-01 | Au démarrage : 2 équipes disponibles, sans dossier administratif préalable. | ✅ |
| EF-02 | Ajout d'équipes (grand bouton), capacité max réaliste [H : 6]. Retrait impossible si engagée. | ✅ |
| EF-03 | Carte par équipe : indicatif, état, porteurs, pressions, profil, heure de départ, écoulé, restant, mission, secteur, prochaine échéance, alarmes, commandes. | ✅ |
| EF-04 | États : Disponible, En préparation, Engagée, Contrôle attendu, Alarme, Sortie confirmée (« En retrait » supprimé, D-25) — avec icône + texte, jamais la couleur seule. | ✅ |
| EF-05 | 2 porteurs par défaut, 3e ajoutable [H] ; répertoire local, recherche, anti-double-engagement. | ✅ |
| EF-06 | Clavier numérique XXL ; aucune pression préremplie ; pressions intermédiaires horodatées ; pression inconnue clairement signalée. | ✅ |
| EF-07 | Démarrage simple et protégé contre l'erreur ; retour visuel et sonore. | ✅ |
| EF-08 | Profils APR numériques configurables remplaçant les fiches de codage [H : 25' / 120']. | 🟡 lecture seule |
| EF-09 | Alarmes intermédiaires et finale [H : seuils REGIS 500] ; à zéro, l'équipe ne disparaît pas. | ✅ |
| EF-10 | Alarme multimodale : son, flash, vibration, visuel ; niveaux intermédiaire / critique / défaillance. | 🟡 son + visuel (+ vibration Android Chrome) |
| EF-11 | Gestionnaire d'alarmes centralisé ; acquittement par équipe ; distinction acquittement / résolution / sortie. | ✅ |
| EF-12 | Gestion du volume, détection silencieux / NPD / Bluetooth (Android). | ⬜ phase 3 |
| EF-13 | TESTER LES ALARMES + panneau de contrôle + confirmation de perception. | 🟡 |
| EF-14 | SORTIE protégée, sortie partielle, pression finale, réengagement. | ✅ |
| EF-15 | Journal chronologique ; structures pour rapports futurs (PDF, CSV, JSON). | 🟡 journal |
| EF-16 | Mode formation distinct : bandeau permanent, données séparées, accélération. | 🟡 accélération + bandeau prototype |
| EF-17 | Écran maintenu allumé, plein écran, batterie, mode jour / nuit. | 🟡 |
| EF-18 | Architecture prête pour QR / NFC / import / mobilisation, sans retarder la V1. | ⬜ |

## 4. Exigences de fiabilité

EFi-01 temps par horloge monotone · EFi-02 persistance immédiate · EFi-03 reprise après fermeture,
plantage, redémarrage, mise à jour · EFi-04 détection et signalement des incohérences temporelles ·
EFi-05 rotation sans aucun effet sur les données, chronomètres ou alarmes · EFi-06 aucune durée
reconstruite présentée comme certaine.

## 5. Objectifs ergonomiques (à mesurer)

État général compris en < 3 s · équipe en alarme identifiée immédiatement · commandes courantes en
1–2 manipulations · commandes principales 64–80 dp (critiques 96 dp) · 2 équipes sans défilement
sur tablette · lisible de nuit et en plein soleil · utilisable avec gants compatibles.

## 6. Hors périmètre V1

Rapports PDF/CSV/JSON (V1.1), connexion au système de mobilisation (V1.2), QR/NFC.
