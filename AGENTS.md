# AGENTS.md — Instructions permanentes du projet ECA Surveillance

Ce fichier permet à toute nouvelle session (Claude Code, Codex ou autre) de reprendre le
développement sans perdre les décisions précédentes. **Le lire entièrement avant toute modification.**

## 1. Le projet en une phrase

ECA Surveillance remplace à terme le tableau de surveillance APR **Dräger REGIS 500** par une
application **Android native, hors ligne**, utilisée par les surveillants PR des sapeurs-pompiers
vaudois en intervention, exercice, formation cantonale et entraînement.

Porteur du projet : Steve (spécialiste sapeur-pompier, **non développeur**). Il valide les règles
opérationnelles ; les choix techniques relèvent de l'équipe de développement et sont documentés
dans `docs/registre-decisions.md`.

## 2. État actuel (mettre à jour à chaque étape)

| Élément | État |
|---|---|
| Phase | **0 terminée / 1 en cours** : design **A (tableau type REGIS), version épurée** retenu ; 1 équipe au démarrage ; profil Standard seul, alarmes 10 / 20 / 30 min ; démarrage sans nom, 300 bar par défaut, message < 270 bar ; affichage standard unique (pas de jour/nuit) |
| Version | App iPhone **V1.3.0** (`ios/VERSION`) ; prototype web et APK de test Android **V1.3.0** (`web/package.json`). Même numéro sur les deux (D-43). **Non validés** : V1.x est un numéro voulu par Steve, pas une validation opérationnelle (D-38). |
| Prototype web | `web/` (React + TypeScript + Vite), build = un seul fichier HTML hors ligne ; aperçu public à republier au même lien à **chaque version** : <https://claude.ai/artifact/DMbNTa6AJKitNwLjhHmpfe> |
| APK de test | `android-test/` : coque WebView qui embarque le prototype web (tests sur tablette, D-31) ; publiée en pré-version GitHub par `.github/workflows/android-test.yml`. **Ce n'est pas l'app native.** |
| App iPhone native | `ios/` : Swift / SwiftUI, portage du moteur web (D-34). Compilée et testée par `.github/workflows/ios.yml` ; installée par Steve avec Xcode (`docs/INSTALLATION_IPHONE.md`). Essais uniquement. |
| Android natif | pas commencé (phase 3) |
| Ancienne app ECAir 3.0.0 | conservée à la racine (`src/`, `package.json`…) comme référence. Ne pas supprimer sans accord. |
| Règles métier | **aucune validée** — voir `docs/questions-metier.md` |

## 3. Carte du dépôt

```
AGENTS.md            ce fichier
ROADMAP.md           phases et versions
CHANGELOG.md         historique (ECAir + ECA Surveillance)
SECURITY.md          données, secrets, signature APK
docs/                cahier des charges, matrice REGIS 500, risques, décisions,
                     architecture, plan de tests, validation, questions métier
design/              système de design (couleurs, typo, états, zones tactiles)
ios/                 app iPhone native (Core = moteur porté du web, Platform, UI, Tests)
web/                 prototype web (src/core = logique métier pure + tests)
src/, public/ …      ancienne application ECAir 3.0.0 (référence)
.github/workflows/   CI : tests + build du prototype
```

## 4. Commandes

```bash
cd web
npm ci            # installer
npm test          # tests unitaires du moteur (vitest)
npm run check     # typage TypeScript
npm run build     # produit web/dist/index.html (autonome, hors ligne)
npm run dev       # serveur local (accessible depuis la tablette sur le même Wi-Fi)
```

App iPhone (`ios/`) : après un ajout ou une suppression de fichier, ou un changement de version,
relancer `python3 ios/outils/generer-projet.py` (régénère le projet Xcode, fonctionne sans Mac).
À CHAQUE modification de l'app iPhone (demande de Steve) : nouvelle version dans `ios/VERSION` et entrée dans
`CHANGELOG.md` (« ECA Surveillance iPhone VX.Y.Z »). L'app n'affiche que le numéro, l'historique reste sur GitHub.
Toute règle métier modifiée dans `web/src/core/` doit l'être aussi dans `ios/ECASurveillance/Core/`, tests compris.

