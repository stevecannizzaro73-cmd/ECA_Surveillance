# APK de test (tablette / téléphone Android)

Coque Android minimale qui affiche le prototype web (`web/dist/index.html`) en plein écran,
hors ligne. Sert uniquement aux essais du prototype sur appareil (décision D-31).
**Ce n'est pas l'application native finale** (phase 3, D-14).

Ce que la coque ajoute au prototype (objet JavaScript `ECAAndroid`, voir `web/src/platform/android.ts`) :

- alarme jouée par Android sur le canal **alarme** : volume au maximum (sauf écouteurs), audible en mode silencieux, avec vibreur et flash (`Alarmes.kt`) ;
- surveillance active écran verrouillé ou dans une autre app : service de premier plan (`Notifications.kt`) ;
- notifications de secours programmées, qui sonnent même si l'app est fermée ;
- écran maintenu allumé tant qu'une équipe est à surveiller ;
- journal PDF : menu Partager d'Android (mail…) ou enregistrement dans « Téléchargements » ;
- bouton Retour neutralisé (évite de quitter la surveillance par erreur).

Limites : « Ne pas déranger » peut couper l'alarme selon ses réglages ; les notifications de secours sont perdues
si l'appareil redémarre ; certaines marques limitent les apps en arrière-plan (à essayer sur la tablette réelle).

## Construction

Automatique : `.github/workflows/android-test.yml` construit l'APK à chaque modification de
`web/` ou `android-test/` et le publie en pré-version GitHub `apk-test-vX.Y.Z`.

En local (Android SDK requis) :

```bash
cd web && npm ci && npm run build && cd ..
mkdir -p android-test/app/src/main/assets && cp web/dist/index.html android-test/app/src/main/assets/
cd android-test && gradle assembleDebug
```

## Essai automatique

`essai/emulateur.mjs` installe l'APK sur un Android virtuel et vérifie : « Porteur 2 », alarme écran éteint,
volume, rappel de 2 min, notification de secours et reprise de l'engagement.
Il vérifie aussi l'affichage aux dimensions d'une tablette Samsung de 11 pouces, en portrait et en paysage.

Installation sur la tablette : [docs/INSTALLATION_TABLETTE_SAMSUNG.md](../docs/INSTALLATION_TABLETTE_SAMSUNG.md).
