# Registre des décisions

Chaque décision : contexte, choix, raison, statut. Les décisions **techniques** sont prises par
l'équipe de développement ; les décisions **opérationnelles** restent des hypothèses tant que Steve
ne les a pas validées.

| ID | Date | Type | Décision | Raison | Statut |
|---|---|---|---|---|---|
| D-01 | 18.12.2026 | Technique | Conserver l'application ECAir 3.0.0 existante à la racine, sans la modifier ; le nouveau prototype vit dans `web/`. | Ne rien supprimer sans vérifier son utilité ; ECAir contient des choix utiles (missions, export PDF). | Actif — à revoir avec Steve (ECAir est-elle utilisée ?) |
| D-02 | 18.12.2026 | Technique | Prototype web : React 19 + TypeScript + Vite, CSS natif (sans Tailwind), build en **un seul fichier HTML** autonome. | Ouvrable hors ligne par double-clic, partageable, sans serveur ; CSS natif = jetons de design transposables en Compose. | Actif |
| D-03 | 18.12.2026 | Technique | Moteur métier pur (`web/src/core`), testé, sans dépendance UI ; même modèle prévu en Kotlin. | Exigence de séparation logique / interface ; jeux de tests communs. | Actif |
| D-04 | 18.12.2026 | Technique | Temps calculé depuis des références (`runningSince` + temps accumulé), jamais par incrément ; contrôle de cohérence horloge murale / horloge monotone toutes les 250 ms. | Fiabilité des chronomètres (veille, changement d'heure). | Actif |
| D-05 | 18.12.2026 | Technique | Persistance prototype : localStorage synchrone à chaque action. IndexedDB en phase 2, Room en Android. | Suffisant pour un prototype ; simple. | Provisoire |
| D-06 | 18.12.2026 | Ergonomie | Commandes à conséquence (DÉMARRER, SORTIE, effacement) protégées par **appui maintenu 1,2 s**, sans fenêtre de confirmation. ACQUITTER = appui simple. | Évite les manipulations accidentelles sans geste de précision ni balayage ; compatible gants. L'acquittement doit rester immédiat. | Hypothèse ergonomique à tester |
| D-07 | 18.12.2026 | Ergonomie | La disposition dépend de la **place réellement disponible** (largeur/hauteur), pas du type d'appareil. < 720 px : colonne + barre d'équipes permanente. | Adaptation réelle tablette/smartphone, portrait/paysage, split-screen. | Actif |
| D-08 | 18.12.2026 | Design | Rouge ECA (#E42834) réservé à la marque (logo) ; l'alarme critique utilise un rouge d'état distinct + motif hachuré + icône + texte. | Éviter que l'identité visuelle soit confondue avec une alarme ; jamais la couleur seule. | Proposition à valider |
| D-09 | 18.12.2026 | Design | Police Inter (licence OFL) embarquée, chiffres tabulaires pour les chronomètres. | Charte ECA : police non publiée ; Inter est très lisible et libre. À remplacer si l'ECA fournit sa police. | Provisoire (Q-16) |
| D-10 | 18.12.2026 | Métier | Profils 25' et 120' et seuils 1/3, 1/2, 2/3, 10, 5, 0 min repris **du REGIS 500**, marqués « non validés ». | Seules valeurs documentées. | **Hypothèse — Q-05, Q-06** |
| D-11 | 18.12.2026 | Métier | Démarrage exige nom + pression de départ pour chaque porteur inscrit. | Traçabilité minimale. | **Hypothèse — Q-02** |
| D-12 | 18.12.2026 | Métier | Alarme intermédiaire : acquittement → « Contrôle attendu » jusqu’à la saisie d’une pression pour chaque porteur engagé (contrôle vide ou incomplet : l’état reste). Alarme de fin : reste ouverte (décompte négatif) jusqu'à la sortie. | Distinguer acquittement et résolution. | **Hypothèse — Q-07, Q-08** |
| D-13 | 18.12.2026 | Métier | Capacité provisoire 6 équipes. | REGIS = 3 ; au-delà de 6 la lisibilité sur tablette chute. | **Hypothèse — Q-04** |
| D-14 | 18.12.2026 | Technique | Application finale Android native Kotlin + Jetpack Compose + Room + service de premier plan ; pas de WebView. | Exigence du cahier des charges ; accès son/flash/vibration/volume. | Actif |
| D-15 | 18.12.2026 | Design | **Proposition A (tableau type REGIS) retenue par Steve** comme base de la version web. Points à reprendre lors de l'affinage : lisibilité au soleil de l'afficheur LCD, taille des cibles tactiles, état visible avec gants. | Choix du porteur du projet (familiarité avec le REGIS). Recommandation initiale B non retenue. | **Validé par Steve le 18.12.2026** |
