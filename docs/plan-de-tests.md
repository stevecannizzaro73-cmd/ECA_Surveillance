# Plan de tests et procédure de validation

## Tests automatiques (existants, `web/src/core/engine.test.ts`)

14 tests : deux équipes par défaut · ajout jusqu'à la capacité · refus de retirer une équipe engagée ·
blocage du démarrage sans porteur/pression · anti-double-engagement · chronomètres indépendants ·
alarme 1/3 à 8:20 (profil 25') · pas de redéclenchement · acquittement → contrôle attendu → contrôle ·
fin du temps : alarme critique persistante et décompte négatif · acquittement d'une équipe sans effet
sur l'alarme critique d'une autre · sortie partielle puis complète · sortie résout les alarmes et
permet le réengagement · changement de vitesse sans saut.

Exécutés par GitHub Actions à chaque push (`.github/workflows/web.yml`).

## Vérifications navigateur effectuées (V0.0.2)

Parcours complet automatisé (Playwright) : inscription de 2 porteurs → clavier → DÉMARRER (appui
maintenu) → accélération ×60 → alarme 1/3 → ACQUITTER → contrôle avec pression → SORTIE (appui
maintenu) → rechargement de la page : état et journal conservés. Captures en tablette
paysage/portrait et smartphone portrait pour A, B, C.

## Tests manuels — prototype (à faire par Steve)

1. Ouvrir le prototype sur la tablette, page de comparaison, puis chaque design en plein écran.
2. Avec des gants d'intervention : inscrire 2 porteurs, saisir les pressions, démarrer, acquitter, sortir.
3. Tourner la tablette pendant une alarme : rien ne doit être perdu ni acquitté.
4. Réglages → vitesse ×60 → observer toutes les alarmes d'un engagement de 25 min en 25 s.
5. Tester les alarmes : son audible à 1 m, 3 m, 5 m, avec un moteur en marche.
6. Lire l'écran en plein soleil et de nuit (mode nuit).
7. Noter : temps pour comprendre l'état (< 3 s ?), erreurs de manipulation, commandes trop petites.

## Plan complet (phases suivantes)

Voir la liste de la section 37 des instructions : fonctionnement, alarmes, fiabilité, ergonomie.
Chaque point sera relié à un risque (`analyse-risques.md`) et à un résultat daté.
Tests instrumentés Android et essais sur appareils physiques obligatoires (pas seulement émulateur).

## Procédure de validation opérationnelle (phase 4, proposition)

1. Validation écrite des règles métier (lots de questions).
2. Essais en parallèle du REGIS 500 en formation (même engagement suivi par les deux).
3. Essais en environnement bruyant, de nuit, sous la pluie, avec gants.
4. Essais avec surveillants expérimentés et débutants.
5. Revue des écarts, corrections, réévaluation des risques résiduels.
6. Approbation formelle par les responsables compétents avant toute utilisation autonome.
