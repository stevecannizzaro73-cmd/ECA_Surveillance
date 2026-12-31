# Historique des versions

Toutes les évolutions significatives d’ECAir sont consignées dans ce fichier.

Le projet suit le versionnement sémantique :

- `PATCH` (`3.0.1`) pour une correction sans nouvelle fonction ;
- `MINOR` (`3.1.0`) pour une nouvelle fonction compatible ;
- `MAJOR` (`4.0.0`) pour une évolution importante ou incompatible.

## ECA Surveillance Android V1.3.0 — 31 décembre 2026 (prototype, non validé)

- **premier lancement** : la déclaration juridique s'affiche avec un bouton « J'accepte », comme sur l'iPhone ; la date et le numéro du texte acceptés sont gardés sur l'appareil, l'accord n'est redemandé que si le texte change (D-47) ;
- elle ne s'affiche jamais pendant une surveillance, une alarme ou tant qu'une équipe doit être libérée ;
- **corrigé** : l'écran pouvait rester vide quand Android recréait l'app ou arrêtait sa page ; la page se recharge maintenant toujours, avec l'engagement en cours.

## ECA Surveillance iPhone V1.3.0 — 31 décembre 2026 (prototype, non validé)

- **premier lancement** : la déclaration juridique s'affiche avec un bouton « J'accepte » ; la date et le numéro du texte acceptés sont gardés sur l'iPhone, l'accord n'est redemandé que si le texte change (D-47) ;
- elle ne s'affiche jamais pendant une surveillance, une alarme ou tant qu'une équipe doit être libérée.

## ECA Surveillance Android V1.2.3 — 31 décembre 2026 (prototype, non validé)

- Réglages : une ligne **« Déclaration juridique »** ouvre le texte complet dans sa propre fenêtre ; le journal PDF n'en garde qu'un rappel court, comme sur l'iPhone (D-46).

## ECA Surveillance iPhone V1.2.3 — 31 décembre 2026 (prototype, non validé)

- Réglages : une ligne **« Déclaration juridique »** ouvre le texte complet dans sa propre fenêtre ; le journal PDF n'en garde qu'un rappel court (D-46).

## ECA Surveillance Android V1.2.2 — 31 décembre 2026 (prototype, non validé)

- Réglages et journal PDF : le mot « prototype » est remplacé par le **texte de responsabilité de l'utilisateur**, mot pour mot comme sur l'iPhone (D-45). Les règles métier restent non validées.

## ECA Surveillance iPhone V1.2.2 — 31 décembre 2026 (prototype, non validé)

- Réglages et journal PDF : le mot « prototype » est remplacé par un **texte de responsabilité de l'utilisateur** (D-45). Les règles métier restent non validées.

## ECA Surveillance Android V1.2.1 — 31 décembre 2026 (prototype, non validé)

- **scénarios de démonstration retirés** des Réglages, comme sur l'iPhone ; le mode démo garde l'accélération du temps et ses données séparées (D-44).

## ECA Surveillance iPhone V1.2.1 — 31 décembre 2026 (prototype, non validé)

- Réglages, démonstration : les cinq scénarios sont supprimés ; le mode démo garde l'accélération du temps et ses données séparées (D-44).

## ECA Surveillance Android V1.2.0 — 31 décembre 2026 (prototype, non validé)

- **panneau de contrôle** : « Mode silencieux » et « Écran verrouillé » passent à OK, avec la date, quand l'utilisateur confirme l'essai sur son appareil ; confirmation annulable, comme sur l'iPhone (D-42).

## ECA Surveillance iPhone V1.2.0 — 31 décembre 2026 (prototype, non validé)

- **panneau de contrôle** : « Bouton silencieux » et « Écran verrouillé » passent à OK, avec la date, quand l'utilisateur confirme l'essai sur son iPhone ; confirmation annulable (D-42) ;
- volume, sortie du son, notifications et batterie se mettent à jour pendant que le panneau est ouvert ;
- petits iPhone : carte resserrée pour afficher tout le bouton ACQUITTER.

## ECA Surveillance Android V1.1.0 — 31 décembre 2026 (prototype, non validé)

- **toucher un porteur sur le tableau** pour inscrire ou corriger son nom, même pendant la surveillance : identique à l'iPhone (D-41).

## ECA Surveillance iPhone V1.1.0 — 31 décembre 2026 (prototype, non validé)

