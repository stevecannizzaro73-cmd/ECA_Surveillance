# ECA Surveillance — Cahier des charges

L’objectif est de développer un tableau de surveillance de la protection respiratoire pour les sapeurs-pompiers vaudois. La qualification métier et les essais comparatifs avec le REGIS 500 conditionnent tout remplacement du matériel de référence.

## Périmètre et critères d’acceptation

| Phase | Résultat vérifiable |
|---|---|
| Prototype | Trois propositions testables sur tablette et smartphone, deux équipes disponibles au démarrage, ajout d’équipe, chronomètres indépendants, alertes manuelles, acquittement et résolution distincts, mode nuit |
| Web | Engagements persistants, reprise explicite après interruption, contrôles horodatés et règles configurables seulement après validation métier, historique local, parcours formation isolé |
| Android | Kotlin et Compose, APK direct, démarrage et fonctionnement local hors ligne, données préservées entre mises à jour, états dégradés explicites, canaux matériels et service vérifiés sur appareils réels |
| Validation | Comparatif avec tableau physique, tests d’interruption et de défaillance, essais utilisateurs équipés de gants, mode de secours approuvé |
| Extensions | Rapports d’engagement et intégration de mobilisation après validation du schéma et des flux de données |

L’accès aux équipes doit être direct. L’en-tête affiche les informations de surveillance disponibles, et une alarme ne masque pas les autres équipes. Les pressions renseignées manuellement portent leur heure de contrôle. Une valeur inconnue reste inconnue. Le prototype n’utilise aucun profil APR, seuil, capteur ni sortie matérielle.

## État du dépôt et de l’environnement

Référence historique au début de la refonte : `422379e` sur `origin/main`, React/TypeScript/Vite, PWA, stockage local et génération PDF. La branche Android native antérieure pointe vers `ea8908b`. Les paramètres de ces versions ne constituent pas des décisions métier pour la refonte. Le cloud fournit Git, Node, npm, Chromium et le runtime Java. Le compilateur Java, le SDK Android, Gradle, adb et l’accélération KVM ne sont pas présents dans ce runtime. La phase de design utilise le shell, Git et un navigateur. Les compétences disponibles couvrent notamment le runtime et le bureau Cloud. Aucun checkout ECASmoke n’a été trouvé dans l’espace de travail.

## Premières validations métier

1. Quels champs doivent être présents ou vérifiés avant de valider un engagement, et qui confirme le démarrage puis la sortie ?
2. Quels profils APR, durées et échéances sont approuvés dans le canton de Vaud ? Fournir le document de doctrine et, si disponible, la notice officielle du REGIS 500.
3. Qui acquitte, résout et clôture chaque type d’alarme ? Quelle procédure manuelle de secours est approuvée lorsque la tablette ou un canal est indisponible ?

Déposer les documents PDF dans les pièces jointes de la conversation, sans aucune donnée de porteur. Ils serviront à la phase de spécification des règles. Pour valider le design, fournir si disponibles le logo autorisé, les codes de couleur et la typographie ECA, ou une capture anonymisée d’ECASmoke.

## Architecture cible

Web : domaine d’engagement pur, horloge injectable, journal et stockage versionné, interface à commandes directes. Android : moteur équivalent testé contre les mêmes scénarios, Compose, stockage transactionnel et service de surveillance soumis aux restrictions du système. Les rapports et la mobilisation lisent des interfaces de données séparées. Aucun service distant obligatoire.
