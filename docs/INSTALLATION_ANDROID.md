# Installer ECAir sur une tablette Android

ECAir est une Progressive Web App (PWA). Elle peut être installée depuis Chrome comme une application autonome, avec une icône sur l’écran d’accueil et un fonctionnement hors ligne après son premier chargement.

## 1. Préparer la version à publier

Sur le Mac, depuis le dossier du projet :

```bash
npm install
npm run check
npm run build
```

La version prête à publier est générée dans `dist/`.

## 2. Publier sur une adresse HTTPS

Copier tout le contenu de `dist/` sur un hébergement web accessible en HTTPS, par exemple :

```text
https://cannizzaro.ch/ecair/
```

HTTPS est nécessaire pour l’installation PWA, le service worker, le mode hors ligne et les autorisations matérielles. Le serveur doit servir `index.html` pour l’adresse racine de l’application.

## 3. Installer sur la tablette

1. connecter la tablette à Internet ;
2. ouvrir Google Chrome ;
3. ouvrir l’adresse HTTPS d’ECAir ;
4. ouvrir le menu Chrome `⋮` ;
5. choisir **Installer l’application** ou **Ajouter à l’écran d’accueil** ;
6. confirmer l’installation ;
7. lancer ECAir depuis son icône sur l’écran d’accueil.

## 4. Préparer l’utilisation hors ligne

Après installation, ouvrir une première fois l’application avec une connexion Internet et attendre son chargement complet. Fermer ensuite ECAir, couper temporairement le Wi-Fi et la rouvrir pour confirmer que les écrans sont disponibles hors ligne.

## 5. Tester avant une intervention

Vérifier sur la tablette réelle :

- l’ajout et la suppression d’équipes et de porteurs ;
- le démarrage, la pause et l’arrêt des chronomètres ;
- les trois alarmes temporelles ;
- l’alarme de pression critique ;
- le volume sonore en environnement bruyant ;
- l’autorisation du flash si cette option est utilisée ;
- la sauvegarde après fermeture et réouverture ;
- la génération du rapport PDF ;
- le fonctionnement sans réseau ;
- la lisibilité en portrait et en paysage.

Les données sont conservées localement dans Chrome sur la tablette. La suppression des données du site, la désinstallation ou une modification de l’adresse web peut les effacer ou rendre un autre espace de stockage actif.

## 6. Publier une mise à jour

1. choisir le nouveau numéro de version ;
2. compléter `CHANGELOG.md` ;
3. exécuter `npm run check` puis `npm run build` ;
4. remplacer les anciens fichiers publiés par le contenu du nouveau `dist/` ;
5. ouvrir ECAir sur la tablette avec Internet ;
6. fermer puis rouvrir l’application pour appliquer le service worker mis à jour ;
7. vérifier le numéro affiché en bas de l’écran.

