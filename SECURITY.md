# Sécurité et données

- **Aucune donnée personnelle réelle** dans le dépôt : uniquement des données fictives (« Exemple Alpha »…).
- **Aucun secret** (clé, mot de passe, jeton) versionné. Le `.gitignore` exclut `.env`, `*.jks`, `*.keystore`.
- **Clé de signature APK de production** : jamais dans le dépôt. Conservée hors ligne par le responsable désigné,
  avec une sauvegarde. Si une signature automatique est mise en place, la clé sera stockée dans les secrets
  chiffrés GitHub Actions, jamais en clair. Perdre cette clé empêche toute mise à jour des installations existantes.
- Les données d'engagement restent **sur l'appareil**. Aucune transmission automatique vers un service externe.
- Dépôt **privé** recommandé ; ne pas changer sa visibilité sans accord.
- Signaler une vulnérabilité : directement au porteur du projet (pas d'issue publique).
