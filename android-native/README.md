# ECAir Android natif

Projet Kotlin et Jetpack Compose indépendant de la PWA. Version de développement. Ouvrir ce dossier dans Android Studio avec le SDK 35 et un JDK 17 ou 21 complet.

## Vérifier et compiler

```sh
./gradlew testDebugUnitTest lintDebug assembleDebug
```

L’APK de développement se trouve dans `app/build/outputs/apk/debug/app-debug.apk`. Pour l’installer, connecte le téléphone avec le débogage USB activé, accepte la connexion sur le téléphone, puis lance `adb install -r app/build/outputs/apk/debug/app-debug.apk`. Le menu **Run** d’Android Studio permet aussi de choisir l’appareil et d’installer l’application.

L’identifiant est `ch.cannizzaro.ecair`. Si une version Capacitor portant cet identifiant est déjà installée et possède une autre signature, Android refusera la mise à jour. Conserve ses données et utilise de préférence un appareil de test distinct pour ce premier essai.

## Distribution signée

Dans Android Studio, ouvre **Build → Generate Signed Bundle / APK**, choisis **Android App Bundle** pour Google Play ou **APK** pour une installation directe, puis sélectionne **release**. Crée ou sélectionne le magasin de clés sur ta machine. Conserve ce fichier, les mots de passe et une sauvegarde chiffrée hors de Git. Une mise à jour exige le même identifiant, une signature compatible et un `versionCode` supérieur. Les builds non signés peuvent être générés avec `./gradlew assembleRelease bundleRelease`.

Le service de premier plan est lancé depuis l’application lors du démarrage ou de la reprise. La permission de notification rend son état et son action de coupure accessibles dans le volet Android. Après un arrêt forcé ou un redémarrage, rouvre ECAir et confirme la reprise. Le type de service `specialUse` nécessite une déclaration et une validation spécifiques si le projet est soumis à Google Play.

Cette version de développement nécessite encore la validation de la surveillance hors écran et des essais matériels avant un usage opérationnel.