- **toucher un porteur sur le tableau** pour inscrire ou corriger son nom, même pendant la surveillance : le chronomètre, les pressions et les alarmes ne changent pas (D-41) ;
- le journal garde les lignes déjà écrites et note le changement (« Nom inscrit : Porteur 2 est … »).

## ECA Surveillance Android V1.0.2 — 31 décembre 2026 (prototype, non validé)

L'APK de test (et l'aperçu web qu'il contient) est aligné sur l'app iPhone et porte le même numéro (demande de Steve, D-43) :

- **porteur sans nom** : un seul nom saisi, l'autre s'affiche « Porteur 2 » et reste suivi ; une ligne en trop se retire dans la préparation (D-39) ;
- **dernière pression contrôlée** sur la carte, avec son heure et la pression de départ ;
- rythme des alarmes : **10 min toutes les 4 s, 20 min toutes les 2 s, 30 min en continu** (D-37), puis **rappel toutes les 2 min** tant que l'équipe n'est pas libérée (D-40) ;
- **temps réel par défaut**, mode démo dans les Réglages avec des données séparées (D-35) ;
- **volume des alarmes au maximum**, sauf avec des écouteurs ; **flash et vibreur** activés par défaut (D-36) ;
- **alarme écran verrouillé** ou dans une autre app, notification de surveillance, et notifications de secours si l'app est fermée ;
- chronomètres conservés si l'heure de l'appareil change ;
- règles des sonneries dans les Réglages ; seul le numéro de version y est affiché.

## ECA Surveillance iPhone V1.0.2 — 31 décembre 2026 (prototype, non validé)

- **chronomètre lisible pendant une alarme** : les chiffres ne se superposent plus au changement de seconde ;
- petits iPhone : chronomètre un peu réduit pour garder le bouton ACQUITTER visible ;
- préparation : le champ du nom indique « Porteur 1 », « Porteur 2 » sans être coupé.

## ECA Surveillance iPhone V1.0.1 — 31 décembre 2026 (prototype, non validé)

- **porteur sans nom** : il reste suivi quand un autre porteur a un nom ; une ligne en trop se retire dans la préparation (D-39) ;
- **dernière pression contrôlée** affichée sur la carte, avec son heure et la pression de départ ;
- **rappel toutes les 2 min** après l'alarme de 30 min, tant que l'équipe n'est pas libérée (D-40) ;
- vibreur : vibration forte ajoutée quand l'app est à l'écran ;
- Réglages : seul le numéro de version est affiché ; l'historique est conservé ici, sur GitHub (demande de Steve).

## ECA Surveillance iPhone V1.0.0 — 31 décembre 2026 (prototype, non validé)

Demandes de Steve. L'app iPhone a désormais sa propre numérotation (D-38) :

- **mode démo** dans les Réglages, désactivé par défaut : l'app fonctionne en temps réel ; l'accélération et les scénarios n'apparaissent qu'en mode démo, signalé par un bandeau, avec des données séparées (D-35) ;
- **volume mis au maximum** au démarrage d'une équipe et à chaque alarme, sauf avec des écouteurs (D-36) ;
- **flash et vibreur** activés par défaut, désactivables dans les Réglages (D-36) ;
- rythme des alarmes : **10 min toutes les 4 s, 20 min toutes les 2 s** ; 30 min inchangé (D-37) ;
- **règles des sonneries** affichées dans le profil de surveillance (Réglages) ;
- **historique des versions** consultable dans les Réglages ;
- trois retouches d'affichage.

## ECA Surveillance V0.0.10 — 30 décembre 2026 (prototype, non validé)

