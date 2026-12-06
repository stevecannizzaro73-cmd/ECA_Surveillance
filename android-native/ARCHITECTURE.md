# Architecture Android

- `Surveillance.kt` porte les règles et les transitions des chronomètres. Le moteur reçoit l'heure monotone pour permettre les tests sans horloge système.
- `SurveillanceViewModel` sérialise les transitions dans un `StateFlow`. Compose affiche cet état et utilise Jetpack Navigation.
- `SurveillanceStore` enregistre un instantané versionné via DataStore. Au retour après disparition du processus, un engagement est mis en pause et une confirmation de reprise est demandée. Les durées hors session sont estimées à partir de l'horloge monotone si le démarrage Android est le même.
- `AlertSignals` produit un signal sonore et vibratoire borné et libère les ressources à l'arrêt de la coroutine.
- `Report.kt` compose et enregistre le rapport PDF sur l'appareil.

L'instantané DataStore convient à ce prototype et inclut l'historique. La conception de livraison prévoit de déplacer l'intervention et le journal dans Room et d'y tester les transactions de déclenchement. Le service au premier plan devra partager les règles et le stockage avec les écrans.
