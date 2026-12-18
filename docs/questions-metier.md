# Questions métier

Questions à valider par Steve et, si nécessaire, par les responsables compétents.
Les questions sont regroupées par étape : **ne traiter que le lot de l'étape en cours.**

Statut : ❓ ouverte · ✅ répondue (réponse recopiée ici et dans le registre des décisions)

## Lot 1 — à valider maintenant (design et prototype)

| ID | Question | Pourquoi | Hypothèse du prototype |
|---|---|---|---|
| Q-01 | Pouvez-vous fournir le **mode d'emploi officiel du REGIS 500** (PDF), et les éventuels documents vaudois sur la surveillance PR (règlement, fiche réflexe, support de cours) ? Fichiers à déposer dans `docs/sources/` (ex. `regis500-mode-emploi.pdf`). | Confirmer acquittement, signaux, comportement après zéro. Ne rien inventer. | — |
| Q-02 | Quelles informations sont **obligatoires avant de démarrer** un engagement ? (nom, pression, mission, secteur, type d'APR…) | Équilibre rapidité / sécurité. | Nom + pression de départ pour chaque porteur inscrit ; mission et secteur facultatifs. |
| Q-03 | Combien de porteurs par équipe selon la doctrine vaudoise (2 ? 3 possibles) ? | Mise en page des cartes. | 2 par défaut, 3e ajoutable. |
| Q-05 | Quels **profils APR** sont réellement utilisés dans le canton (appareils, durées de surveillance) ? | Remplacer les fiches de codage. | 25 min et 120 min (valeurs Dräger). |
| Q-06 | Quelles **alarmes intermédiaires** sont exigées : toutes celles du REGIS 500 (1/3, 1/2, 2/3, 10, 5, 0 min) ou une partie ? | Éviter trop d'alarmes (fatigue) ou trop peu. | Toutes, comme le REGIS 500. |
| Q-07 | Que doit faire le surveillant à une alarme intermédiaire : acquitter seulement, ou acquitter **puis** effectuer un contrôle radio des pressions ? | Définit l'état « Contrôle attendu ». | Acquitter → « Contrôle attendu » jusqu'à la saisie du contrôle. |
| — | **Quelle proposition de design (A, B, C) préférez-vous ?** | Choix de la base de la phase 2. | Recommandation : B + alarmes en style C. |

## Lot 2 — avant la version web fonctionnelle (phase 2)

| ID | Question | Hypothèse |
|---|---|---|
| Q-04 | Nombre maximal d'équipes réaliste pour un surveillant ? | 6 (REGIS : 3) |
| Q-08 | Procédure de sortie : la pression finale est-elle obligatoire ? Sortie partielle autorisée ? Que se passe-t-il au dépassement du temps ? | Pression finale facultative ; sortie partielle possible. |
| Q-09 | Format d'identité : nom + prénom ? matricule ? | Nom libre. |
| Q-10 | Plage de pressions plausibles et règle de contrôle (ex. retour à X bar) ? | Saisie 0–450 bar, aucune règle de retour appliquée. |
| Q-11 | Conditions minimales pour une surveillance opérationnelle (son audible confirmé ? vibration ?) et **procédure de secours** (montre, REGIS, papier) ? | Non définies : état dégradé affiché. |

## Lot 3 — avant Android (phase 3)

| ID | Question |
|---|---|
| Q-12 | Le répétiteur externe du REGIS est-il utilisé ? Faut-il un équivalent (2e appareil, montre) ? |
| Q-13 | Seuils de batterie faible / critique pour l'engagement ? |
| Q-14 | Quelles tablettes et smartphones seront utilisés (modèle, version Android, coque, gants) ? |
| Q-15 | Durée de conservation des données d'engagement et accès autorisés ? |
| Q-16 | Ressources officielles ECA : logo vectoriel (SVG/PDF), police institutionnelle, pictogrammes. À déposer dans `assets/eca/`. |