- **Application iPhone native** (Swift / SwiftUI, dossier `ios/`, demande de Steve, D-34) : mêmes écrans et mêmes règles que le prototype (une équipe à l'accueil, 300 bar, alarmes 10 / 20 / 30 min, contrôle, sortie, journal, réglages) ;
- alarme sonore même avec le bouton silencieux, écran verrouillé ou dans une autre app, tant que l'app n'est pas fermée ; vibration ; notifications de secours si l'app est fermée ;
- chronomètres conservés si l'heure de l'iPhone change ; état enregistré à chaque action et retrouvé à la réouverture ;
- journal PDF envoyé par Mail ou partagé ;
- le numéro V0.0.9 a servi à l'essai web pour iPhone (PR 3), remplacé par cette application.

## ECA Surveillance V0.0.8 — 19 décembre 2026 (prototype, non validé)

- APK de test : les bips d'alarme passent par le **canal « alarme » d'Android** (demande de Steve, D-32) : volume des alarmes mis au maximum au premier bip, son audible en mode silencieux ou vibreur ;
- écran « Tester les alarmes » : affiche le canal utilisé et le volume des alarmes dans l'APK.

## ECA Surveillance V0.0.7 — 19 décembre 2026 (prototype, non validé)

- **APK de test pour tablette et téléphone Android** (demande de Steve, D-31) : le prototype s'installe comme une app, plein écran, hors ligne ;
- dans l'APK : vibration réelle, écran maintenu allumé pendant une surveillance, journal PDF partagé par le menu Partager d'Android ou enregistré dans « Téléchargements » ;
- l'APK est construit automatiquement et publié en pré-version sur GitHub (dossier `android-test/`).

## ECA Surveillance V0.0.6 — 18 décembre 2026 (prototype, non validé)

- numéro de version déplacé en bas de l'écran, visible sur tablette et téléphone (demande de Steve, D-29) ;
- Q-17 : pas de destinataire prérempli pour l'envoi du journal (réponse de Steve).

## ECA Surveillance V0.0.5 — 18 décembre 2026 (prototype, non validé)

- journal des événements exporté en PDF (A4, généré sur l'appareil, hors ligne) : bouton « Télécharger le PDF » (D-30) ;
- bouton « Envoyer par mail (PDF) » : menu Partager du téléphone ou de la tablette avec le PDF joint ; sinon PDF téléchargé et mail préparé (D-30).

## ECA Surveillance V0.0.4 — 18 décembre 2026 (prototype, non validé)

- numéro de version affiché dans l'en-tête et les Réglages, source unique `web/package.json`, incrémenté à chaque livraison (D-29) ;
- logo officiel ECA complet (« Prévenir Secourir Assurer ») dans l'en-tête (D-26) ;
- grand chiffre de la carte : temps restant jusqu'à 30 min (D-27) ;
- bandeau jaune « prototype non validé » retiré de l'écran, mention conservée dans les Réglages (D-28).

## ECA Surveillance V0.0.3 — 18 décembre 2026 (prototype, non validé)

- design A (tableau type REGIS) retenu et épuré dans l'esprit d'eca-vaud.ch ;
- fonction « Retrait » supprimée ;
- champ « Mission » remplacé par « Canal radio », affiché sur la carte ;
- logo officiel ECA dans l'en-tête ; choix du design retiré des réglages ; vitesse de démonstration ×30 par défaut (×1, ×30, ×60) ;
- habillage inspiré d'eca-vaud.ch (fond blanc, Manrope, rouge ECA, boutons arrondis) ;
- démarrage possible sans nom (« Porteur 1, 2 »), pression de départ 300 bar par défaut ;
- message « annoncer la pression » si la pression de départ est inférieure à 270 bar ;
- profil Standard 30 min avec alarmes à 10 et 20 min (intermédiaires) et 30 min (fin, critique) ;
- une seule équipe au démarrage ; profil Standard uniquement (longue durée retiré) ;
- mode jour/nuit supprimé : un affichage standard unique ;
- l'application s'ouvre directement sur le tableau (comparaison des designs via Réglages).

## ECA Surveillance V0.0.2 — 18 décembre 2026 (prototype, non validé)

- analyse du dépôt, du REGIS 500 (documentation Dräger publique) et de la charte logo ECA 2024 ;
- documentation : AGENTS.md, cahier des charges, matrice REGIS 500, analyse des risques, registre des
  décisions, architecture, plan de tests, questions métier, roadmap, sécurité ;
- système de design (couleurs ECA, états, zones tactiles, jour/nuit) ;
- prototype web `web/` : moteur métier testé (15 tests), trois propositions de design A/B/C,
  adaptation tablette/smartphone, ajout d'équipes, chronomètres de démonstration accélérables,
  alarmes simulées, acquittement, contrôle des pressions, sortie partielle, journal, test des alarmes,
  page de comparaison des designs ;
- CI GitHub Actions : tests et build du prototype.

Limites : aucune règle opérationnelle validée ; flash et gestion du volume indisponibles en web ;
pas de fonctionnement garanti en arrière-plan ; logo ECA officiel non intégré.

## ECAir 3.0.0 — 16 août 2026

- extraction de la surveillance ARI dans une application ECAir autonome ;
- reprise des équipes, porteurs, missions, pressions, alarmes et chronomètres ;
- reprise des réglages, de l’historique et du rapport PDF ;
- sauvegarde automatique locale avec validation des données restaurées ;
- configuration PWA pour installation et fonctionnement hors ligne sur Android ;
- centralisation du numéro de version dans `package.json`.

