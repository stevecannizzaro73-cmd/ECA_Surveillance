# Tests et validation

Les tests JVM couvrent les pauses, la priorité entre alertes temporelles et pression critique, la déduplication et le début d’un nouvel engagement.

## Protocole de validation restant

1. Installer l’APK de développement et lancer ECAir sans réseau. Reproduire une même intervention dans la PWA et dans l’APK.
2. Vérifier le calcul des durées, les pressions à 96 et 95 bar, la concurrence entre deux équipes, les acquittements, le journal et le PDF.
3. Tourner l’appareil et vérifier la lisibilité sur téléphone et tablette. Fermer puis relancer et vérifier le signalement de reprise.
4. Sur appareil réel, vérifier le son, les vibrations, le mode silencieux et le mode Ne pas déranger. Une fois les autres sorties intégrées, ajouter les permissions, le flash occupé ou absent, l’écran éteint, l’économie d’énergie, un appel, le redémarrage et l’arrêt forcé.
5. Une fois le service au premier plan intégré, automatiser les scénarios d’interface et de persistance sur émulateur et répéter les scénarios matériels sur appareil.

L’émulateur ne permet pas de qualifier les effets matériels.
