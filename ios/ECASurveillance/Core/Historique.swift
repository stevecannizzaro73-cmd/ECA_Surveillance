// Historique des versions de l'app iPhone, affiché dans les Réglages. La plus récente en premier.
// À compléter à CHAQUE modification, avec ios/VERSION et CHANGELOG.md (vérifié par generer-projet.py et les tests).
struct VersionNote: Identifiable {
    let version: String
    let date: String
    let changes: [String]
    var id: String { version }

    static let all = [
        VersionNote(version: "1.0.0", date: "31.12.2026", changes: [
            "Mode démo dans les Réglages, désactivé par défaut. L’app fonctionne en temps réel.",
            "Volume mis au maximum au démarrage d’une équipe et à chaque alarme, sauf avec des écouteurs.",
            "Flash et vibreur activés par défaut, avec un interrupteur pour chacun.",
            "Alarme de 10 min toutes les 4 s, alarme de 20 min toutes les 2 s.",
            "Règles des sonneries affichées dans le profil de surveillance.",
            "Historique des versions dans les Réglages.",
            "Trois retouches d’affichage."
        ]),
        VersionNote(version: "0.0.10", date: "30.12.2026", changes: [
            "Première app iPhone native : tableau, alarmes, contrôle, sortie, journal PDF."
        ])
    ]
}
