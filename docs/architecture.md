# Architecture technique

## Prototype web (`web/`)

```
web/src/
  core/          logique métier PURE (aucun React, aucun DOM)
    types.ts       modèle : Session, Team, Wearer, Alarm, Profile, JournalEvent
    profiles.ts    profils APR et seuils (hypothèses REGIS 500)
    engine.ts      fonctions pures : préparer, démarrer, tick (alarmes), acquitter,
                   contrôle, retrait, sortie (partielle), libérer, vitesse démo
    engine.test.ts tests unitaires (vitest) — à reproduire en Kotlin
    scenarios.ts   scénarios de démonstration (données fictives)
    persistence.ts stockage local (localStorage → IndexedDB en phase 2)
  platform/
    feedback.ts    sorties : son (Web Audio), vibration, écran allumé, batterie
  ui/              React : Board (instance d'application), TeamCard (A/B/C),
                   fiches (préparation, contrôle, sortie, test, journal, réglages),
                   ComparePage
  styles/          tokens.css (système de design), app.css
```

Flux : l'interface appelle une fonction du moteur → nouvelle `Session` → sauvegarde immédiate →
les sorties matérielles se calent sur `soundLevel(session)`. Une horloge (250 ms) appelle `tick`, qui
recalcule le temps à partir des références et déclenche les seuils non encore émis. Le même
composant `Board` sert à l'application plein écran et aux aperçus de la page de comparaison
(disposition calculée selon la taille de son conteneur).

Build : `vite-plugin-singlefile` → `web/dist/index.html` unique (≈ 350 Ko, police incluse), utilisable
hors ligne en ouvrant simplement le fichier. Limites du navigateur : pas de flash, pas de contrôle du
volume ni de la sortie audio, pas d'exécution garantie en arrière-plan.

## Application iPhone (`ios/`, essais)

- Swift / SwiftUI, iOS 16+, aucune dépendance. `Core` (moteur pur, porté du web), `Platform` (son, vibration,
  notifications, horloge, enregistrement, PDF), `UI`, `Tests` (cas du web + cas iPhone).
- Temps : heure murale contrôlée par `CLOCK_MONOTONIC` ; heure modifiée → chronomètres recalés et anomalie signalée ;
  app rouverte après un redémarrage ou un changement d'heure → anomalie signalée.
- Alarme : `AVAudioSession` en lecture + mode arrière-plan audio ; notifications locales aux échéances en secours.
- Volume : curseur système (non officiel), limité à la sortie haut-parleur. Flash : seulement app à l'écran.
- Limites iOS : appel téléphonique prioritaire, notifications muettes en mode silencieux.

## Application Android (phase 3, proposition)

- Kotlin, Jetpack Compose (Material 3, `WindowSizeClass` pour l'adaptatif), Room, Coroutines/StateFlow.
- Modules : `core` (modèle + moteur, pur Kotlin, tests JVM partagés avec les cas du web),
  `data` (Room, migrations testées), `alarm` (service de premier plan + `AlarmManager.setExactAndAllowWhileIdle`
  en filet de sécurité, `AudioAttributes.USAGE_ALARM`, `VibratorManager`, `CameraManager.setTorchMode`),
  `ui` (Compose).
- Temps : `SystemClock.elapsedRealtime()` + heure murale enregistrée ; après redémarrage de l'appareil,
  la référence monotone est perdue → durée marquée « incertaine » et interruption signalée.
- minSdk / targetSdk : à fixer selon le matériel (Q-14) ; cible probable API 26+ / dernière API stable.
- APK générés par GitHub Actions (debug/test) ; APK de production signé hors dépôt (voir SECURITY.md).
