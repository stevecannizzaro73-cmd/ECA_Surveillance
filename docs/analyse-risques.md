# Analyse des risques — version initiale

Version 0.1 — 18.12.2026. Matrice de travail, à compléter avec Steve et les responsables PR.

Échelles : **P** probabilité 1 (rare) – 4 (fréquente) · **G** gravité 1 (mineure) – 4 (atteinte à la vie possible).
Criticité = P × G. Risque résiduel estimé **après** mesures, à confirmer en essai.

| # | Risque | Cause | Conséquence | P | G | Mesures préventives | Mesures compensatoires | Résiduel | Vérification |
|---|---|---|---|---|---|---|---|---|---|
| R01 | Erreur d'identification d'un porteur | Saisie rapide, homonymes, **engagement sans nom (D-20)** | Mauvaise personne recherchée | 3 | 3 | Répertoire, suggestions, anti-doublon ; nom ajoutable après coup (à développer) | Contrôle radio, étiquette physique | Moyen | Test auto doublon, essai |
| R02 | Erreur de pression | Faute de frappe avec gants, **valeur par défaut 300 non corrigée (D-20)** | Mauvaise évaluation de la réserve | 3 | 3 | Clavier XXL, affichage grand format avant validation, plage max, message < 270 bar (D-21) | Contrôles intermédiaires | Moyen | Essai gants |
| R03 | Engagement non enregistré | Oubli de démarrer | Aucune alarme | 2 | 4 | DÉMARRER très visible, état « En préparation » distinct | Procédure : démarrage à l'entrée en zone | **Élevé** | Essai scénario |
| R04 | Chronomètre non démarré / démarré par erreur | Appui accidentel | Alarmes absentes ou fausses | 2 | 3 | Appui maintenu, retour sonore et visuel | Journal | Faible | Test auto + essai |
| R05 | Chronomètre incorrect | Veille, changement d'heure, bug | Alarme trop tardive | 2 | 4 | Temps par référence, horloge monotone, détection d'incohérence | Bandeau d'alerte, moyen de secours | Moyen | Tests auto, essais veille/heure |
| R06 | Mauvais profil APR | Sélection erronée | Échéances fausses | 2 | 4 | Profil affiché sur la carte, 2 boutons seulement | Paramètres verrouillés pendant l'engagement | Moyen | Essai |
| R07 | Alarme non déclenchée | Application tuée, OS restrictif | Dépassement non signalé | 2 | 4 | Service de premier plan (Android), exclusion optimisation batterie | Écran allumé, procédure de secours | **Élevé** | Tests instrumentés |
| R08 | Alarme inaudible / volume insuffisant | Bruit (moteurs, motopompe), volume bas | Alarme non perçue | 3 | 4 | Flux alarme, volume max, son puissant, vibration, flash, alarme visuelle | Test perçu avant engagement | **Élevé** | Essai en environnement bruyant |
| R09 | Son envoyé vers Bluetooth | Casque/véhicule connecté | Alarme inaudible | 2 | 4 | Détection de sortie audio (natif), alerte | Panneau de contrôle | Moyen | Essai Bluetooth |
| R10 | Flash / vibration indisponible | Matériel | Moins de canaux d'alarme | 2 | 2 | Détection et affichage de la limitation | Son + visuel | Faible | Test appareil |
| R11 | Alarme masquée | Fiche ouverte, autre écran | Alarme non vue | 2 | 4 | Pas de modale d'alarme ; bandeau d'alarme au-dessus des fiches ; indicateur global | Son indépendant de l'écran | Faible | Test auto + essai |
| R12 | Acquittement accidentel | Appui involontaire | Son coupé trop tôt | 2 | 2 | Acquittement ≠ résolution ; alarme reste visible | Journal | Faible | Test auto |
| R13 | Plusieurs alarmes simultanées | Plusieurs équipes | Confusion | 3 | 3 | Priorité critique, acquittement par équipe, barre d'équipes | — | Moyen | Test auto multi-équipes |
| R14 | Perte de données | Plantage, stockage plein | Historique perdu | 2 | 3 | Écriture immédiate, alerte d'échec d'écriture | Fiche papier de secours | Moyen | Tests coupure |
| R15 | Panne de tablette / batterie vide / surchauffe | Matériel, froid, soleil | Surveillance interrompue | 2 | 4 | Alerte batterie, mode nuit, recommandations matériel | **Procédure de basculement manuel** | **Élevé** | Essai autonomie |
| R16 | Écran inutilisable (pluie, gants, soleil) | Environnement | Manipulation impossible | 3 | 3 | Grandes cibles, contraste, appui maintenu sans précision | Tablette durcie, stylet | Moyen | Essais terrain |
| R17 | Sortie enregistrée accidentellement | Appui involontaire | Équipe considérée sortie à tort | 2 | 4 | Appui maintenu, sortie par porteur, confirmation visuelle | Journal ; annulation à étudier | Moyen | Essai |
| R18 | Redémarrage / arrêt forcé | OS, utilisateur | Engagement perdu | 2 | 4 | Persistance + reprise au lancement, signalement de l'interruption | Moyen de secours | Moyen | Tests instrumentés |
| R19 | Saturation de l'interface | Trop d'équipes | Lecture lente | 2 | 3 | Capacité max, disposition adaptative | Second surveillant | Moyen | Essai 4/6 équipes |
| R20 | Confusion formation / intervention | Mode formation actif | Données fausses en intervention | 2 | 4 | Bandeau permanent, données séparées, accélération interdite hors formation | — | Faible | Revue |
| R21 | Dépendance excessive à l'application | Confiance aveugle | Abandon des contrôles humains | 3 | 4 | Message « échéance de surveillance ≠ autonomie », pas de pression simulée | Formation, procédure | Moyen | Formation |
| R22 | Journal PDF envoyé par mail | Diffusion de noms de porteurs hors du service | Fuite de données personnelles | 2 | 3 | Aucun envoi automatique, destinataire choisi par l'utilisateur, mention « données fictives » en prototype | Règles de diffusion à définir (Q-15, Q-17) | Moyen | Steve / ECA |

## Conditions préalables à une utilisation opérationnelle (proposition)

1. Validation des profils, seuils et procédures (Q-02 à Q-11).
2. Application Android native avec service de surveillance, testée sur le matériel réel.
3. Test d'alarme perçu réussi au début de chaque engagement, dans le bruit ambiant.
4. Procédure de surveillance de secours approuvée et matériel de secours disponible.
5. Essais comparatifs avec le REGIS 500 (phase 4) et approbation des responsables compétents.
