# Installer ECA Surveillance sur une tablette Samsung

Pour l'APK de test (`android-test/`), Android 8 ou plus récent. Noms de menus relevés sur les pages d'aide
Samsung le 31.12.2026 ; ils peuvent changer un peu selon la version de la tablette.
**Pas encore essayé sur une vraie tablette Samsung.**

## 1. Autoriser l'installation

1. **Paramètres > Sécurité et confidentialité > Bloqueur automatique** : le désactiver. Il refuse les apps qui ne
   viennent ni du Galaxy Store ni du Play Store, et il est actif d'origine sur les tablettes récentes.
2. Ouvrir le fichier `ECA-Surveillance-test-VX.Y.Z.apk` depuis le navigateur ou « Mes fichiers ».
3. Android demande d'autoriser cette source : accepter, puis revenir et toucher **Installer**.
4. Ouvrir l'app et **accepter les notifications** : sans elles, pas d'alarme de secours.
5. Lire la déclaration juridique, puis **J'ACCEPTE**.
6. Remettre le Bloqueur automatique. Il faudra le désactiver à nouveau pour chaque mise à jour de l'app.

## 2. Empêcher Samsung de mettre l'app en veille

Sans ce réglage, la gestion de la batterie peut arrêter l'app et retarder ou couper une alarme écran verrouillé.

1. **Paramètres > Maintenance de l'appareil > Batterie > Limites utilisation arrière-plan** (sur certaines versions,
   « Batterie » est directement dans Paramètres).
2. **Apps jamais mises en veille auto.** > **+** > choisir l'app > **Ajouter**.
3. Vérifier que l'app n'est ni dans « Applications en veille » ni dans « Applications en veille profonde ».
4. Ne pas utiliser le mode Économie d'énergie pendant une surveillance.

## 3. Essayer avant tout usage

En mode démo ×30 (Réglages), 10 min durent 20 s. En temps réel, faire au moins un essai complet de 30 min.

- [ ] Alarmes de 10, 20 et 30 min : assez fortes dans le bruit ?
- [ ] Alarme avec le son coupé.
- [ ] Alarme avec l'**écran verrouillé**, tablette débranchée, en temps réel.
- [ ] Vibreur et flash, si la tablette en a (beaucoup de tablettes n'en ont pas).
- [ ] Rappel 2 min après l'acquittement de l'alarme de 30 min.
- [ ] Lisibilité en portrait et en paysage, avec les gants.
- [ ] Panneau de contrôle (cloche) : confirmer les essais entendus.

## Sources Samsung

- Bloqueur automatique : <https://www.samsung.com/ch_fr/support/mobile-devices/proteger-ton-appareil-mobile-samsung-galaxy-avec-le-bloqueur-automatique-de-samsung/>
- Mise en veille des apps : <https://www.samsung.com/fr/support/galaxy-battery/optimisation-de-la-batterie/>
