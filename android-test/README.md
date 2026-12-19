# APK de test (tablette / téléphone Android)

Coque Android minimale qui affiche le prototype web (`web/dist/index.html`) en plein écran,
hors ligne. Sert uniquement aux essais du prototype sur appareil (décision D-31).
**Ce n'est pas l'application native finale** (phase 3, D-14).

Ce que la coque ajoute au prototype (objet JavaScript `ECAAndroid`, voir `web/src/platform/android.ts`) :

- bips d'alarme joués par Android sur le canal **alarme** (volume des alarmes mis au maximum au premier bip, audible en mode silencieux) ;
- vibration par le vibreur Android ;
- écran maintenu allumé tant qu'une équipe est engagée ;
- journal PDF : menu Partager d'Android (mail…) ou enregistrement dans « Téléchargements » ;
- bouton Retour neutralisé (évite de quitter la surveillance par erreur).

Limites : pas de service de premier plan (Android peut arrêter l'app en arrière-plan),
pas de flash.

## Construction

Automatique : `.github/workflows/android-test.yml` construit l'APK à chaque modification de
`web/` ou `android-test/` et le publie en pré-version GitHub `apk-test-vX.Y.Z`.

En local (Android SDK requis) :

```bash
cd web && npm ci && npm run build && cd ..
mkdir -p android-test/app/src/main/assets && cp web/dist/index.html android-test/app/src/main/assets/
cd android-test && gradle assembleDebug
```
