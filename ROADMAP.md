# Roadmap ECA Surveillance

| Phase | Contenu | Version | État |
|---|---|---|---|
| 0 — Analyse et préparation | Analyse dépôt, REGIS 500, charte ECA, risques, cahier des charges, documentation, organisation du dépôt | V0.0.1 | ✅ 18.12.2026 (à compléter avec le mode d'emploi REGIS 500) |
| 1 — Design et ergonomie | Système de design, 3 propositions (A/B/C) tablette + smartphone, prototype interactif, page de comparaison | V0.0.2 | 🟡 prototype livré, **design A retenu** ; lot 1 de questions en attente |
| 2 — Web fonctionnel | Design retenu, règles validées, IndexedDB, mode formation séparé, profils configurables, PWA hors ligne, tests | V0.1.0 → V0.2.0 | ⬜ |
| 3 — Android natif | Kotlin/Compose, Room, service de surveillance, son/volume/flash/vibration natifs, test des alarmes, APK via GitHub Actions | V0.3.0 → V0.5.0 | ⬜ |
| 4 — Validation opérationnelle | Essais comparatifs REGIS 500, bruit, gants, nuit, corrections, approbation | V0.9.0 → V1.0.0 | ⬜ |
| 5 — Rapports | PDF, CSV, JSON, archivage, statistiques (hors ligne) | V1.1.0 | ⬜ |
| 6 — Mobilisation | Interface fournisseur, API réelle après documentation et autorisations | V1.2.0 | ⬜ |

Hors phases : application iPhone native d'essai (V1.0.0, D-34 et D-38 ; ce numéro n'est pas celui de la phase 4).

Idée pour une version ultérieure (Steve, 31.12.2026) : modifier les temps d'alarme dans l'app. Pas maintenant : le profil reste en lecture seule.

## Prochaines étapes

1. ✅ Design A retenu (18.12.2026). Affiner A : lisibilité au soleil, cibles tactiles, essai avec gants.
2. Réponses au lot 1 de `docs/questions-metier.md` (Q-01, Q-02, Q-03, Q-05, Q-06, Q-07).
3. Phase 2 : version web fonctionnelle sur le design retenu.