## 5. Règles permanentes de développement

- Toujours préserver la simplicité opérationnelle.
- Toujours privilégier la sécurité.
- Toujours respecter la charte graphique ECA (`design/design-system.md`).
- Toujours assurer la compatibilité hors ligne (aucune ressource réseau à l'exécution).
- Toujours préserver les engagements actifs.
- Toujours vérifier les effets d'une modification sur les chronomètres.
- Toujours vérifier les effets d'une modification sur les alarmes.
- Toujours tester les modes tablette et smartphone (paysage et portrait).
- Toujours maintenir de grandes zones tactiles (principales 64–80 dp, critiques 96 dp).
- Toujours documenter les décisions importantes (`docs/registre-decisions.md`).
- iPhone et Android doivent rester **identiques** (règles, écrans, numéro de version, D-43) : tout changement de l'un est reporté dans l'autre.
- À chaque livraison : mettre le même numéro dans `web/package.json` et `ios/VERSION`, ajouter l'entrée correspondante dans `CHANGELOG.md` (« ECA Surveillance Android VX.Y.Z ») et mettre à jour la ligne « Version » ci-dessus.
- Toujours vérifier les fonctionnalités après une modification.
- Ne jamais inventer de règles opérationnelles : toute valeur non validée est marquée HYPOTHÈSE
  et liée à une question de `docs/questions-metier.md`.
- Ne jamais masquer une défaillance.
- Ne jamais perdre silencieusement des données.
- Ne jamais supprimer automatiquement un engagement actif.
- Ne jamais présenter une fonctionnalité simulée comme réelle (ex. flash en web, pression estimée).
- Ne jamais considérer une version comme opérationnellement validée sans essais et approbations.
- Ne jamais ajouter de complexité sans bénéfice opérationnel démontré.
- Ne jamais simuler une baisse de pression ou une autonomie en mode intervention.
- Ne jamais stocker de secret, clé de signature ou donnée personnelle réelle dans le dépôt.
- Ne pas modifier la visibilité du dépôt ni créer de nouveau dépôt sans accord.
- Ne pas modifier le projet ECASmoke.

## 6. Principes d'architecture (non négociables)

1. **Logique métier séparée de l'interface** : `web/src/core/` est pur (aucun import React/DOM).
   La version Kotlin reproduira le même modèle et les mêmes cas de test.
2. **Temps = références, jamais compteur** : le temps écoulé est recalculé depuis une référence
   (`runningSince`) ; jamais incrémenté chaque seconde. Android : `SystemClock.elapsedRealtime()`.
3. **Persistance immédiate** de chaque action importante (web : localStorage → IndexedDB en phase 2 ;
   Android : Room, transactionnel).
4. **Gestionnaire d'alarmes centralisé** : l'état d'alarme vient du moteur ; les sorties (son,
   vibration, flash) sont pilotées par cet état, jamais par un écran.
5. Distinguer **déclenchement / acquittement (son coupé) / résolution / fin d'engagement**.
6. Une équipe à zéro **ne disparaît pas** : décompte négatif, alarme critique ouverte jusqu'à la sortie.
7. L'acquittement d'une équipe n'interrompt jamais l'alarme d'une autre équipe.

## 7. Méthode de collaboration avec Steve

- Écrire en français, simplement, étape par étape.
- Ne pas lui demander de décisions techniques ; lui demander les validations **opérationnelles**
  (procédures, profils APR, durées, alarmes, conditions d'engagement/sortie, sécurité, ergonomie finale).
- Poser les questions par étape, pas toutes en même temps.
- Quand une ressource est nécessaire : dire quoi, pourquoi, format, nom de fichier, dossier, quand.
- À la fin de chaque étape : réalisations, décisions, quoi tester et comment, limites, problèmes,
  docs + ROADMAP + CHANGELOG à jour, tests exécutés, commit, push vérifié.
