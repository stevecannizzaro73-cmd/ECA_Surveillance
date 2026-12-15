# ECAAir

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

## Refonte ECA Surveillance

Le [prototype autonome](design/index.html) présente les variantes Tableau, Deux cartes et Commandes XXL. Ouvrir le fichier dans un navigateur pour comparer les versions tablette et smartphone. Le [guide du prototype](design/README.md) décrit les essais. Ce prototype est une simulation pour revue ergonomique.

Documents de départ : [cahier des charges](docs/CAHIER-DES-CHARGES.md), [matrice REGIS 500](docs/REGIS-500.md), [risques](docs/RISQUES.md), [décisions](docs/DECISIONS.md) et [roadmap](ROADMAP.md).
