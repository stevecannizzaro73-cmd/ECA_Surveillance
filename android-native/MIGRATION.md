# Migration de la PWA

La référence est ECAir 3.0.0 au commit 422379e. Le projet web reste à la racine.

| Domaine | État Android |
|---|---|
| Données générales, équipe, porteurs, saisie des pressions | Port initial Compose |
| Chronomètres et seuils d’alarme | Kotlin, horloge monotone, trois seuils et pression critique à 95 bar |
| Historique, acquittement et contrôle manuel | Port initial, avec instantané des pressions |
| Rapport de surveillance | PDF natif, à comparer à la PWA sur des dossiers réels |
| Données locales | DataStore pour cette version. Import des données PWA et Room à réaliser |
| Son et vibration | Signaux locaux bornés. Choix de sonneries détaillé, focus audio et scénarios d'interruption à réaliser |
| Flash, notifications et arrière-plan | Impulsions de flash facultatives, notification persistante et service au premier plan intégrés. Modes configurables et validation sur appareil à réaliser |

La prochaine étape de parité couvre les réglages globaux d’équipe, le détail des jauges et l’édition des contrôles. Un transfert de données navigateur nécessite une procédure explicite d’export/import.
