# ECA Surveillance

Application de surveillance des porteurs d'appareils respiratoires (APR) destinée à remplacer à terme
le tableau Dräger REGIS 500, pour les sapeurs-pompiers vaudois. Cible finale : **application Android
native, hors ligne**, installable par APK.

> ⚠️ **État actuel : prototype de design V0.0.2, non validé pour une surveillance opérationnelle.**
> Données fictives uniquement. Ne pas utiliser en intervention.

## Où trouver quoi

| Besoin | Fichier |
|---|---|
| Reprendre le développement (humain ou IA) | [AGENTS.md](AGENTS.md) |
| Phases et prochaines étapes | [ROADMAP.md](ROADMAP.md) |
| Questions à valider (métier) | [docs/questions-metier.md](docs/questions-metier.md) |
| Cahier des charges | [docs/cahier-des-charges.md](docs/cahier-des-charges.md) |
| Comparaison REGIS 500 | [docs/matrice-regis500.md](docs/matrice-regis500.md) |
| Analyse des risques | [docs/analyse-risques.md](docs/analyse-risques.md) |
| Décisions prises | [docs/registre-decisions.md](docs/registre-decisions.md) |
| Système de design | [design/design-system.md](design/design-system.md) |
| Architecture, tests | [docs/architecture.md](docs/architecture.md), [docs/plan-de-tests.md](docs/plan-de-tests.md) |

## Ouvrir le prototype

**Le plus simple :** télécharger `index.html` depuis l'onglet *Actions* de GitHub (artefact
« eca-surveillance-prototype » du dernier passage vert), puis l'ouvrir dans Chrome. Il fonctionne
sans Internet.

**Depuis le code :**

```bash
cd web
npm ci
npm run dev      # puis ouvrir l'adresse affichée (aussi depuis la tablette sur le même Wi-Fi)
npm run build    # crée web/dist/index.html, autonome
```

La page d'accueil compare les designs A, B et C ; « Ouvrir en plein écran » lance l'application.

---

# Ancienne application ECAir 3.0.0 (référence)

Les fichiers à la racine (`src/`, `public/`, `package.json`…) sont l'application ECAir existante,
conservée sans modification comme référence (décision D-01). Sa documentation d'origine suit.

## ECAAir
Application autonome de surveillance ARI, extraite de la version publiée de l’outil « Aide engagement CI ».

Version actuelle : **3.0.0**.

## Structure

```text
.
├── index.html
├── public/             # manifeste PWA et icônes Android
├── src/
│   ├── apps/surveillance-ari/
│   ├── App.tsx
│   ├── main.tsx
│   └── styles.css
└── README.md
```

## Lancer en local

```bash
npm install
npm run dev
```

Puis ouvrir l’adresse indiquée par Vite (généralement <http://localhost:5173>).

## Principes de départ

- uniquement le module ECAir / Surveillance ARI ;
- application installable sur Android grâce au manifeste PWA et au service worker ;
- sauvegarde automatique des données sur l’appareil ;
- aucun secret ou fichier d’environnement versionné ;
- interface responsive adaptée aux écrans tactiles.

## Vérifier la version de production

```bash
npm run check
npm run build
npm run preview
```

## Installer sur une tablette Android

Le guide complet se trouve dans [docs/INSTALLATION_ANDROID.md](docs/INSTALLATION_ANDROID.md).

## Faire évoluer la version

Le numéro affiché dans l’application provient directement de `package.json`. Il n’est donc défini qu’à un seul endroit.

```bash
# Correctif : 3.0.0 → 3.0.1
npm run version:patch

# Nouvelle fonctionnalité compatible : 3.0.1 → 3.1.0
npm run version:minor

# Évolution majeure : 3.1.0 → 4.0.0
npm run version:major
```

Après chaque changement de version, compléter `CHANGELOG.md`, exécuter `npm run build`, puis publier le contenu du dossier `dist/`.
