# Architecture Android

- `Surveillance.kt` porte les règles et les transitions des chronomètres. Le moteur reçoit l'heure monotone pour permettre les tests sans horloge système.
- `SurveillanceViewModel` sérialise les transitions dans un `StateFlow` partagé à l’échelle de l’application. Compose affiche cet état et utilise Jetpack Navigation.
- `SurveillanceStore` enregistre un instantané versionné via DataStore. Au retour après disparition du processus, un engagement est mis en pause et une confirmation de reprise est demandée. Les durées hors session sont estimées à partir de l'horloge monotone si le démarrage Android est le même.
- `SurveillanceService` démarre au premier plan quand un engagement est lancé depuis l’interface. La notification permet de retrouver l’alerte et de couper les signaux. Le verrou CPU borné est renouvelé uniquement pendant un engagement actif et libéré lors de la pause ou de l’arrêt.
- `AlertSignals` produit des signaux sonores, vibratoires et lumineux bornés et libère les ressources à l’arrêt de la coroutine.
- `Report.kt` compose et enregistre le rapport PDF sur l'appareil.

L'instantané DataStore convient à ce prototype et inclut l'historique. La conception de livraison prévoit de déplacer l'intervention et le journal dans Room et d'y tester les transactions de déclenchement.
