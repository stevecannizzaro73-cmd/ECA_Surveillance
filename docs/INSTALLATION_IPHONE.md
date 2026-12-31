# Installer ECA Surveillance sur l'iPhone (essai)

Il faut le Mac avec Xcode, l'iPhone, son câble et un identifiant Apple gratuit. Aucun compte payant.

## Première installation

1. **Ouvrir le projet.** Double-cliquer sur `ECA-Surveillance-iPhone-V….zip`, puis dans le dossier obtenu sur `ECASurveillance.xcodeproj`. Si le Mac demande une confirmation, choisir « Faire confiance et ouvrir ».
2. **Ajouter son identifiant Apple.** Dans Xcode : menu Xcode > Settings > Accounts (ou Apple Accounts) > « + » > Apple Account.
3. **Choisir son nom.** Cliquer sur l'icône bleue « ECASurveillance » en haut à gauche, puis sur la cible « ECASurveillance » sous TARGETS, puis sur l'onglet « Signing & Capabilities ». Dans « Team », choisir son nom suivi de « (Personal Team) ».
4. **Brancher l'iPhone**, le déverrouiller et toucher « Se fier » s'il le demande.
5. **Activer le mode développeur** sur l'iPhone : Réglages > Confidentialité et sécurité > Mode développeur, puis redémarrer. Cette ligne n'apparaît qu'après avoir branché l'iPhone avec Xcode ouvert.
6. **Installer.** En haut de la fenêtre Xcode, choisir son iPhone dans la liste des appareils, puis cliquer sur ▶.
7. **Autoriser l'app.** Si l'iPhone affiche « Développeur non approuvé » : Réglages > Général > VPN et gestion de l'appareil > son identifiant Apple > Faire confiance.
8. Ouvrir « ECA Surv. » et **autoriser les notifications**.

Avec un identifiant gratuit, l'app cesse de s'ouvrir après **7 jours**. Rebrancher l'iPhone et cliquer à nouveau sur ▶ : les données sont conservées tant que l'app n'est pas supprimée.

## Quoi tester

L'app fonctionne en temps réel. Pour un essai rapide : Réglages (dans l'app) > **Mode démo**. Le temps est alors accéléré ×30 et les alarmes sonnent après 20, 40 et 60 secondes.

- Démarrer une équipe, puis verrouiller l'iPhone : l'alarme doit sonner.
- Recommencer avec le bouton silencieux activé.
- Recommencer pendant qu'une autre app est ouverte.
- Tester avec des gants, dans le bruit.

## Limites

- Prototype **non validé pour une utilisation en intervention**.
- Ne pas fermer l'app en la balayant vers le haut : il ne reste alors que des notifications, muettes en mode silencieux.
- L'app met le volume au maximum au démarrage d'une équipe et à chaque alarme, sauf avec des écouteurs. Écran verrouillé, il peut rester au niveau choisi avec les boutons.
- Le flash ne fonctionne que si l'app est à l'écran.
- Un appel téléphonique peut interrompre l'alarme.
